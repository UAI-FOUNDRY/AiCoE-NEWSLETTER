const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { Readable } = require("node:stream");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "event-management-test-secret";
const { app, setPool } = require("../server");

function invokeApp(method, url, { token, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body), "utf8");
    const req = Readable.from(payload ? [payload] : []);
    req.method = method;
    req.url = url;
    req.headers = { host: "localhost" };
    if (token) req.headers.authorization = `Bearer ${token}`;
    if (payload) {
      req.headers["content-type"] = "application/json";
      req.headers["content-length"] = String(payload.length);
    }
    req.socket = { remoteAddress: "127.0.0.1" };
    req.connection = req.socket;
    const res = new http.ServerResponse(req);
    const chunks = [];
    res.write = (chunk, encoding) => { if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding)); return true; };
    res.end = (chunk, encoding, callback) => {
      if (chunk && typeof chunk !== "function") chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      const raw = Buffer.concat(chunks).toString("utf8");
      let parsed = raw;
      try { parsed = JSON.parse(raw); } catch { /* keep text response */ }
      if (typeof chunk === "function") chunk(); else if (typeof callback === "function") callback();
      resolve({ status: res.statusCode, headers: res.getHeaders(), body: parsed });
      return res;
    };
    app(req, res, reject);
  });
}

function fixture() {
  const users = new Map([
    [1, { user_id: 1, full_name: "Admin User", email: "admin@example.test", role: "primary_admin", token_version: 0 }],
    [2, { user_id: 2, full_name: "Secondary User", email: "secondary@example.test", role: "secondary_admin", token_version: 0 }],
    [3, { user_id: 3, full_name: "Student, \"One\"", email: "student@example.test", role: "Guest", token_version: 0 }],
    [4, { user_id: 4, full_name: "Club President", email: "rep@example.test", role: "club_admin", token_version: 0 }],
    [5, { user_id: 5, full_name: "Other President", email: "other@example.test", role: "club_admin", token_version: 0 }],
  ]);
  const memberships = new Map([
    [4, { club_id: 10, club_name: "AI Club", representative_position: "president" }],
    [5, { club_id: 20, club_name: "Other Club", representative_position: "president" }],
  ]);
  const events = new Map([
    [100, { event_id: 100, event_name: "Pending A", description: "Description", category: "Talk", venue: "Hall", status: "pending", club_id: 10 }],
    [101, { event_id: 101, event_name: "Published A", description: "Description", category: "Talk", venue: "Hall", status: "published", club_id: 10, expected_participants: 2 }],
    [102, { event_id: 102, event_name: "Unpublished A", description: "Description", category: "Talk", venue: "Hall", status: "unpublished", club_id: 10 }],
    [103, { event_id: 103, event_name: "Pending B", description: "Description", category: "Talk", venue: "Hall", status: "pending", club_id: 10 }],
    [104, { event_id: 104, event_name: "Published Other", description: "Description", category: "Talk", venue: "Hall", status: "published", club_id: 20, expected_participants: 1 }],
    [105, { event_id: 105, event_name: "Rejected A", description: "Description", category: "Talk", venue: "Hall", status: "rejected", club_id: 10 }],
  ]);
  const registrations = [{ registration_id: "50", user_id: 3, event_id: 101, registered_at: "2026-12-11T10:30:00" }];
  const history = [];

  async function query(sql, params = []) {
    const normalized = sql.replace(/\s+/g, " ").trim();
    if (["BEGIN", "COMMIT", "ROLLBACK"].includes(normalized)) return { rows: [], rowCount: 0 };
    if (normalized.startsWith("SELECT user_id, full_name, email, role, token_version FROM users WHERE user_id = $1")) {
      const user = users.get(Number(params[0]));
      return { rows: user ? [{ ...user }] : [], rowCount: user ? 1 : 0 };
    }
    if (normalized.startsWith("SELECT c.club_id, c.club_name, cm.representative_position FROM club_memberships")) {
      const membership = memberships.get(Number(params[0]));
      return { rows: membership ? [{ ...membership }] : [], rowCount: membership ? 1 : 0 };
    }
    if (normalized.startsWith("SELECT event_id, status FROM events WHERE event_id = $1 FOR UPDATE")) {
      const event = events.get(Number(params[0]));
      return { rows: event ? [{ event_id: event.event_id, status: event.status }] : [], rowCount: event ? 1 : 0 };
    }
    if (normalized.startsWith("UPDATE events SET status = $1, updated_at = NOW() WHERE event_id = $2")) {
      const event = events.get(Number(params[1]));
      if (!event) return { rows: [], rowCount: 0 };
      event.status = params[0];
      return { rows: [{ event_id: event.event_id }], rowCount: 1 };
    }
    if (normalized.startsWith("UPDATE events SET status = $1, review_note = $2, reviewed_by = $3, updated_at = NOW() WHERE event_id = $4 AND status = 'pending'")) {
      const event = events.get(Number(params[3]));
      if (!event || event.status !== "pending") return { rows: [], rowCount: 0 };
      event.status = params[0];
      event.review_note = params[1];
      return { rows: [{ event_id: event.event_id }], rowCount: 1 };
    }
    if (normalized.startsWith("INSERT INTO event_review_history")) {
      history.push({ event_id: Number(params[0]), actor_user_id: Number(params[1]), action: params[2], note: params[3] });
      return { rows: [], rowCount: 1 };
    }
    if (normalized.startsWith("SELECT e.event_id, e.event_name, e.description, e.category")) {
      const event = events.get(Number(params[0]));
      if (!event) return { rows: [], rowCount: 0 };
      return { rows: [{
        ...event,
        event_time: "10:00",
        event_date: "2026-12-20",
        expected_participants: 20,
        registration_url: null,
        image_url: null,
        video_url: null,
        review_note: null,
        poster_mime_type: null,
        club_name: event.club_id === 10 ? "AI Club" : "Other Club",
        history: history.filter(entry => entry.event_id === event.event_id).map(entry => ({ by: "Admin User", action: entry.action, note: entry.note, createdAt: "2026-12-11T10:30:00" })),
      }], rowCount: 1 };
    }
    if (normalized.startsWith("SELECT event_id FROM events WHERE event_id = $1 AND club_id = $2")) {
      const event = events.get(Number(params[0]));
      const allowed = event && event.club_id === Number(params[1]);
      return { rows: allowed ? [{ event_id: event.event_id }] : [], rowCount: allowed ? 1 : 0 };
    }
    if (normalized.startsWith("SELECT event_id FROM events WHERE event_id = $1")) {
      const event = events.get(Number(params[0]));
      return { rows: event ? [{ event_id: event.event_id }] : [], rowCount: event ? 1 : 0 };
    }
    if (normalized.startsWith("SELECT er.registration_id, er.user_id AS student_user_id")) {
      const event = events.get(Number(params[0]));
      const result = registrations.filter(registration => registration.event_id === Number(params[0]) && event && (params.length === 1 || event.club_id === Number(params[1])))
        .map(registration => ({
          registration_id: registration.registration_id,
          student_user_id: registration.user_id,
          event_id: registration.event_id,
          student_name: users.get(registration.user_id).full_name,
          student_email: users.get(registration.user_id).email,
          registered_at: registration.registered_at,
        }));
      return { rows: result, rowCount: result.length };
    }
    if (normalized.startsWith("SELECT er.registration_id, er.event_id, TO_CHAR(er.registered_at")) {
      const targetUserId = Number(params[0]);
      const result = registrations
        .filter(registration => {
          const event = events.get(registration.event_id);
          return registration.user_id === targetUserId && event && event.status !== "deleted";
        })
        .map(registration => {
          const event = events.get(registration.event_id);
          return {
            registration_id: registration.registration_id,
            event_id: event.event_id,
            registered_at: registration.registered_at,
            event_name: event.event_name,
            category: event.category,
            venue: event.venue,
            status: event.status,
            event_date: "2026-12-20",
            event_time: "10:00",
            club_name: event.club_id === 10 ? "AI Club" : "Other Club",
          };
        });
      return { rows: result, rowCount: result.length };
    }
    if (normalized.startsWith("DELETE FROM event_registrations WHERE user_id = $1 AND event_id = $2")) {
      const [userId, eventId] = params.map(Number);
      const idx = registrations.findIndex(r => r.user_id === userId && r.event_id === eventId);
      if (idx === -1) return { rows: [], rowCount: 0 };
      const [removed] = registrations.splice(idx, 1);
      return { rows: [{ registration_id: removed.registration_id }], rowCount: 1 };
    }
    if (normalized.startsWith("SELECT event_id, status, expected_participants FROM events WHERE event_id = $1 FOR UPDATE")) {
      const event = events.get(Number(params[0]));
      return {
        rows: event ? [{ event_id: event.event_id, status: event.status, expected_participants: event.expected_participants ?? null }] : [],
        rowCount: event ? 1 : 0,
      };
    }
    if (normalized.startsWith("SELECT registration_id FROM event_registrations WHERE user_id = $1 AND event_id = $2")) {
      const [userId, eventId] = params.map(Number);
      const found = registrations.find(r => r.user_id === userId && r.event_id === eventId);
      return { rows: found ? [{ registration_id: found.registration_id }] : [], rowCount: found ? 1 : 0 };
    }
    if (normalized.startsWith("SELECT COUNT(*)::int AS count FROM event_registrations WHERE event_id = $1")) {
      const eventId = Number(params[0]);
      const count = registrations.filter(r => r.event_id === eventId).length;
      return { rows: [{ count }], rowCount: 1 };
    }
    if (normalized.startsWith("INSERT INTO event_registrations (user_id, event_id) VALUES ($1, $2)")) {
      const [userId, eventId] = params.map(Number);
      const event = events.get(eventId);
      if (!event || event.status !== "published") return { rows: [], rowCount: 0 };
      const exists = registrations.some(registration => registration.user_id === userId && registration.event_id === eventId);
      if (exists) return { rows: [], rowCount: 0 };
      registrations.push({ registration_id: String(registrations.length + 51), user_id: userId, event_id: eventId, registered_at: "2026-12-11T11:00:00" });
      return { rows: [{ registration_id: registrations.at(-1).registration_id }], rowCount: 1 };
    }
    if (normalized.startsWith("SELECT event_id, status FROM events WHERE event_id = $1")) {
      const event = events.get(Number(params[0]));
      return { rows: event ? [{ event_id: event.event_id, status: event.status }] : [], rowCount: event ? 1 : 0 };
    }
    throw new Error(`Unexpected SQL in event-management test pool: ${normalized}`);
  }

  const pool = {
    users, events, registrations, history,
    query,
    async connect() { return { query, release() {} }; },
  };
  return pool;
}

function tokenFor(userId) {
  return jwt.sign({ userId, tokenVersion: 0 }, process.env.JWT_SECRET, { expiresIn: "5m" });
}

test("primary admin can publish pending events and reject only with a reason", async (t) => {
  const db = fixture();
  setPool(db);
  t.after(() => setPool(null));
  const admin = tokenFor(1);

  const approved = await invokeApp("POST", "/api/events/100/review", { token: admin, body: { action: "approve" } });
  assert.equal(approved.status, 200);
  assert.equal(db.events.get(100).status, "published");
  assert.equal(db.history[0].action, "approve");

  const missingReason = await invokeApp("POST", "/api/events/103/review", { token: admin, body: { action: "reject" } });
  assert.equal(missingReason.status, 400);
  assert.equal(db.events.get(103).status, "pending");
  const rejected = await invokeApp("POST", "/api/events/103/review", { token: admin, body: { action: "reject", note: "Incomplete details" } });
  assert.equal(rejected.status, 200);
  assert.equal(db.events.get(103).status, "rejected");
  assert.equal(db.history.at(-1).action, "reject");
});

test("primary admin can unpublish, republish, and soft-delete with history and registrations preserved", async (t) => {
  const db = fixture();
  setPool(db);
  t.after(() => setPool(null));
  const admin = tokenFor(1);

  const unpublished = await invokeApp("POST", "/api/admin/events/101/lifecycle", { token: admin, body: { action: "unpublish" } });
  assert.equal(unpublished.status, 200);
  assert.equal(db.events.get(101).status, "unpublished");
  assert.equal(db.registrations.length, 1);
  assert.equal(db.history.at(-1).action, "unpublish");
  const blockedRegistration = await invokeApp("POST", "/api/events/101/register", { token: tokenFor(3), body: {} });
  assert.equal(blockedRegistration.status, 404);
  assert.equal(db.registrations.length, 1);
  assert.equal((await invokeApp("POST", "/api/admin/events/101/lifecycle", { token: admin, body: { action: "unpublish" } })).status, 409);

  const republished = await invokeApp("POST", "/api/admin/events/101/lifecycle", { token: admin, body: { action: "republish" } });
  assert.equal(republished.status, 200);
  assert.equal(db.events.get(101).status, "published");
  assert.equal(db.history.at(-1).action, "republish");

  const deleted = await invokeApp("POST", "/api/admin/events/101/lifecycle", { token: admin, body: { action: "delete" } });
  assert.equal(deleted.status, 200);
  assert.equal(db.events.get(101).status, "deleted");
  assert.equal(db.registrations.length, 1);
  assert.equal(db.history.at(-1).action, "delete");
  assert.equal((await invokeApp("POST", "/api/admin/events/101/lifecycle", { token: admin, body: { action: "republish" } })).status, 409);
});

test("lifecycle and review writes are denied to non-primary administrators and representatives", async (t) => {
  const db = fixture();
  setPool(db);
  t.after(() => setPool(null));

  for (const userId of [2, 3, 4]) {
    const result = await invokeApp("POST", "/api/admin/events/101/lifecycle", { token: tokenFor(userId), body: { action: "unpublish" } });
    assert.equal(result.status, 403);
  }
  assert.equal((await invokeApp("POST", "/api/events/100/review", { token: tokenFor(2), body: { action: "approve" } })).status, 403);
  assert.equal(db.events.get(101).status, "published");
  assert.equal(db.history.length, 0);
});

test("registration lookup is available to primary admin and an owning club representative only", async (t) => {
  const db = fixture();
  setPool(db);
  t.after(() => setPool(null));

  const adminResult = await invokeApp("GET", "/api/events/101/registrations", { token: tokenFor(1) });
  assert.equal(adminResult.status, 200);
  assert.equal(adminResult.body.registrations[0].studentUserId, 3);
  assert.equal(adminResult.body.registrations[0].studentName, 'Student, "One"');
  assert.equal(adminResult.body.registrations[0].studentEmail, "student@example.test");
  assert.equal(adminResult.body.registrations[0].registeredAt, "2026-12-11T10:30:00");

  const ownClub = await invokeApp("GET", "/api/events/101/registrations", { token: tokenFor(4) });
  assert.equal(ownClub.status, 200);
  assert.equal(ownClub.body.registrations.length, 1);
  const crossClub = await invokeApp("GET", "/api/events/104/registrations", { token: tokenFor(4) });
  assert.equal(crossClub.status, 404);
  assert.equal((await invokeApp("GET", "/api/events/101/registrations", { token: tokenFor(3) })).status, 403);
  assert.equal((await invokeApp("GET", "/api/events/101/registrations", { token: tokenFor(2) })).status, 403);
});

test("duplicate student registrations return alreadyRegistered and do not create a second row", async (t) => {
  const db = fixture();
  setPool(db);
  t.after(() => setPool(null));

  const duplicate = await invokeApp("POST", "/api/events/101/register", { token: tokenFor(3), body: {} });
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.body.alreadyRegistered, true);
  assert.equal(db.registrations.length, 1);

  const first = await invokeApp("POST", "/api/events/101/register", { token: tokenFor(4), body: {} });
  const second = await invokeApp("POST", "/api/events/101/register", { token: tokenFor(4), body: {} });
  assert.equal(first.body.alreadyRegistered, false);
  assert.equal(second.body.alreadyRegistered, true);
  assert.equal(db.registrations.filter(registration => registration.user_id === 4 && registration.event_id === 101).length, 1);
});

test("authenticated user can list and cancel their own event registrations", async (t) => {
  const db = fixture();
  setPool(db);
  t.after(() => setPool(null));
  const student = tokenFor(3);

  const list = await invokeApp("GET", "/api/me/registrations", { token: student });
  assert.equal(list.status, 200);
  assert.equal(list.body.registrations.length, 1);
  assert.equal(list.body.registrations[0].eventId, "101");

  const cancel = await invokeApp("DELETE", "/api/events/101/register", { token: student });
  assert.equal(cancel.status, 200);
  assert.equal(db.registrations.length, 0);

  const missingCancel = await invokeApp("DELETE", "/api/events/101/register", { token: student });
  assert.equal(missingCancel.status, 404);
});

test("enforces event capacity and hides soft-deleted events from student registrations while setting security headers", async (t) => {
  const db = fixture();
  setPool(db);
  t.after(() => setPool(null));

  // Event 104 has capacity 1
  const firstReg = await invokeApp("POST", "/api/events/104/register", { token: tokenFor(3), body: {} });
  assert.equal(firstReg.status, 200);
  assert.equal(firstReg.headers["x-content-type-options"], "nosniff");
  assert.equal(firstReg.headers["x-frame-options"], "DENY");

  // Second student rejected with 409 capacity reached
  const fullReg = await invokeApp("POST", "/api/events/104/register", { token: tokenFor(4), body: {} });
  assert.equal(fullReg.status, 409);

  // Soft-deleted event disappears from /api/me/registrations while DB row stays
  db.events.get(104).status = "deleted";
  const myRegs = await invokeApp("GET", "/api/me/registrations", { token: tokenFor(3) });
  assert.equal(myRegs.status, 200);
  assert.equal(myRegs.body.registrations.some(r => r.eventId === "104"), false);
  assert.equal(db.registrations.some(r => r.event_id === 104), true);
});
