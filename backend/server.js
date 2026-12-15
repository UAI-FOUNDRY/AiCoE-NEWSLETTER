const fs = require("node:fs");
const path = require("node:path");
const cors = require("cors");
const express = require("express");
const rateLimit = require("express-rate-limit");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { hasUniversityEmailDomain, isAllowedLoginEmail, normalizeEmail } = require("./email-policy");
const { getAssignmentError, getRepresentativePairError } = require("./club-representative-policy");
require("dotenv").config();

const app = express();
app.disable("x-powered-by");
// On Vercel (or any proxy) use the visitor's real IP, so the login rate limit is per person, not shared by everyone.
if (process.env.VERCEL || process.env.TRUST_PROXY) app.set("trust proxy", 1);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});
app.use(cors());
// A 5 MiB poster expands to ~6.7 MiB in base64 inside JSON.
app.use(express.json({ limit: "8mb" }));

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => process.env.NODE_ENV === "test" || req.socket?.remoteAddress === "127.0.0.1",
  handler: (_req, res) => res.status(429).json({
    success: false,
    message: "Too many authentication attempts. Please try again in 15 minutes.",
  }),
});

// Supabase's CA certificate lives inside the project so the backend works on every machine.
// Download it from Supabase → Project Settings → Database → SSL Configuration and save it here,
// or point DB_SSL_CA_PATH (absolute, or relative to this backend folder) somewhere else.
const DEFAULT_SUPABASE_CA_PATH = path.join(__dirname, "certs", "prod-ca-2021.crt");

function isPlaceholderPassword(password) {
  const normalized = String(password || "").trim();
  if (!normalized) return true;
  if (/^\[.*\]$|^<.*>$/.test(normalized)) return true;
  return /^(your[-_]?password|replace[-_]?me|change[-_]?me|placeholder|example)$/i.test(normalized);
}

function parseValidDatabaseUrl(rawUrl) {
  const connectionString = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!connectionString) return null;
  let parsed;
  try {
    parsed = new URL(connectionString);
  } catch {
    return null;
  }
  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) return null;
  if (!parsed.hostname || !parsed.username) return null;
  let decodedPassword = "";
  try {
    decodedPassword = decodeURIComponent(parsed.password || "");
  } catch {
    decodedPassword = parsed.password || "";
  }
  if (isPlaceholderPassword(decodedPassword)) return null;
  return { connectionString, hostname: parsed.hostname };
}

function buildSslConfig(env = process.env) {
  const configured = (env.DB_SSL_CA_PATH || "").trim();
  const caPath = configured ? path.resolve(__dirname, configured) : DEFAULT_SUPABASE_CA_PATH;
  if (caPath) {
    try {
      if (fs.existsSync(caPath)) {
        return {
          rejectUnauthorized: true,
          ca: fs.readFileSync(caPath, "utf8"),
        };
      }
      console.warn(`PostgreSQL CA certificate not found at "${caPath}"; falling back to the system CA bundle with strict SSL verification. For Supabase, download the certificate (Project Settings → Database → SSL Configuration) into backend/certs/prod-ca-2021.crt or set DB_SSL_CA_PATH.`);
    } catch (error) {
      console.warn("Could not read PostgreSQL CA certificate; falling back to system CA bundle with strict SSL verification.", error.code || "UNKNOWN");
    }
  }
  return { rejectUnauthorized: true };
}

function createPoolConfig(env = process.env) {
  const validUrl = parseValidDatabaseUrl(env.DATABASE_URL);
  if (env.DATABASE_URL && env.DATABASE_URL.trim() && !validUrl) {
    console.warn("DATABASE_URL is invalid or uses a placeholder password; falling back to DB_* configuration.");
  }

  const targetHost = validUrl ? validUrl.hostname : (env.DB_HOST || "").trim();
  const isRemoteHost = Boolean(targetHost && !/^(localhost|127\.0\.0\.1)$/i.test(targetHost));
  const useSsl =
    env.DB_SSL === "true" ||
    (env.DB_SSL !== "false" && isRemoteHost);

  const sslConfig = useSsl ? buildSslConfig(env) : undefined;

  if (validUrl) {
    return {
      connectionString: validUrl.connectionString,
      ...(sslConfig ? { ssl: sslConfig } : {}),
      max: process.env.VERCEL ? 3 : 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    };
  }

  return {
    host: env.DB_HOST,
    port: Number(env.DB_PORT),
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    ...(sslConfig ? { ssl: sslConfig } : {}),
    max: process.env.VERCEL ? 3 : 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  };
}

const defaultPool = new Pool(createPoolConfig());
let activePool = defaultPool;
const pool = {
  query: (...args) => activePool.query(...args),
  connect: (...args) => activePool.connect(...args),
  end: (...args) => activePool.end(...args),
};

const ADMIN_ROLES = new Set(["primary_admin", "secondary_admin"]);
const EVENT_STATUSES = new Set([
  "draft",
  "pending",
  "changes_requested",
  "rejected",
  "published",
  "unpublished",
  "deleted",
]);

function getPasswordPolicyError(password) {
  if (typeof password !== "string" || !password.trim() || password.length < 8 || password.length > 128) {
    return "Password must be 8 to 128 characters.";
  }
  return null;
}

function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function slugify(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\./g, " ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function publicUser(row, club = null, representativePosition = null) {
  return {
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
    clubId: club?.club_id ?? null,
    club: club ? slugify(club.club_name) : null,
    representativePosition,
  };
}

async function findUser(userId) {
  const result = await pool.query(
    `SELECT user_id, full_name, email, role, token_version
     FROM users
     WHERE user_id = $1`,
    [userId],
  );
  if (!result.rows[0]) return null;

  const user = result.rows[0];
  let club = null;
  let representativePosition = null;
  if (normalizeRole(user.role) === "club_admin") {
    const memberships = await pool.query(
      `SELECT c.club_id, c.club_name, cm.representative_position
       FROM club_memberships cm
       JOIN clubs c ON c.club_id = cm.club_id
       WHERE cm.user_id = $1`,
      [user.user_id],
    );
    if (memberships.rows.length === 1 && ["president", "vice_president"].includes(memberships.rows[0].representative_position)) {
      club = memberships.rows[0];
      representativePosition = memberships.rows[0].representative_position;
    }
  }
  return {
    ...publicUser(user, club, representativePosition),
    dbRole: user.role,
    tokenVersion: user.token_version,
  };
}

async function optionalAuth(req, res, next) {
  const header = req.get("authorization");
  if (!header) return next();

  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token || !process.env.JWT_SECRET) {
    return res.status(401).json({ success: false, message: "Authentication required." });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const userId = Number(payload.userId);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      return res.status(401).json({ success: false, message: "Invalid authentication token." });
    }
    const user = await findUser(userId);
    if (!user) {
      return res.status(401).json({ success: false, message: "This account is no longer available." });
    }
    if (!Number.isSafeInteger(payload.tokenVersion) || payload.tokenVersion !== user.tokenVersion) {
      return res.status(401).json({ success: false, message: "Your session has expired. Please log in again." });
    }
    req.user = user;
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
      return res.status(401).json({ success: false, message: "Your session has expired. Please log in again." });
    }
    return next(error);
  }
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Please log in to continue." });
  }
  return next();
}

function requireRoles(...roles) {
  const allowed = new Set(roles);
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Please log in to continue." });
    }
    if (!allowed.has(normalizeRole(req.user.dbRole))) {
      return res.status(403).json({ success: false, message: "You do not have permission to do that." });
    }
    return next();
  };
}

function requireClubRepresentative(req, res, next) {
  if (
    normalizeRole(req.user?.dbRole) !== "club_admin" ||
    !Number.isSafeInteger(req.user.clubId) ||
    req.user.clubId < 1 ||
    !["president", "vice_president"].includes(req.user.representativePosition)
  ) {
    return res.status(403).json({
      success: false,
      message: "Only a designated President or Vice President assigned to a club can manage its content.",
    });
  }
  return next();
}

function validEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validEvent(body) {
  const { title, short, category, date, venue, regUrl, time, expectedParticipants } = body || {};
  const historical = body?.isHistorical === true;
  const today = new Date().toISOString().slice(0, 10);
  const dateOmitted = date === undefined || date === null || date === "";
  const hasDate = typeof date === "string" && date !== "";
  const timeOmitted = time === undefined || time === null || time === "";
  const validDate = hasDate && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 160 ||
    typeof short !== "string" ||
    !short.trim() ||
    short.trim().length > 5000 ||
    typeof category !== "string" ||
    !category.trim() ||
    category.trim().length > 80 ||
    typeof venue !== "string" ||
    !venue.trim() ||
    venue.trim().length > 240 ||
    (body?.isHistorical !== undefined && typeof body.isHistorical !== "boolean") ||
    (!dateOmitted && !hasDate) ||
    (!historical && (!validDate || date < today)) ||
    (historical && !dateOmitted && (!validDate || date >= today)) ||
    (!historical && timeOmitted) ||
    (time != null && time !== "" && (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) ||
    (expectedParticipants == null
      ? body.status !== "draft"
      : !Number.isSafeInteger(expectedParticipants) || expectedParticipants < 0) ||
    ["regUrl", "img", "video"].some((key) => {
      const value = body[key];
      return value !== undefined &&
        value !== "" &&
        (typeof value !== "string" || !/^https?:\/\/\S+$/i.test(value));
    })
  ) {
    return false;
  }
  return true;
}

const MAX_POSTER_BYTES = 5 * 1024 * 1024;
function parsePoster(poster) {
  if (poster == null || poster === "") return null;
  if (!poster || typeof poster !== "object" || typeof poster.data !== "string" || !["image/png", "image/jpeg"].includes(poster.mimeType)) return false;
  const encoded = poster.data.replace(/^data:image\/(?:png|jpeg);base64,/i, "");
  if (!encoded || encoded.length > Math.ceil(MAX_POSTER_BYTES * 4 / 3) || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) return false;
  const buffer = Buffer.from(encoded, "base64");
  if (!buffer.length || buffer.length > MAX_POSTER_BYTES) return false;
  const isPng = buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if ((poster.mimeType === "image/png" && !isPng) || (poster.mimeType === "image/jpeg" && !isJpeg)) return false;
  return { data: buffer, mimeType: poster.mimeType };
}

function eventParams(body) {
  return [
    body.title.trim(),
    body.short.trim(),
    body.category.trim(),
    body.date || null,
    body.venue.trim(),
    body.regUrl?.trim() || null,
    body.img?.trim() || null,
    body.video?.trim() || null,
  ];
}

function eventQuery(filter, params = []) {
  return pool.query(
    `SELECT e.event_id, e.event_name, e.description, e.category,
            e.venue, e.status, e.registration_url, e.image_url, e.video_url, e.review_note,
            TO_CHAR(e.event_time, 'HH24:MI') AS event_time,
            e.expected_participants, e.poster_mime_type,
            TO_CHAR(e.event_date, 'YYYY-MM-DD') AS event_date,
            e.club_id, c.club_name,
            (
              SELECT COUNT(*)::int
              FROM event_registrations er
              WHERE er.event_id = e.event_id
            ) AS registration_count,
            COALESCE((
              SELECT json_agg(json_build_object(
                'by', u.full_name,
                'action', h.action,
                'note', h.note,
                'createdAt', h.created_at
              ) ORDER BY h.created_at)
              FROM event_review_history h
              JOIN users u ON u.user_id = h.actor_user_id
              WHERE h.event_id = e.event_id
            ), '[]'::json) AS history
     FROM events e
     JOIN clubs c ON c.club_id = e.club_id
     WHERE ${filter}
     ORDER BY e.event_date ASC, e.event_id ASC`,
    params,
  );
}

function mapEvent(row) {
  return {
    id: String(row.event_id),
    club: slugify(row.club_name),
    title: row.event_name,
    short: row.description,
    category: row.category,
    date: row.event_date || "",
    time: row.event_time || "",
    expectedParticipants: row.expected_participants == null ? null : Number(row.expected_participants),
    venue: row.venue,
    regUrl: row.registration_url || "",
    status: row.status,
    feedback: row.review_note || undefined,
    img: row.image_url || undefined,
    video: row.video_url || undefined,
    posterUrl: row.poster_mime_type ? `/api/events/${row.event_id}/poster` : undefined,
    registrationCount: row.registration_count == null ? undefined : Number(row.registration_count),
    history: row.history || [],
  };
}

app.get("/", (_req, res) => {
  res.json({ message: "AICOE Campus Connect Backend is running!" });
});

app.get("/api/db-test", async (_req, res) => {
  try {
    const result = await pool.query(
      "SELECT current_database() AS database, NOW() AS server_time",
    );
    res.json({
      success: true,
      message: "PostgreSQL connected successfully!",
      database: result.rows[0].database,
      serverTime: result.rows[0].server_time,
    });
  } catch (error) {
    console.error("Database connection error:", error.message);
    res.status(500).json({
      success: false,
      message: "Database connection failed. Check the backend configuration.",
    });
  }
});

app.post("/api/register", authRateLimit, async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    const normalizedEmail = normalizeEmail(email);
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 120 ||
      !validEmail(normalizedEmail) ||
      getPasswordPolicyError(password)
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter your name, a valid email, and a password of 8 to 128 characters.",
      });
    }

    if (!isAllowedLoginEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please use your official Universal AI University email address.",
      });
    }

    const existing = await pool.query(
      "SELECT user_id FROM users WHERE LOWER(email) = $1",
      [normalizedEmail],
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: "Email already registered." });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'Guest')
       RETURNING user_id, full_name, email, role`,
      [name.trim(), normalizedEmail, passwordHash],
    );
    return res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: publicUser(result.rows[0]),
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ success: false, message: "Email already registered." });
    }
    console.error("Registration error:", error.message);
    return res.status(500).json({ success: false, message: "Registration failed." });
  }
});

app.put("/api/auth/update-password", optionalAuth, requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmNewPassword } = req.body || {};
    if (
      typeof currentPassword !== "string" ||
      !currentPassword ||
      typeof newPassword !== "string" ||
      !newPassword ||
      typeof confirmNewPassword !== "string" ||
      !confirmNewPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter your current password, new password, and confirmation.",
      });
    }

    const passwordError = getPasswordPolicyError(newPassword);
    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError,
      });
    }

    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({
        success: false,
        message: "New password and confirmation do not match.",
      });
    }

    const userResult = await pool.query(
      `SELECT user_id, password_hash
       FROM users
       WHERE user_id = $1`,
      [req.user.userId],
    );
    const user = userResult.rows[0];
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "This account is no longer available.",
      });
    }

    const matchesCurrent = await bcrypt.compare(currentPassword, user.password_hash);
    if (!matchesCurrent) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    await pool.query(
      `UPDATE users
       SET password_hash = $1
       WHERE user_id = $2`,
      [passwordHash, user.user_id],
    );

    return res.json({
      success: true,
      message: "Password updated successfully.",
    });
  } catch (error) {
    console.error("Password update failed.", error.code || "UNKNOWN");
    return res.status(500).json({
      success: false,
      message: "The password could not be updated. Please try again later.",
    });
  }
});

app.post("/api/login", authRateLimit, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = normalizeEmail(email);
    if (!validEmail(normalizedEmail) || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email and password.",
      });
    }
    if (!isAllowedLoginEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please use your official Universal AI University email address.",
      });
    }

    const result = await pool.query(
      `SELECT user_id, full_name, email, password_hash, role, token_version
       FROM users
       WHERE LOWER(email) = $1`,
      [normalizedEmail],
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }
    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET is missing from backend/.env");
      return res.status(500).json({
        success: false,
        message: "Server authentication is not configured.",
      });
    }

    const token = jwt.sign({ userId: user.user_id, tokenVersion: user.token_version }, process.env.JWT_SECRET, {
      expiresIn: "2h",
    });
    const currentUser = await findUser(user.user_id);
    return res.json({
      success: true,
      message: "Login successful!",
      token,
      user: {
        userId: currentUser.userId,
        fullName: currentUser.fullName,
        email: currentUser.email,
        role: currentUser.role,
        clubId: currentUser.clubId,
        club: currentUser.club,
        representativePosition: currentUser.representativePosition,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({
      success: false,
      message: "An error occurred while logging in.",
    });
  }
});

app.get("/api/me", optionalAuth, requireAuth, (req, res) => {
  const { dbRole, tokenVersion, ...user } = req.user;
  res.json({ success: true, user });
});

app.get("/api/events", optionalAuth, async (req, res) => {
  let filter = "e.status = 'published'";
  let params = [];
  const role = normalizeRole(req.user?.dbRole);
  if (role === "primary_admin") {
    filter = "TRUE";
  } else if (role === "secondary_admin") {
    filter = "e.status <> 'deleted'";
  } else if (role === "club_admin" && req.user.clubId) {
    filter = "e.club_id = $1 AND e.status <> 'deleted'";
    params = [req.user.clubId];
  }
  const result = await eventQuery(filter, params);
  const events = result.rows.map(mapEvent);
  if (!req.user || role === "guest") {
    events.forEach((event) => {
      event.feedback = undefined;
      event.history = [];
    });
  }
  res.json({ success: true, events });
});

app.get("/api/events/:eventId/poster", optionalAuth, async (req, res) => {
  const eventId = Number(req.params.eventId);
  if (!Number.isSafeInteger(eventId) || eventId < 1) return res.status(400).json({ success: false, message: "Invalid event." });
  const result = await pool.query(
    `SELECT e.poster_data, e.poster_mime_type, e.status, e.club_id
     FROM events e WHERE e.event_id = $1`, [eventId],
  );
  const row = result.rows[0];
  if (!row || !row.poster_data || (row.status !== "published" &&
      (!req.user || (!ADMIN_ROLES.has(normalizeRole(req.user.dbRole)) && req.user.clubId !== row.club_id)))) {
    return res.status(404).json({ success: false, message: "Poster not found." });
  }
  res.set("Content-Type", row.poster_mime_type);
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Cache-Control", row.status === "published" ? "public, max-age=300" : "private, no-store");
  return res.send(row.poster_data);
});

async function createNotification(
  db,
  { userId, type, title, message, link = null, relatedEntityType = null, relatedEntityId = null, dedupKey = null },
) {
  if (!userId) return;
  await db.query(
    `INSERT INTO notifications (user_id, type, title, message, link, related_entity_type, related_entity_id, dedup_key)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     ON CONFLICT (user_id, dedup_key) WHERE dedup_key IS NOT NULL DO NOTHING`,
    [userId, type, title, message, link, relatedEntityType, relatedEntityId, dedupKey],
  );
}

app.get("/api/clubs", optionalAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT c.club_id, c.club_name, c.description, c.category, c.president_name, c.contact_phone,
            c.discord_url, c.instagram_url, c.linkedin_url,
            COUNT(DISTINCT cm_all.user_id) FILTER (WHERE cm_all.status = 'approved')::int AS member_count,
            MAX(cm_user.status) AS membership_status,
            MAX(cm_user.review_note) AS review_note
     FROM clubs c
     LEFT JOIN club_memberships cm_all ON cm_all.club_id = c.club_id
     LEFT JOIN club_memberships cm_user
       ON cm_user.club_id = c.club_id AND cm_user.user_id = $1
     GROUP BY c.club_id
     ORDER BY c.club_name`,
    [req.user?.userId ?? null],
  );
  res.json({
    success: true,
    clubs: result.rows.map((club) => ({
      id: club.club_id,
      slug: slugify(club.club_name),
      name: club.club_name,
      blurb: club.description || "",
      category: club.category || "",
      president: club.president_name || null,
      phone: club.contact_phone || null,
      socials: {
        discord: club.discord_url || null,
        instagram: club.instagram_url || null,
        linkedin: club.linkedin_url || null,
      },
      memberCount: club.member_count,
      isMember: club.membership_status === "approved",
      membershipStatus: club.membership_status || null,
      reviewNote: club.review_note || null,
    })),
  });
});

app.get("/api/admin/stats", optionalAuth, requireAuth, requireRoles("primary_admin", "secondary_admin"), async (_req, res) => {
  const [usersCount, clubsCount, eventsCounts, registrationsCount] = await Promise.all([
    pool.query("SELECT COUNT(*)::int AS total_users FROM users"),
    pool.query("SELECT COUNT(*)::int AS total_clubs FROM clubs"),
    pool.query(
      `SELECT
         COUNT(*)::int AS total_events,
         COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_events,
         COUNT(*) FILTER (WHERE status = 'published')::int AS published_events,
         COUNT(*) FILTER (WHERE status = 'unpublished')::int AS unpublished_events,
         COUNT(*) FILTER (WHERE status = 'rejected')::int AS rejected_events,
         COUNT(*) FILTER (WHERE status = 'changes_requested')::int AS changes_requested_events,
         COUNT(*) FILTER (WHERE status = 'draft')::int AS draft_events,
         COUNT(*) FILTER (WHERE status = 'deleted')::int AS deleted_events
       FROM events`,
    ),
    pool.query("SELECT COUNT(*)::int AS total_registrations FROM event_registrations"),
  ]);
  const counts = eventsCounts.rows[0] || {};
  return res.json({
    success: true,
    stats: {
      totalUsers: usersCount.rows[0]?.total_users ?? 0,
      totalClubs: clubsCount.rows[0]?.total_clubs ?? 0,
      totalEvents: counts.total_events ?? 0,
      pendingEvents: counts.pending_events ?? 0,
      publishedEvents: counts.published_events ?? 0,
      unpublishedEvents: counts.unpublished_events ?? 0,
      rejectedEvents: counts.rejected_events ?? 0,
      changesRequestedEvents: counts.changes_requested_events ?? 0,
      draftEvents: counts.draft_events ?? 0,
      deletedEvents: counts.deleted_events ?? 0,
      totalRegistrations: registrationsCount.rows[0]?.total_registrations ?? 0,
    },
  });
});

app.get("/api/admin/club-representatives/options", optionalAuth, requireAuth, requireRoles("primary_admin"), async (_req, res) => {
  const [users, clubs] = await Promise.all([
    pool.query(
      `SELECT u.user_id, u.full_name, u.email, u.role,
              COALESCE(
                json_agg(json_build_object(
                           'clubId', c.club_id,
                           'clubName', c.club_name,
                           'representativePosition', cm.representative_position
                         )
                         ORDER BY c.club_name) FILTER (WHERE c.club_id IS NOT NULL),
                '[]'::json
              ) AS memberships
       FROM users u
       LEFT JOIN club_memberships cm ON cm.user_id = u.user_id
       LEFT JOIN clubs c ON c.club_id = cm.club_id
       GROUP BY u.user_id
       ORDER BY u.full_name, u.email`,
    ),
    pool.query(
      `SELECT c.club_id, c.club_name,
              COALESCE(
                json_agg(json_build_object(
                  'position', cm.representative_position,
                  'userId', u.user_id,
                  'fullName', u.full_name
                ) ORDER BY cm.representative_position)
                FILTER (WHERE cm.representative_position IS NOT NULL),
                '[]'::json
              ) AS representatives
       FROM clubs c
       LEFT JOIN club_memberships cm ON cm.club_id = c.club_id
       LEFT JOIN users u ON u.user_id = cm.user_id
       GROUP BY c.club_id, c.club_name
       ORDER BY c.club_name`,
    ),
  ]);
  return res.json({
    success: true,
    users: users.rows.map((user) => ({
      userId: user.user_id,
      fullName: user.full_name,
      email: user.email,
      role: user.role,
      memberships: user.memberships,
    })),
    clubs: clubs.rows.map((club) => ({
      clubId: club.club_id,
      clubName: club.club_name,
      representatives: club.representatives,
    })),
  });
});

app.post("/api/admin/club-representatives", optionalAuth, requireAuth, requireRoles("primary_admin"), async (req, res) => {
  const presidentUserId = req.body?.presidentUserId;
  const vicePresidentUserId = req.body?.vicePresidentUserId;
  const clubId = req.body?.clubId;
  const pairError = getRepresentativePairError(presidentUserId, vicePresidentUserId);
  if (pairError || !Number.isSafeInteger(clubId) || clubId < 1) {
    return res.status(400).json({ success: false, message: pairError || "Select an existing club." });
  }

  const representativeIds = [presidentUserId, vicePresidentUserId];
  const sortedUserIds = [...representativeIds].sort((a, b) => a - b);
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const targetUsers = await client.query(
      `SELECT user_id, full_name, email, role
       FROM users WHERE user_id = ANY($1::integer[])
       ORDER BY user_id FOR UPDATE`,
      [sortedUserIds],
    );
    if (targetUsers.rowCount !== 2) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "One or both selected users do not exist." });
    }

    const targetClub = await client.query(
      "SELECT club_id, club_name FROM clubs WHERE club_id = $1 FOR UPDATE",
      [clubId],
    );
    if (!targetClub.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "The selected club does not exist." });
    }

    const existingMemberships = await client.query(
      `SELECT cm.user_id, cm.club_id, cm.representative_position, c.club_name
       FROM club_memberships cm
       JOIN clubs c ON c.club_id = cm.club_id
       WHERE cm.user_id = ANY($1::integer[])
       ORDER BY cm.user_id, c.club_name
       FOR UPDATE OF cm`,
      [sortedUserIds],
    );
    const usersById = new Map(targetUsers.rows.map((user) => [user.user_id, user]));
    for (const userId of representativeIds) {
      const memberships = existingMemberships.rows.filter((membership) => membership.user_id === userId);
      const assignmentError = getAssignmentError(usersById.get(userId).role, memberships, clubId);
      if (assignmentError) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: `${usersById.get(userId).full_name}: ${assignmentError}`,
        });
      }
    }

    // Clear only position labels for this club; preserve every membership row.
    await client.query(
      `UPDATE club_memberships
       SET representative_position = NULL
       WHERE club_id = $1 AND representative_position IS NOT NULL`,
      [clubId],
    );
    await client.query(
      "UPDATE users SET role = 'club_admin' WHERE user_id = ANY($1::integer[])",
      [representativeIds],
    );

    const assignments = [];
    for (const [userId, representativePosition] of [
      [presidentUserId, "president"],
      [vicePresidentUserId, "vice_president"],
    ]) {
      const memberships = existingMemberships.rows.filter((membership) => membership.user_id === userId);
      if (memberships.length === 0) {
        await client.query(
          `INSERT INTO club_memberships (user_id, club_id, representative_position)
           VALUES ($1, $2, $3)`,
          [userId, clubId, representativePosition],
        );
      } else {
        await client.query(
          `UPDATE club_memberships
           SET representative_position = $1
           WHERE user_id = $2 AND club_id = $3`,
          [representativePosition, userId, clubId],
        );
      }
      const member = usersById.get(userId);
      assignments.push({
        userId,
        fullName: member.full_name,
        email: member.email,
        role: "club_admin",
        representativePosition,
      });
    }

    const finalAssignments = await client.query(
      `SELECT user_id, club_id, representative_position
       FROM club_memberships
       WHERE club_id = $1 AND representative_position IS NOT NULL
       ORDER BY representative_position`,
      [clubId],
    );
    const pairIsCorrect = finalAssignments.rows.length === 2 &&
      finalAssignments.rows.some((row) => row.representative_position === "president" && Number(row.user_id) === presidentUserId) &&
      finalAssignments.rows.some((row) => row.representative_position === "vice_president" && Number(row.user_id) === vicePresidentUserId) &&
      representativeIds.every((userId) => existingMemberships.rows.filter((row) => row.user_id === userId).length <= 1);
    if (!pairIsCorrect) {
      await client.query("ROLLBACK");
      return res.status(409).json({ success: false, message: "The representative pair failed validation; no changes were saved." });
    }

    await client.query("COMMIT");
    return res.json({
      success: true,
      message: `President and Vice President assigned for ${targetClub.rows[0].club_name}. Existing memberships were preserved.`,
      assignment: { clubId, clubName: targetClub.rows[0].club_name, representatives: assignments },
    });
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Could not roll back Club Representative assignment.", rollbackError.code || "UNKNOWN");
    }
    if (error.code === "23514" || error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Assignment was rejected because each club must have one distinct President and one distinct Vice President, each with exactly one club membership.",
      });
    }
    throw error;
  } finally {
    client.release();
  }
});


app.post("/api/clubs/:clubId/join", optionalAuth, requireAuth, async (req, res) => {
  const clubId = Number(req.params.clubId);
  if (!Number.isSafeInteger(clubId) || clubId < 1) {
    return res.status(400).json({ success: false, message: "Invalid club." });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentUser = await client.query(
      "SELECT user_id, role FROM users WHERE user_id = $1 FOR UPDATE",
      [req.user.userId],
    );
    if (!currentUser.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(401).json({ success: false, message: "This account is no longer available." });
    }
    const club = await client.query("SELECT club_id FROM clubs WHERE club_id = $1", [clubId]);
    if (!club.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Club not found." });
    }
    const memberships = await client.query(
      "SELECT club_id FROM club_memberships WHERE user_id = $1 FOR UPDATE",
      [req.user.userId],
    );
    if (normalizeRole(currentUser.rows[0].role) === "club_admin") {
      if (memberships.rows.length !== 1) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "Your Club Representative account must have exactly one club membership. Contact a primary admin to resolve the assignment.",
        });
      }
      if (Number(memberships.rows[0].club_id) !== clubId) {
        await client.query("ROLLBACK");
        return res.status(403).json({ success: false, message: "Club Representatives cannot join another club." });
      }
      await client.query("COMMIT");
      return res.json({ success: true, joined: true, alreadyMember: true });
    }

    const existingMembership = await client.query(
      "SELECT membership_id, status FROM club_memberships WHERE user_id = $1 AND club_id = $2 FOR UPDATE",
      [req.user.userId, clubId],
    );
    if (existingMembership.rows[0]) {
      const currentStatus = existingMembership.rows[0].status || "approved";
      if (currentStatus === "approved") {
        await client.query("COMMIT");
        return res.json({ success: true, joined: true, alreadyMember: true, status: "approved" });
      }
      if (currentStatus === "pending") {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "Your membership request for this club is already pending review.",
        });
      }
      await client.query(
        `UPDATE club_memberships
         SET status = 'pending', reviewed_by = NULL, reviewed_at = NULL, review_note = NULL, joined_at = NOW()
         WHERE membership_id = $1`,
        [existingMembership.rows[0].membership_id],
      );
      await client.query(
        `INSERT INTO club_membership_history (membership_id, user_id, club_id, action, actor_user_id)
         VALUES ($1, $2, $3, 'requested', $2)`,
        [existingMembership.rows[0].membership_id, req.user.userId, clubId],
      );
      await client.query("COMMIT");
      return res.json({ success: true, joined: false, alreadyMember: false, status: "pending" });
    }

    const result = await client.query(
      `INSERT INTO club_memberships (user_id, club_id, status)
       VALUES ($1, $2, 'pending')
       RETURNING membership_id`,
      [req.user.userId, clubId],
    );
    await client.query(
      `INSERT INTO club_membership_history (membership_id, user_id, club_id, action, actor_user_id)
       VALUES ($1, $2, $3, 'requested', $2)`,
      [result.rows[0].membership_id, req.user.userId, clubId],
    );
    await client.query("COMMIT");
    return res.status(201).json({
      success: true,
      joined: false,
      alreadyMember: false,
      status: "pending",
    });
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Could not roll back club membership join.", rollbackError.code || "UNKNOWN");
    }
    throw error;
  } finally {
    client.release();
  }
});

app.delete("/api/clubs/:clubId/leave", optionalAuth, requireAuth, async (req, res) => {
  const clubId = Number(req.params.clubId);
  if (!Number.isSafeInteger(clubId) || clubId < 1) {
    return res.status(400).json({ success: false, message: "Invalid club." });
  }
  if (normalizeRole(req.user.dbRole) === "club_admin") {
    return res.status(403).json({
      success: false,
      message: "Club representatives cannot leave their assigned club.",
    });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const removed = await client.query(
      `DELETE FROM club_memberships
       WHERE user_id = $1 AND club_id = $2
       RETURNING membership_id`,
      [req.user.userId, clubId],
    );
    if (removed.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Club membership not found." });
    }
    await client.query(
      `INSERT INTO club_membership_history (membership_id, user_id, club_id, action, actor_user_id)
       VALUES ($1, $2, $3, 'left', $2)`,
      [removed.rows[0].membership_id, req.user.userId, clubId],
    );
    await client.query("COMMIT");
    return res.json({ success: true, left: true });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

app.get("/api/clubs/:clubId/memberships", optionalAuth, requireAuth, async (req, res) => {
  const clubId = Number(req.params.clubId);
  if (!Number.isSafeInteger(clubId) || clubId < 1) {
    return res.status(400).json({ success: false, message: "Invalid club." });
  }
  const role = normalizeRole(req.user.dbRole);
  const isPrimaryAdmin = role === "primary_admin";
  const isClubRep = role === "club_admin" && req.user.clubId === clubId && ["president", "vice_president"].includes(req.user.representativePosition);
  if (!isPrimaryAdmin && !isClubRep) {
    return res.status(403).json({ success: false, message: "You do not have permission to view this club's memberships." });
  }

  const [memberships, history] = await Promise.all([
    pool.query(
      `SELECT cm.membership_id, cm.user_id, cm.club_id, cm.status, cm.representative_position,
              cm.review_note, TO_CHAR(cm.joined_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS joined_at,
              TO_CHAR(cm.reviewed_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS reviewed_at,
              u.full_name, u.email
       FROM club_memberships cm
       JOIN users u ON u.user_id = cm.user_id
       WHERE cm.club_id = $1
       ORDER BY CASE cm.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, cm.joined_at DESC`,
      [clubId],
    ),
    pool.query(
      `SELECT h.history_id, h.action, h.note,
              TO_CHAR(h.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at,
              u.full_name AS student_name, u.email AS student_email,
              actor.full_name AS actor_name
       FROM club_membership_history h
       JOIN users u ON u.user_id = h.user_id
       LEFT JOIN users actor ON actor.user_id = h.actor_user_id
       WHERE h.club_id = $1
       ORDER BY h.created_at DESC, h.history_id DESC
       LIMIT 50`,
      [clubId],
    ),
  ]);

  return res.json({
    success: true,
    memberships: memberships.rows.map((m) => ({
      membershipId: m.membership_id,
      userId: m.user_id,
      clubId: m.club_id,
      fullName: m.full_name,
      email: m.email,
      status: m.status,
      representativePosition: m.representative_position || null,
      reviewNote: m.review_note || null,
      joinedAt: m.joined_at,
      reviewedAt: m.reviewed_at || null,
    })),
    history: history.rows.map((h) => ({
      historyId: String(h.history_id),
      action: h.action,
      note: h.note || null,
      createdAt: h.created_at,
      studentName: h.student_name,
      studentEmail: h.student_email,
      actorName: h.actor_name || null,
    })),
  });
});

app.post("/api/clubs/:clubId/memberships/:membershipId/review", optionalAuth, requireAuth, async (req, res) => {
  const clubId = Number(req.params.clubId);
  const membershipId = Number(req.params.membershipId);
  const { action, note = "" } = req.body || {};
  if (
    !Number.isSafeInteger(clubId) || clubId < 1 ||
    !Number.isSafeInteger(membershipId) || membershipId < 1 ||
    !["approve", "reject"].includes(action) ||
    typeof note !== "string" || note.trim().length > 500
  ) {
    return res.status(400).json({ success: false, message: "Provide a valid membership review decision." });
  }

  const role = normalizeRole(req.user.dbRole);
  const isPrimaryAdmin = role === "primary_admin";
  const isClubRep = role === "club_admin" && req.user.clubId === clubId && ["president", "vice_president"].includes(req.user.representativePosition);
  if (!isPrimaryAdmin && !isClubRep) {
    return res.status(403).json({ success: false, message: "Only the club's President, Vice President, or Super Admin can review membership requests." });
  }

  const nextStatus = action === "approve" ? "approved" : "rejected";
  const historyAction = action === "approve" ? "approved" : "rejected";
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const target = await client.query(
      `SELECT cm.membership_id, cm.user_id, cm.status, cm.representative_position, c.club_name
       FROM club_memberships cm
       JOIN clubs c ON c.club_id = cm.club_id
       WHERE cm.membership_id = $1 AND cm.club_id = $2
       FOR UPDATE OF cm`,
      [membershipId, clubId],
    );
    const row = target.rows[0];
    if (!row) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Membership request not found." });
    }
    if (row.representative_position) {
      await client.query("ROLLBACK");
      return res.status(409).json({ success: false, message: "Designated club representatives cannot be modified here." });
    }
    if (row.status !== "pending") {
      await client.query("ROLLBACK");
      return res.status(409).json({ success: false, message: `Membership request is already ${row.status}.` });
    }

    await client.query(
      `UPDATE club_memberships
       SET status = $1, reviewed_by = $2, reviewed_at = NOW(), review_note = $3
       WHERE membership_id = $4`,
      [nextStatus, req.user.userId, note.trim() || null, membershipId],
    );
    await client.query(
      `INSERT INTO club_membership_history (membership_id, user_id, club_id, action, actor_user_id, note)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [membershipId, row.user_id, clubId, historyAction, req.user.userId, note.trim() || null],
    );
    await createNotification(client, {
      userId: row.user_id,
      type: "membership",
      title: action === "approve" ? `Membership approved: ${row.club_name}` : `Membership update: ${row.club_name}`,
      message: action === "approve"
        ? `Your request to join ${row.club_name} has been approved.`
        : `Your request to join ${row.club_name} was rejected.${note.trim() ? ` Reason: ${note.trim()}` : ""}`,
      link: "/student",
    });
    await client.query("COMMIT");
    return res.json({ success: true, status: nextStatus });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

app.get("/api/me/registrations", optionalAuth, requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT er.registration_id, er.event_id,
            TO_CHAR(er.registered_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS registered_at,
            e.event_name, e.category, e.venue, e.status,
            TO_CHAR(e.event_date, 'YYYY-MM-DD') AS event_date,
            TO_CHAR(e.event_time, 'HH24:MI') AS event_time,
            c.club_name
     FROM event_registrations er
     JOIN events e ON e.event_id = er.event_id
     JOIN clubs c ON c.club_id = e.club_id
     WHERE er.user_id = $1 AND e.status <> 'deleted'
     ORDER BY er.registered_at DESC, er.registration_id DESC`,
    [req.user.userId],
  );
  return res.json({
    success: true,
    registrations: result.rows.map((row) => ({
      registrationId: String(row.registration_id),
      eventId: String(row.event_id),
      title: row.event_name,
      club: slugify(row.club_name),
      category: row.category,
      date: row.event_date || "",
      time: row.event_time || "",
      venue: row.venue,
      status: row.status,
      registeredAt: row.registered_at,
    })),
  });
});

app.post("/api/events/:eventId/register", optionalAuth, requireAuth, async (req, res) => {
  const eventId = Number(req.params.eventId);
  if (!Number.isSafeInteger(eventId) || eventId < 1) {
    return res.status(400).json({ success: false, message: "Invalid event." });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const eventResult = await client.query(
      "SELECT event_id, status, expected_participants FROM events WHERE event_id = $1 FOR UPDATE",
      [eventId],
    );
    const eventRow = eventResult.rows[0];
    if (!eventRow || eventRow.status !== "published") {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "This event is not available for registration." });
    }

    const existing = await client.query(
      "SELECT registration_id FROM event_registrations WHERE user_id = $1 AND event_id = $2",
      [req.user.userId, eventId],
    );
    if (existing.rowCount > 0) {
      await client.query("COMMIT");
      return res.json({ success: true, registered: true, alreadyRegistered: true });
    }

    const capacity = eventRow.expected_participants == null ? null : Number(eventRow.expected_participants);
    if (capacity !== null && capacity > 0) {
      const countResult = await client.query(
        "SELECT COUNT(*)::int AS count FROM event_registrations WHERE event_id = $1",
        [eventId],
      );
      if ((countResult.rows[0]?.count ?? 0) >= capacity) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: "This event has reached its participant capacity.",
        });
      }
    }

    const result = await client.query(
      `INSERT INTO event_registrations (user_id, event_id)
       VALUES ($1, $2)
       ON CONFLICT (user_id, event_id) DO NOTHING
       RETURNING registration_id`,
      [req.user.userId, eventId],
    );
    await client.query("COMMIT");
    return res.json({
      success: true,
      registered: true,
      alreadyRegistered: result.rowCount === 0,
    });
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Could not roll back event registration.", rollbackError.code || "UNKNOWN");
    }
    throw error;
  } finally {
    client.release();
  }
});


app.delete("/api/events/:eventId/register", optionalAuth, requireAuth, async (req, res) => {
  const eventId = Number(req.params.eventId);
  if (!Number.isSafeInteger(eventId) || eventId < 1) {
    return res.status(400).json({ success: false, message: "Invalid event." });
  }
  const result = await pool.query(
    `DELETE FROM event_registrations
     WHERE user_id = $1 AND event_id = $2
     RETURNING registration_id`,
    [req.user.userId, eventId],
  );
  if (result.rowCount === 0) {
    return res.status(404).json({ success: false, message: "Registration not found." });
  }
  return res.json({ success: true, cancelled: true });
});

app.get("/api/events/:eventId/registrations", optionalAuth, requireAuth, async (req, res) => {
  const eventId = Number(req.params.eventId);
  if (!Number.isSafeInteger(eventId) || eventId < 1) {
    return res.status(400).json({ success: false, message: "Invalid event." });
  }

  const role = normalizeRole(req.user.dbRole);
  const isPrimaryAdmin = role === "primary_admin";
  const isAssignedRepresentative = role === "club_admin" &&
    Number.isSafeInteger(req.user.clubId) && req.user.clubId > 0 &&
    ["president", "vice_president"].includes(req.user.representativePosition);
  if (!isPrimaryAdmin && !isAssignedRepresentative) {
    return res.status(403).json({ success: false, message: "Only the COE Super Admin or an assigned representative can view event registrations." });
  }

  const params = [eventId];
  let scope = "e.event_id = $1";
  if (!isPrimaryAdmin) {
    params.push(req.user.clubId);
    scope += " AND e.club_id = $2";
    const ownership = await pool.query(
      "SELECT event_id FROM events WHERE event_id = $1 AND club_id = $2",
      params,
    );
    if (!ownership.rowCount) {
      return res.status(404).json({ success: false, message: "Event not found or unavailable to your club." });
    }
  } else {
    const exists = await pool.query("SELECT event_id FROM events WHERE event_id = $1", params);
    if (!exists.rowCount) {
      return res.status(404).json({ success: false, message: "Event not found." });
    }
  }

  const result = await pool.query(
    `SELECT er.registration_id, er.user_id AS student_user_id, er.event_id,
            u.full_name AS student_name, u.email AS student_email,
            TO_CHAR(er.registered_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS registered_at
     FROM event_registrations er
     JOIN users u ON u.user_id = er.user_id
     JOIN events e ON e.event_id = er.event_id
     WHERE ${scope}
     ORDER BY er.registered_at ASC, er.registration_id ASC`,
    params,
  );
  return res.json({
    success: true,
    registrations: result.rows.map((row) => ({
      registrationId: row.registration_id,
      studentUserId: row.student_user_id,
      eventId: row.event_id,
      studentName: row.student_name,
      studentEmail: row.student_email,
      registeredAt: row.registered_at,
    })),
  });
});

app.post("/api/events", optionalAuth, requireAuth, requireRoles("club_admin"), requireClubRepresentative, async (req, res) => {
  const body = req.body || {};
  const poster = parsePoster(body.poster);
  if (!validEvent(body) || !["draft", "pending"].includes(body.status)) {
    return res.status(400).json({ success: false, message: "Check the event details and submission status." });
  }
  if (poster === false || (body.status === "pending" && (!poster || (!body.isHistorical && !body.time) || body.expectedParticipants == null))) {
    return res.status(400).json({ success: false, message: "A pending submission requires a valid PNG/JPG poster (maximum 5 MB), an event time for upcoming events, and an expected participant count." });
  }
  if (!req.user.clubId) {
    return res.status(403).json({ success: false, message: "Your club administrator account is not assigned to exactly one club." });
  }
  const result = await pool.query(
    `INSERT INTO events (
       club_id, event_name, description, category, event_date, venue,
       registration_url, image_url, video_url, submitted_by, status,
       event_time, expected_participants, poster_data, poster_mime_type
     )
     VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9, $10, $11, $12::time, $13, $14, $15)
     RETURNING event_id`,
    [
      req.user.clubId,
      ...eventParams(body),
      req.user.userId,
      body.status,
      body.time || null,
      body.expectedParticipants ?? null,
      poster?.data || null,
      poster?.mimeType || null,
    ],
  );
  const created = await eventQuery("e.event_id = $1", [result.rows[0].event_id]);
  return res.status(201).json({ success: true, event: mapEvent(created.rows[0]) });
});

app.put("/api/events/:eventId", optionalAuth, requireAuth, requireRoles("club_admin"), requireClubRepresentative, async (req, res) => {
  const eventId = Number(req.params.eventId);
  const body = req.body || {};
  const poster = parsePoster(body.poster);
  if (!Number.isSafeInteger(eventId) || eventId < 1 || !validEvent(body) || !["draft", "pending"].includes(body.status)) {
    return res.status(400).json({ success: false, message: "Check the event details and submission status." });
  }
  if (poster === false || (body.status === "pending" && ((!body.isHistorical && !body.time) || body.expectedParticipants == null))) {
    return res.status(400).json({ success: false, message: "A submission requires a valid PNG/JPG poster (maximum 5 MB), an event time for upcoming events, and an expected participant count." });
  }
  if (!req.user.clubId) {
    return res.status(403).json({ success: false, message: "Your club administrator account is not assigned to exactly one club." });
  }
  if (body.status === "pending" && !poster) {
    const existingPoster = await pool.query(
      `SELECT event_id FROM events
       WHERE event_id = $1 AND club_id = $2 AND poster_data IS NOT NULL`,
      [eventId, req.user.clubId],
    );
    if (!existingPoster.rowCount) {
      return res.status(400).json({ success: false, message: "A valid PNG/JPG event poster (maximum 5 MB) is required for submission." });
    }
  }

  const result = await pool.query(
    `UPDATE events
     SET event_name = $1, description = $2, category = $3, event_date = $4::date,
         venue = $5, registration_url = $6, image_url = $7, video_url = $8,
         status = $9, updated_at = NOW(), event_time = $10::time,
         expected_participants = $11,
         poster_data = COALESCE($12, poster_data),
         poster_mime_type = COALESCE($13, poster_mime_type)
     WHERE event_id = $14 AND club_id = $15
       AND status IN ('draft', 'changes_requested', 'rejected')
     RETURNING event_id`,
    [
      ...eventParams(body),
      body.status,
      body.time || null,
      body.expectedParticipants ?? null,
      poster?.data || null,
      poster?.mimeType || null,
      eventId,
      req.user.clubId,
    ],
  );
  if (result.rowCount === 0) {
    return res.status(409).json({ success: false, message: "This event cannot be edited, or it does not belong to your assigned club." });
  }
  const updated = await eventQuery("e.event_id = $1", [eventId]);
  return res.json({ success: true, event: mapEvent(updated.rows[0]) });
});

app.post("/api/events/:eventId/review", optionalAuth, requireAuth, requireRoles("primary_admin"), async (req, res) => {
  const eventId = Number(req.params.eventId);
  const { action, note = "" } = req.body || {};
  const decisions = {
    approve: "published",
    reject: "rejected",
    changes: "changes_requested",
  };
  if (
    !Number.isSafeInteger(eventId) ||
    eventId < 1 ||
    !Object.hasOwn(decisions, action) ||
    typeof note !== "string" ||
    note.trim().length > 2000 ||
    (action !== "approve" && !note.trim())
  ) {
    return res.status(400).json({ success: false, message: "Provide a valid decision and, for rejection or changes, a note." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updated = await client.query(
      `UPDATE events
       SET status = $1, review_note = $2, reviewed_by = $3, updated_at = NOW()
       WHERE event_id = $4 AND status = 'pending'
       RETURNING event_id, event_name, submitted_by, club_id`,
      [decisions[action], note.trim() || null, req.user.userId, eventId],
    );
    if (updated.rowCount === 0) {
      await client.query("ROLLBACK");
      const exists = await client.query("SELECT event_id FROM events WHERE event_id = $1", [eventId]);
      return res.status(exists.rowCount ? 409 : 404).json({
        success: false,
        message: exists.rowCount ? "This event is no longer awaiting review." : "Event not found.",
      });
    }
    await client.query(
      `INSERT INTO event_review_history (event_id, actor_user_id, action, note)
       VALUES ($1, $2, $3, $4)`,
      [eventId, req.user.userId, action, note.trim() || null],
    );
    const evInfo = updated.rows[0];
    if (evInfo.submitted_by) {
      const actionText = { approve: "approved & published", reject: "rejected", changes: "marked for changes" }[action];
      await createNotification(client, {
        userId: evInfo.submitted_by,
        type: "event",
        title: `Event ${actionText}: ${evInfo.event_name}`,
        message: `Your event "${evInfo.event_name}" was ${actionText}.${note.trim() ? ` Note: ${note.trim()}` : ""}`,
        link: "/events",
      });
    }
    if (action === "approve" && evInfo.club_id) {
      const members = await client.query(
        "SELECT user_id FROM club_memberships WHERE club_id = $1 AND status = 'approved' AND user_id <> COALESCE($2, -1)",
        [evInfo.club_id, evInfo.submitted_by],
      );
      for (const m of members.rows) {
        await createNotification(client, {
          userId: m.user_id,
          type: "event",
          title: `New club event: ${evInfo.event_name}`,
          message: `"${evInfo.event_name}" has been published and is open for registration.`,
          link: "/events",
        });
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  const reviewed = await eventQuery("e.event_id = $1", [eventId]);
  return res.json({ success: true, event: mapEvent(reviewed.rows[0]) });
});

app.post("/api/admin/events/:eventId/lifecycle", optionalAuth, requireAuth, requireRoles("primary_admin"), async (req, res) => {
  const eventId = Number(req.params.eventId);
  const { action, note = "" } = req.body || {};
  const transitions = {
    unpublish: { from: "published", to: "unpublished" },
    republish: { from: "unpublished", to: "published" },
    delete: { to: "deleted" },
  };
  if (
    !Number.isSafeInteger(eventId) || eventId < 1 ||
    !Object.hasOwn(transitions, action) ||
    typeof note !== "string" || note.trim().length > 2000
  ) {
    return res.status(400).json({ success: false, message: "Provide a valid event lifecycle action." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const current = await client.query(
      "SELECT event_id, status FROM events WHERE event_id = $1 FOR UPDATE",
      [eventId],
    );
    if (!current.rowCount) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Event not found." });
    }

    const transition = transitions[action];
    const allowed = action === "delete"
      ? current.rows[0].status !== "deleted"
      : current.rows[0].status === transition.from;
    if (!allowed) {
      await client.query("ROLLBACK");
      const actionLabel = { unpublish: "unpublished", republish: "republished", delete: "deleted" }[action];
      return res.status(409).json({ success: false, message: `This event cannot be ${actionLabel} from its current status.` });
    }

    await client.query(
      "UPDATE events SET status = $1, updated_at = NOW() WHERE event_id = $2",
      [transition.to, eventId],
    );
    await client.query(
      `INSERT INTO event_review_history (event_id, actor_user_id, action, note)
       VALUES ($1, $2, $3, $4)`,
      [eventId, req.user.userId, action, note.trim() || null],
    );
    await client.query("COMMIT");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Could not roll back event lifecycle action.", rollbackError.code || "UNKNOWN");
    }
    throw error;
  } finally {
    client.release();
  }

  const updated = await eventQuery("e.event_id = $1", [eventId]);
  return res.json({ success: true, event: mapEvent(updated.rows[0]) });
});

app.get("/api/newsletters", async (_req, res) => {
  const result = await pool.query(
    `SELECT n.newsletter_id, n.title, n.summary, n.content, n.category, n.published_at,
            n.featured, n.club_id, c.club_name, u.full_name AS author_name,
            n.cover_image_data IS NOT NULL AS has_cover_image
     FROM newsletters n
     LEFT JOIN clubs c ON c.club_id = n.club_id
     LEFT JOIN users u ON u.user_id = n.created_by
     WHERE n.published_at IS NOT NULL AND n.published_at <= NOW()
     ORDER BY n.featured DESC, n.published_at DESC, n.newsletter_id DESC`,
  );
  res.json({
    success: true,
    articles: result.rows.map((article) => ({
      id: String(article.newsletter_id),
      title: article.title,
      summary: article.summary || article.content.slice(0, 240),
      content: article.content,
      category: article.category,
      publishedAt: article.published_at,
      featured: article.featured,
      authorName: article.author_name || "AICOE Campus",
      coverImageUrl: article.has_cover_image ? `/api/newsletters/${article.newsletter_id}/cover` : null,
      clubId: article.club_id ?? null,
      club: article.club_name ? slugify(article.club_name) : null,
      clubName: article.club_name || null,
    })),
  });
});

app.get("/api/newsletters/:newsletterId/cover", async (req, res) => {
  const id = Number(req.params.newsletterId);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid newsletter." });
  const result = await pool.query(
    `SELECT cover_image_data, cover_image_mime_type FROM newsletters
     WHERE newsletter_id=$1 AND published_at IS NOT NULL AND published_at <= NOW()`, [id],
  );
  const cover = result.rows[0];
  if (!cover?.cover_image_data || !cover.cover_image_mime_type) return res.status(404).json({ success: false, message: "Newsletter cover not found." });
  res.set("Content-Type", cover.cover_image_mime_type);
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Cache-Control", "public, max-age=300");
  return res.send(cover.cover_image_data);
});

function validNewsletterPayload(body) {
  const { title, summary = "", content, category = "Club News", featured = false } = body || {};
  if (typeof title !== "string" || !title.trim() || title.trim().length > 200 ||
      typeof content !== "string" || !content.trim() || content.trim().length > 50000 ||
      typeof summary !== "string" || summary.length > 1000 ||
      typeof category !== "string" || !category.trim() || category.trim().length > 80 ||
      typeof featured !== "boolean" || (body?.publish !== undefined && typeof body.publish !== "boolean")) return null;
  return { title: title.trim(), summary: summary.trim(), content: content.trim(), category: category.trim(), featured };
}

function newsletterPayload(row) {
  return {
    id: String(row.newsletter_id), title: row.title,
    summary: row.summary || row.content.slice(0, 240), content: row.content,
    category: row.category, publishedAt: row.published_at, featured: Boolean(row.featured),
    clubId: row.club_id ?? null, club: row.club_name ? slugify(row.club_name) : null,
    clubName: row.club_name || null,
    authorName: row.author_name || "AICOE Campus",
    coverImageUrl: row.has_cover_image ? `/api/newsletters/${row.newsletter_id}/cover` : null,
  };
}

// Club representative newsletter management is intentionally separate from
// the campus-wide primary-admin publisher above. Club scope comes only from
// the authenticated membership, never from client-supplied clubId.
app.get("/api/club/newsletters", optionalAuth, requireAuth, requireRoles("club_admin"), requireClubRepresentative, async (req, res) => {
  const result = await pool.query(
    `SELECT n.newsletter_id, n.title, n.summary, n.content, n.category, n.published_at,
            n.featured, n.club_id, c.club_name, u.full_name AS author_name,
            n.cover_image_data IS NOT NULL AS has_cover_image
     FROM newsletters n JOIN clubs c ON c.club_id = n.club_id
     LEFT JOIN users u ON u.user_id = n.created_by
     WHERE n.club_id = $1 ORDER BY n.published_at DESC NULLS LAST, n.newsletter_id DESC`,
    [req.user.clubId],
  );
  res.json({ success: true, articles: result.rows.map(newsletterPayload) });
});

app.post("/api/club/newsletters", optionalAuth, requireAuth, requireRoles("club_admin"), requireClubRepresentative, async (req, res) => {
  const article = validNewsletterPayload(req.body);
  if (!article) return res.status(400).json({ success: false, message: "Check the newsletter fields and try again." });
  const cover = parsePoster(req.body?.coverImage);
  if (cover === false) return res.status(400).json({ success: false, message: "Choose a valid PNG or JPEG cover image no larger than 5 MB." });
  const publish = req.body.publish !== false;
  const result = await pool.query(
    `INSERT INTO newsletters (title, summary, content, category, featured, created_by, club_id, published_at, cover_image_data, cover_image_mime_type)
     VALUES ($1, $2, $3, $4, $5, $6, $7, CASE WHEN $8 THEN NOW() ELSE NULL END, $9, $10)
     RETURNING newsletter_id, title, summary, content, category, published_at, featured, club_id,
       cover_image_data IS NOT NULL AS has_cover_image,
       (SELECT club_name FROM clubs WHERE club_id = $7) AS club_name,
       (SELECT full_name FROM users WHERE user_id = $6) AS author_name`,
    [article.title, article.summary, article.content, article.category, article.featured, req.user.userId, req.user.clubId, publish, cover?.data ?? null, cover?.mimeType ?? null],
  );
  return res.status(201).json({ success: true, article: newsletterPayload(result.rows[0]) });
});

app.put("/api/club/newsletters/:newsletterId", optionalAuth, requireAuth, requireRoles("club_admin"), requireClubRepresentative, async (req, res) => {
  const id = Number(req.params.newsletterId);
  const article = validNewsletterPayload(req.body);
  if (!Number.isSafeInteger(id) || id < 1 || !article) return res.status(400).json({ success: false, message: "Check the newsletter fields and try again." });
  const hasCoverUpdate = Object.prototype.hasOwnProperty.call(req.body || {}, "coverImage");
  const cover = parsePoster(req.body?.coverImage);
  if (cover === false) return res.status(400).json({ success: false, message: "Choose a valid PNG or JPEG cover image no larger than 5 MB." });
  const result = await pool.query(
    `UPDATE newsletters SET title=$1, summary=$2, content=$3, category=$4, featured=$5,
       published_at=CASE WHEN $8 THEN COALESCE(published_at, NOW()) ELSE published_at END,
       cover_image_data=CASE WHEN $9 THEN $10 ELSE cover_image_data END,
       cover_image_mime_type=CASE WHEN $9 THEN $11 ELSE cover_image_mime_type END
     WHERE newsletter_id=$6 AND club_id=$7
     RETURNING newsletter_id, title, summary, content, category, published_at, featured, club_id,
       cover_image_data IS NOT NULL AS has_cover_image,
       (SELECT club_name FROM clubs WHERE club_id=$7) AS club_name,
       (SELECT full_name FROM users WHERE user_id=created_by) AS author_name`,
    [article.title, article.summary, article.content, article.category, article.featured, id, req.user.clubId, req.body.publish === true, hasCoverUpdate, cover?.data ?? null, cover?.mimeType ?? null],
  );
  if (!result.rows[0]) return res.status(404).json({ success: false, message: "Newsletter not found for your club." });
  return res.json({ success: true, article: newsletterPayload(result.rows[0]) });
});

app.post("/api/club/newsletters/:newsletterId/publish", optionalAuth, requireAuth, requireRoles("club_admin"), requireClubRepresentative, async (req, res) => {
  const id = Number(req.params.newsletterId);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid newsletter." });
  const result = await pool.query(
    `UPDATE newsletters SET published_at=NOW() WHERE newsletter_id=$1 AND club_id=$2
     RETURNING newsletter_id, title, summary, content, category, published_at, featured, club_id,
       cover_image_data IS NOT NULL AS has_cover_image,
       (SELECT club_name FROM clubs WHERE club_id=$2) AS club_name,
       (SELECT full_name FROM users WHERE user_id=created_by) AS author_name`, [id, req.user.clubId],
  );
  if (!result.rows[0]) return res.status(404).json({ success: false, message: "Newsletter not found for your club." });
  return res.json({ success: true, article: newsletterPayload(result.rows[0]) });
});

app.delete("/api/club/newsletters/:newsletterId", optionalAuth, requireAuth, requireRoles("club_admin"), requireClubRepresentative, async (req, res) => {
  const id = Number(req.params.newsletterId);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: "Invalid newsletter." });
  const result = await pool.query("DELETE FROM newsletters WHERE newsletter_id=$1 AND club_id=$2 RETURNING newsletter_id", [id, req.user.clubId]);
  if (!result.rows[0]) return res.status(404).json({ success: false, message: "Newsletter not found for your club." });
  return res.json({ success: true, deletedId: String(id) });
});

app.get("/api/announcements", async (_req, res) => {
  const result = await pool.query(
    `SELECT a.announcement_id, a.category, a.title, a.description, a.deadline, a.target_url,
            a.club_id, a.is_important, c.club_name,
            TO_CHAR(a.published_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS published_at
     FROM announcements a
     LEFT JOIN clubs c ON c.club_id = a.club_id
     WHERE a.published_at IS NOT NULL AND a.published_at <= NOW()
     ORDER BY a.is_important DESC, a.published_at DESC, a.announcement_id DESC`,
  );
  res.json({
    success: true,
    announcements: result.rows.map((announcement) => ({
      id: String(announcement.announcement_id),
      category: announcement.category,
      title: announcement.title,
      description: announcement.description,
      deadline: announcement.deadline,
      to: announcement.target_url || "/",
      clubId: announcement.club_id ?? null,
      club: announcement.club_name ? slugify(announcement.club_name) : null,
      clubName: announcement.club_name || null,
      isImportant: Boolean(announcement.is_important),
      publishedAt: announcement.published_at,
    })),
  });
});

app.post("/api/newsletters", optionalAuth, requireAuth, requireRoles("primary_admin"), async (req, res) => {
  const { title, summary = "", content, category = "Campus News", featured = false } = req.body || {};
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.trim().length > 200 ||
    typeof content !== "string" ||
    !content.trim() ||
    typeof summary !== "string" ||
    typeof category !== "string" ||
    !category.trim() ||
    typeof featured !== "boolean"
  ) {
    return res.status(400).json({ success: false, message: "Check the newsletter fields and try again." });
  }
  const result = await pool.query(
    `INSERT INTO newsletters (title, summary, content, category, featured, created_by, published_at)
     VALUES ($1, $2, $3, $4, $5, $6, NOW())
     RETURNING newsletter_id, title, summary, content, category, published_at, featured`,
    [title.trim(), summary.trim(), content.trim(), category.trim(), featured, req.user.userId],
  );
  const article = result.rows[0];
  return res.status(201).json({
    success: true,
    article: {
      id: String(article.newsletter_id),
      title: article.title,
      summary: article.summary,
      content: article.content,
      category: article.category,
      publishedAt: article.published_at,
      featured: article.featured,
      clubId: null,
      club: null,
      clubName: null,
      authorName: req.user.fullName || "AICOE Campus",
      coverImageUrl: null,
    },
  });
});

app.post("/api/announcements", optionalAuth, requireAuth, async (req, res) => {
  const role = normalizeRole(req.user.dbRole);
  const isAdmin = ADMIN_ROLES.has(role);
  const isClubRep = role === "club_admin" && Number.isSafeInteger(req.user.clubId) && ["president", "vice_president"].includes(req.user.representativePosition);
  if (!isAdmin && !isClubRep) {
    return res.status(403).json({ success: false, message: "Only administrators or designated club representatives can publish announcements." });
  }

  const { category, title, description, deadline = "", targetUrl = "", isImportant = false } = req.body || {};
  if (
    typeof category !== "string" ||
    !category.trim() ||
    typeof title !== "string" ||
    !title.trim() ||
    typeof description !== "string" ||
    !description.trim() ||
    typeof deadline !== "string" ||
    typeof targetUrl !== "string" ||
    typeof isImportant !== "boolean" ||
    (targetUrl && !targetUrl.startsWith("/") && !/^https?:\/\/\S+$/i.test(targetUrl))
  ) {
    return res.status(400).json({ success: false, message: "Check the announcement fields and try again." });
  }

  const targetClubId = isClubRep ? req.user.clubId : (Number.isSafeInteger(req.body?.clubId) ? req.body.clubId : null);
  const result = await pool.query(
    `INSERT INTO announcements (category, title, description, deadline, target_url, club_id, is_important, created_by, published_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
     RETURNING announcement_id, category, title, description, deadline, target_url, club_id, is_important,
               TO_CHAR(published_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS published_at`,
    [category.trim(), title.trim(), description.trim(), deadline.trim(), targetUrl || null, targetClubId, isImportant, req.user.userId],
  );
  const announcement = result.rows[0];
  let clubName = null;
  if (targetClubId) {
    const clubRow = await pool.query("SELECT club_name FROM clubs WHERE club_id = $1", [targetClubId]);
    clubName = clubRow.rows[0]?.club_name || null;
    const members = await pool.query(
      "SELECT user_id FROM club_memberships WHERE club_id = $1 AND status = 'approved' AND user_id <> $2",
      [targetClubId, req.user.userId],
    );
    for (const member of members.rows) {
      await createNotification(pool, {
        userId: member.user_id,
        type: "announcement",
        title: `${clubName || "Club"} announcement: ${announcement.title}`,
        message: announcement.description.slice(0, 180),
        link: "/student",
      });
    }
  }
  return res.status(201).json({
    success: true,
    announcement: {
      id: String(announcement.announcement_id),
      category: announcement.category,
      title: announcement.title,
      description: announcement.description,
      deadline: announcement.deadline,
      to: announcement.target_url || "/clubs",
      clubId: announcement.club_id ?? null,
      club: clubName ? slugify(clubName) : null,
      clubName,
      isImportant: Boolean(announcement.is_important),
      publishedAt: announcement.published_at,
    },
  });
});

// Saved Events (Bookmarks)
app.get("/api/me/saved-events", optionalAuth, requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT se.event_id, TO_CHAR(se.saved_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS saved_at
     FROM saved_events se
     JOIN events e ON e.event_id = se.event_id
     WHERE se.user_id = $1 AND e.status = 'published'
     ORDER BY se.saved_at DESC`,
    [req.user.userId],
  );
  return res.json({
    success: true,
    savedEventIds: result.rows.map((r) => String(r.event_id)),
  });
});

app.post("/api/events/:eventId/save", optionalAuth, requireAuth, async (req, res) => {
  const eventId = Number(req.params.eventId);
  if (!Number.isSafeInteger(eventId) || eventId < 1) {
    return res.status(400).json({ success: false, message: "Invalid event." });
  }
  const inserted = await pool.query(
    `INSERT INTO saved_events (user_id, event_id)
     SELECT $1, e.event_id FROM events e WHERE e.event_id = $2 AND e.status = 'published'
     ON CONFLICT (user_id, event_id) DO NOTHING
     RETURNING saved_id`,
    [req.user.userId, eventId],
  );
  if (inserted.rowCount === 0) {
    const exists = await pool.query("SELECT event_id FROM events WHERE event_id = $1 AND status = 'published'", [eventId]);
    if (!exists.rowCount) {
      return res.status(404).json({ success: false, message: "Published event not found." });
    }
  }
  return res.json({ success: true, saved: true });
});

app.delete("/api/events/:eventId/save", optionalAuth, requireAuth, async (req, res) => {
  const eventId = Number(req.params.eventId);
  if (!Number.isSafeInteger(eventId) || eventId < 1) {
    return res.status(400).json({ success: false, message: "Invalid event." });
  }
  await pool.query("DELETE FROM saved_events WHERE user_id = $1 AND event_id = $2", [req.user.userId, eventId]);
  return res.json({ success: true, saved: false });
});

// Campus Opportunities
app.get("/api/opportunities", async (_req, res) => {
  const result = await pool.query(
    `SELECT opportunity_id, title, category, organization, description,
            TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline, apply_url,
            TO_CHAR(created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at
     FROM opportunities
     WHERE is_active = TRUE
     ORDER BY deadline ASC NULLS LAST, created_at DESC`,
  );
  return res.json({
    success: true,
    opportunities: result.rows.map((row) => ({
      id: String(row.opportunity_id),
      title: row.title,
      category: row.category,
      organization: row.organization,
      description: row.description,
      deadline: row.deadline || "",
      applyUrl: row.apply_url || "",
      createdAt: row.created_at,
    })),
  });
});

app.post("/api/opportunities", optionalAuth, requireAuth, async (req, res) => {
  const role = normalizeRole(req.user.dbRole);
  const allowed = ADMIN_ROLES.has(role) || (role === "club_admin" && ["president", "vice_president"].includes(req.user.representativePosition));
  if (!allowed) {
    return res.status(403).json({ success: false, message: "Only administrators or club representatives can publish opportunities." });
  }
  const { title, category, organization, description, deadline = "", applyUrl = "" } = req.body || {};
  const validCategories = new Set(["Hackathon", "Competition", "Workshop", "Internship", "Volunteering"]);
  const validDate = !deadline || (/^\d{4}-\d{2}-\d{2}$/.test(deadline) && !Number.isNaN(Date.parse(`${deadline}T00:00:00Z`)));
  if (
    typeof title !== "string" || !title.trim() || title.trim().length > 200 ||
    !validCategories.has(category) ||
    typeof organization !== "string" || !organization.trim() || organization.trim().length > 160 ||
    typeof description !== "string" || !description.trim() || description.trim().length > 4000 ||
    !validDate ||
    typeof applyUrl !== "string" || (applyUrl && !/^https?:\/\/\S+$/i.test(applyUrl))
  ) {
    return res.status(400).json({ success: false, message: "Check the opportunity fields and try again." });
  }
  const result = await pool.query(
    `INSERT INTO opportunities (title, category, organization, description, deadline, apply_url, created_by)
     VALUES ($1, $2, $3, $4, $5::date, $6, $7)
     RETURNING opportunity_id, title, category, organization, description,
               TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline, apply_url,
               TO_CHAR(created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at`,
    [title.trim(), category, organization.trim(), description.trim(), deadline || null, applyUrl.trim() || null, req.user.userId],
  );
  const row = result.rows[0];
  return res.status(201).json({
    success: true,
    opportunity: {
      id: String(row.opportunity_id),
      title: row.title,
      category: row.category,
      organization: row.organization,
      description: row.description,
      deadline: row.deadline || "",
      applyUrl: row.apply_url || "",
      createdAt: row.created_at,
    },
  });
});

// In-App Notifications
app.get("/api/me/notifications", optionalAuth, requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT notification_id, type, title, message, link, is_read,
            related_entity_type, related_entity_id,
            TO_CHAR(created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at
     FROM notifications
     WHERE user_id = $1
     ORDER BY created_at DESC, notification_id DESC
     LIMIT 50`,
    [req.user.userId],
  );
  const notifications = result.rows.map((row) => ({
    id: String(row.notification_id),
    type: row.type,
    title: row.title,
    message: row.message,
    link: row.link || null,
    isRead: Boolean(row.is_read),
    relatedEntityType: row.related_entity_type || null,
    relatedEntityId: row.related_entity_id ? String(row.related_entity_id) : null,
    createdAt: row.created_at,
  }));
  return res.json({
    success: true,
    unreadCount: notifications.filter((n) => !n.isRead).length,
    notifications,
  });
});

app.patch("/api/me/notifications/:id/read", optionalAuth, requireAuth, async (req, res) => {
  const notificationId = Number(req.params.id);
  if (!Number.isSafeInteger(notificationId) || notificationId < 1) {
    return res.status(400).json({ success: false, message: "Invalid notification." });
  }
  const isRead = req.body?.isRead !== false;
  const result = await pool.query(
    `UPDATE notifications SET is_read = $1 WHERE notification_id = $2 AND user_id = $3 RETURNING notification_id`,
    [isRead, notificationId, req.user.userId],
  );
  if (result.rowCount === 0) {
    return res.status(404).json({ success: false, message: "Notification not found." });
  }
  return res.json({ success: true, isRead });
});

app.post("/api/me/notifications/read-all", optionalAuth, requireAuth, async (req, res) => {
  await pool.query("UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE", [req.user.userId]);
  return res.json({ success: true });
});

// Student Feedback
app.post("/api/feedback", optionalAuth, requireAuth, async (req, res) => {
  const { category, subject, message } = req.body || {};
  if (
    typeof category !== "string" || !category.trim() || category.trim().length > 60 ||
    typeof subject !== "string" || !subject.trim() || subject.trim().length > 200 ||
    typeof message !== "string" || !message.trim() || message.trim().length > 2000
  ) {
    return res.status(400).json({ success: false, message: "Enter a category, subject, and feedback message." });
  }
  const result = await pool.query(
    `INSERT INTO student_feedback (user_id, category, subject, message)
     VALUES ($1, $2, $3, $4)
     RETURNING feedback_id, category, subject, message, status,
               TO_CHAR(created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at`,
    [req.user.userId, category.trim(), subject.trim(), message.trim()],
  );
  const row = result.rows[0];
  return res.status(201).json({
    success: true,
    feedback: {
      id: String(row.feedback_id),
      category: row.category,
      subject: row.subject,
      message: row.message,
      status: row.status,
      adminNote: null,
      createdAt: row.created_at,
    },
  });
});

app.get("/api/me/feedback", optionalAuth, requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT feedback_id, category, subject, message, status, admin_note,
            TO_CHAR(created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at
     FROM student_feedback
     WHERE user_id = $1
     ORDER BY created_at DESC, feedback_id DESC`,
    [req.user.userId],
  );
  return res.json({
    success: true,
    feedback: result.rows.map((r) => ({
      id: String(r.feedback_id),
      category: r.category,
      subject: r.subject,
      message: r.message,
      status: r.status,
      adminNote: r.admin_note || null,
      createdAt: r.created_at,
    })),
  });
});

app.get("/api/admin/feedback", optionalAuth, requireAuth, requireRoles("primary_admin", "secondary_admin"), async (_req, res) => {
  const result = await pool.query(
    `SELECT f.feedback_id, f.category, f.subject, f.message, f.status, f.admin_note,
            TO_CHAR(f.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') AS created_at,
            u.full_name AS student_name, u.email AS student_email
     FROM student_feedback f
     JOIN users u ON u.user_id = f.user_id
     ORDER BY CASE f.status WHEN 'open' THEN 0 ELSE 1 END, f.created_at DESC`,
  );
  return res.json({
    success: true,
    feedback: result.rows.map((r) => ({
      id: String(r.feedback_id),
      category: r.category,
      subject: r.subject,
      message: r.message,
      status: r.status,
      adminNote: r.admin_note || null,
      studentName: r.student_name,
      studentEmail: r.student_email,
      createdAt: r.created_at,
    })),
  });
});

app.patch("/api/admin/feedback/:feedbackId", optionalAuth, requireAuth, requireRoles("primary_admin"), async (req, res) => {
  const feedbackId = Number(req.params.feedbackId);
  const { adminNote = "" } = req.body || {};
  if (!Number.isSafeInteger(feedbackId) || feedbackId < 1 || typeof adminNote !== "string" || adminNote.trim().length > 1000) {
    return res.status(400).json({ success: false, message: "Invalid feedback update." });
  }
  const result = await pool.query(
    `UPDATE student_feedback
     SET status = 'reviewed', admin_note = $1, reviewed_by = $2, reviewed_at = NOW()
     WHERE feedback_id = $3
     RETURNING feedback_id, user_id, subject`,
    [adminNote.trim() || null, req.user.userId, feedbackId],
  );
  if (result.rowCount === 0) {
    return res.status(404).json({ success: false, message: "Feedback not found." });
  }
  await createNotification(pool, {
    userId: result.rows[0].user_id,
    type: "feedback",
    title: `Feedback reviewed: ${result.rows[0].subject}`,
    message: adminNote.trim() ? `Admin response: ${adminNote.trim()}` : "Your campus feedback has been reviewed by an administrator.",
    link: "/student",
  });
  return res.json({ success: true, status: "reviewed" });
});

app.use("/api", (_req, res) => {
  res.status(404).json({ success: false, message: "API endpoint not found." });
});

app.use((error, _req, res, _next) => {
  console.error("Request error:", error.message);
  res.status(500).json({ success: false, message: "The request could not be completed." });
});

function startServer() {
  const PORT = process.env.PORT || 5000;
  const server = app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
  });

  async function shutdown() {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = {
  app,
  buildSslConfig,
  createPoolConfig,
  getPasswordPolicyError,
  parseValidDatabaseUrl,
  setPool: (nextPool) => {
    activePool = nextPool || defaultPool;
  },
};
