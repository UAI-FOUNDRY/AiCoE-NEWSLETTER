const bcrypt = require("bcryptjs");
const { Pool } = require("pg");
require("dotenv").config();

const DEMO_ADMIN = {
  fullName: "AICOE Super Admin",
  email: "admin@aicoe.demo",
  password: process.env.DEMO_ADMIN_PASSWORD || "Admin@12345",
  role: "primary_admin",
};

const CLUB_REPRESENTATIVES = [
  {
    clubName: "AI Foundry",
    president: {
      fullName: "AI Foundry President",
      email: "president.aifoundry@aicoe.demo",
      password: process.env.DEMO_FOUNDRY_PRES_PASSWORD || "FoundryPres@2026",
    },
    vicePresident: {
      fullName: "AI Foundry Vice President",
      email: "vp.aifoundry@aicoe.demo",
      password: process.env.DEMO_FOUNDRY_VP_PASSWORD || "FoundryVP@2026",
    },
  },
  {
    clubName: "AI Builders",
    president: {
      fullName: "AI Builders President",
      email: "president.aibuilders@aicoe.demo",
      password: process.env.DEMO_BUILDERS_PRES_PASSWORD || "BuildersPres@2026",
    },
    vicePresident: {
      fullName: "AI Builders Vice President",
      email: "vp.aibuilders@aicoe.demo",
      password: process.env.DEMO_BUILDERS_VP_PASSWORD || "BuildersVP@2026",
    },
  },
  {
    clubName: "AI.Pulse",
    president: {
      fullName: "AI.Pulse President",
      email: "president.aipulse@aicoe.demo",
      password: process.env.DEMO_PULSE_PRES_PASSWORD || "PulsePres@2026",
    },
    vicePresident: {
      fullName: "AI.Pulse Vice President",
      email: "vp.aipulse@aicoe.demo",
      password: process.env.DEMO_PULSE_VP_PASSWORD || "PulseVP@2026",
    },
  },
  {
    clubName: "AI ConnectX",
    president: {
      fullName: "AI ConnectX President",
      email: "president.aiconnectx@aicoe.demo",
      password: process.env.DEMO_CONNECTX_PRES_PASSWORD || "ConnectXPres@2026",
    },
    vicePresident: {
      fullName: "AI ConnectX Vice President",
      email: "vp.aiconnectx@aicoe.demo",
      password: process.env.DEMO_CONNECTX_VP_PASSWORD || "ConnectXVP@2026",
    },
  },
];

async function ensureAdmin(pool) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const existing = await client.query(
      "SELECT user_id, role FROM users WHERE LOWER(email) = LOWER($1) FOR UPDATE",
      [DEMO_ADMIN.email],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].role !== "primary_admin") {
        await client.query(
          "UPDATE users SET role = 'primary_admin' WHERE user_id = $1",
          [existing.rows[0].user_id],
        );
      }
      await client.query("COMMIT");
      return { action: "existing", userId: existing.rows[0].user_id };
    }

    const passwordHash = await bcrypt.hash(DEMO_ADMIN.password, 12);
    const inserted = await client.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'primary_admin')
       RETURNING user_id`,
      [DEMO_ADMIN.fullName, DEMO_ADMIN.email, passwordHash],
    );
    await client.query("COMMIT");
    return { action: "created", userId: inserted.rows[0].user_id };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function ensureClubRepresentatives(pool, entry) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const clubResult = await client.query(
      "SELECT club_id, club_name FROM clubs WHERE club_name = $1 FOR UPDATE",
      [entry.clubName],
    );
    const club = clubResult.rows[0];
    if (!club) {
      throw new Error(`Club not found in database: ${entry.clubName}`);
    }

    const ensureUser = async (spec) => {
      const found = await client.query(
        "SELECT user_id, role FROM users WHERE LOWER(email) = LOWER($1) FOR UPDATE",
        [spec.email],
      );
      if (found.rows[0]) {
        if (found.rows[0].role !== "club_admin") {
          await client.query("UPDATE users SET role = 'club_admin' WHERE user_id = $1", [found.rows[0].user_id]);
        }
        return { userId: found.rows[0].user_id, created: false };
      }
      const passwordHash = await bcrypt.hash(spec.password, 12);
      const inserted = await client.query(
        `INSERT INTO users (full_name, email, password_hash, role)
         VALUES ($1, $2, $3, 'club_admin')
         RETURNING user_id`,
        [spec.fullName, spec.email, passwordHash],
      );
      return { userId: inserted.rows[0].user_id, created: true };
    };

    const pres = await ensureUser(entry.president);
    const vp = await ensureUser(entry.vicePresident);

    // Check if both representatives are already correctly assigned for this club
    const currentReps = await client.query(
      `SELECT user_id, representative_position
       FROM club_memberships
       WHERE club_id = $1 AND representative_position IS NOT NULL`,
      [club.club_id],
    );

    const alreadyLinked =
      currentReps.rows.length === 2 &&
      currentReps.rows.some((r) => r.user_id === pres.userId && r.representative_position === "president") &&
      currentReps.rows.some((r) => r.user_id === vp.userId && r.representative_position === "vice_president");

    if (!alreadyLinked) {
      await client.query(
        `UPDATE club_memberships
         SET representative_position = NULL
         WHERE club_id = $1 AND representative_position IS NOT NULL`,
        [club.club_id],
      );

      for (const [userId, position] of [
        [pres.userId, "president"],
        [vp.userId, "vice_president"],
      ]) {
        const membership = await client.query(
          "SELECT membership_id, club_id FROM club_memberships WHERE user_id = $1 FOR UPDATE",
          [userId],
        );
        if (membership.rows.length === 0) {
          await client.query(
            `INSERT INTO club_memberships (user_id, club_id, representative_position)
             VALUES ($1, $2, $3)`,
            [userId, club.club_id, position],
          );
        } else if (membership.rows.length === 1 && membership.rows[0].club_id === club.club_id) {
          await client.query(
            `UPDATE club_memberships
             SET representative_position = $1
             WHERE membership_id = $2`,
            [position, membership.rows[0].membership_id],
          );
        } else {
          throw new Error(`Demo user ${userId} has conflicting memberships.`);
        }
      }
    }

    await client.query("COMMIT");
    return {
      clubName: club.club_name,
      presidentCreated: pres.created,
      vicePresidentCreated: vp.created,
      alreadyLinked,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function main() {
  const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });

  try {
    const adminResult = await ensureAdmin(pool);
    console.log(`Super Admin (${DEMO_ADMIN.email}): ${adminResult.action} (user_id=${adminResult.userId})`);

    for (const club of CLUB_REPRESENTATIVES) {
      const res = await ensureClubRepresentatives(pool, club);
      console.log(
        `${res.clubName}: president=${res.presidentCreated ? "created" : "existing"}, vice_president=${res.vicePresidentCreated ? "created" : "existing"}, linked=${res.alreadyLinked ? "existing" : "updated"}`,
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Failed to set up demo accounts:", error.message);
  process.exit(1);
});
