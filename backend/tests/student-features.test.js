const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { Readable } = require("node:stream");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "student-features-test-secret";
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
    res.write = (chunk, encoding) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      return true;
    };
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

function createStudentFeaturesFixture() {
  const users = new Map([
    [1, { user_id: 1, full_name: "Primary Admin", email: "admin@aicoe.demo", role: "primary_admin", token_version: 0 }],
    [2, { user_id: 2, full_name: "Secondary Admin", email: "sec@aicoe.demo", role: "secondary_admin", token_version: 0 }],
    [3, { user_id: 3, full_name: "Student User", email: "student@universalai.in", role: "Guest", token_version: 0 }],
    [4, { user_id: 4, full_name: "Club One Pres", email: "pres1@aicoe.demo", role: "club_admin", token_version: 0 }],
    [5, { user_id: 5, full_name: "Club Two Pres", email: "pres2@aicoe.demo", role: "club_admin", token_version: 0 }],
  ]);
  const repMemberships = new Map([
    [4, { club_id: 10, club_name: "AI Foundry", representative_position: "president" }],
    [5, { club_id: 20, club_name: "AI Builders", representative_position: "president" }],
  ]);
  const events = new Map([
    [101, { event_id: 101, status: "published" }],
    [102, { event_id: 102, status: "pending" }],
  ]);
  const savedEvents = [];
  const opportunities = [];
  const notifications = [];
  const feedback = [];
  let nextId = 1;

  async function query(sql, params = []) {
    const normalized = sql.replace(/\s+/g, " ").trim();
    if (["BEGIN", "COMMIT", "ROLLBACK"].includes(normalized)) return { rows: [], rowCount: 0 };

    if (normalized.startsWith("SELECT user_id, full_name, email, role, token_version FROM users WHERE user_id = $1")) {
      const u = users.get(Number(params[0]));
      return { rows: u ? [u] : [], rowCount: u ? 1 : 0 };
    }
    if (normalized.includes("FROM club_memberships cm JOIN clubs c ON c.club_id = cm.club_id WHERE cm.user_id = $1")) {
      const m = repMemberships.get(Number(params[0]));
      return { rows: m ? [m] : [], rowCount: m ? 1 : 0 };
    }
    if (normalized.startsWith("INSERT INTO saved_events")) {
      const [userId, eventId] = [Number(params[0]), Number(params[1])];
      const ev = events.get(eventId);
      if (!ev || ev.status !== "published") return { rows: [], rowCount: 0 };
      if (savedEvents.some((s) => s.user_id === userId && s.event_id === eventId)) return { rows: [], rowCount: 0 };
      const row = { saved_id: nextId++, user_id: userId, event_id: eventId, saved_at: "2026-12-14T10:00:00" };
      savedEvents.push(row);
      return { rows: [{ saved_id: row.saved_id }], rowCount: 1 };
    }
    if (normalized.startsWith("SELECT event_id FROM events WHERE event_id = $1 AND status = 'published'")) {
      const ev = events.get(Number(params[0]));
      return { rows: ev && ev.status === "published" ? [{ event_id: ev.event_id }] : [], rowCount: ev && ev.status === "published" ? 1 : 0 };
    }
    if (normalized.includes("FROM saved_events se JOIN events e ON e.event_id = se.event_id")) {
      const userId = Number(params[0]);
      const rows = savedEvents.filter((s) => s.user_id === userId && events.get(s.event_id)?.status === "published");
      return { rows, rowCount: rows.length };
    }
    if (normalized.startsWith("DELETE FROM saved_events WHERE user_id = $1 AND event_id = $2")) {
      const [userId, eventId] = [Number(params[0]), Number(params[1])];
      const idx = savedEvents.findIndex((s) => s.user_id === userId && s.event_id === eventId);
      if (idx >= 0) savedEvents.splice(idx, 1);
      return { rows: [], rowCount: idx >= 0 ? 1 : 0 };
    }
    if (normalized.startsWith("INSERT INTO opportunities")) {
      const row = {
        opportunity_id: nextId++,
        title: params[0],
        category: params[1],
        organization: params[2],
        description: params[3],
        deadline: params[4] || "",
        apply_url: params[5] || "",
        created_by: params[6],
        created_at: "2026-12-14T10:00:00",
        is_active: true,
      };
      opportunities.push(row);
      return { rows: [row], rowCount: 1 };
    }
    if (normalized.includes("FROM opportunities WHERE is_active = TRUE")) {
      return { rows: opportunities.filter((o) => o.is_active), rowCount: opportunities.length };
    }
    if (normalized.startsWith("INSERT INTO notifications")) {
      const dedupKey = params[6] || null;
      const userId = Number(params[0]);
      if (dedupKey && notifications.some((n) => n.user_id === userId && n.dedup_key === dedupKey)) {
        return { rows: [], rowCount: 0 };
      }
      const row = {
        notification_id: nextId++,
        user_id: userId,
        type: params[1],
        title: params[2],
        message: params[3],
        link: params[4],
        related_entity_type: params[5],
        related_entity_id: params[6],
        dedup_key: params[7],
        is_read: false,
        created_at: "2026-12-14T10:00:00",
      };
      notifications.push(row);
      return { rows: [row], rowCount: 1 };
    }
    if (normalized.includes("FROM notifications WHERE user_id = $1")) {
      const rows = notifications.filter((n) => n.user_id === Number(params[0]));
      return { rows, rowCount: rows.length };
    }
    if (normalized.startsWith("UPDATE notifications SET is_read = $1 WHERE notification_id = $2 AND user_id = $3")) {
      const n = notifications.find((x) => x.notification_id === Number(params[1]) && x.user_id === Number(params[2]));
      if (!n) return { rows: [], rowCount: 0 };
      n.is_read = Boolean(params[0]);
      return { rows: [{ notification_id: n.notification_id }], rowCount: 1 };
    }
    if (normalized.startsWith("UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE")) {
      for (const n of notifications) {
        if (n.user_id === Number(params[0])) n.is_read = true;
      }
      return { rows: [], rowCount: 1 };
    }
    if (normalized.startsWith("INSERT INTO student_feedback")) {
      const row = {
        feedback_id: nextId++,
        user_id: Number(params[0]),
        category: params[1],
        subject: params[2],
        message: params[3],
        status: "open",
        admin_note: null,
        created_at: "2026-12-14T10:00:00",
      };
      feedback.push(row);
      return { rows: [row], rowCount: 1 };
    }
    if (normalized.includes("FROM student_feedback WHERE user_id = $1")) {
      const rows = feedback.filter((f) => f.user_id === Number(params[0]));
      return { rows, rowCount: rows.length };
    }
    if (normalized.includes("FROM student_feedback f JOIN users u ON u.user_id = f.user_id")) {
      const rows = feedback.map((f) => ({
        ...f,
        student_name: users.get(f.user_id)?.full_name || "Student",
        student_email: users.get(f.user_id)?.email || "",
      }));
      return { rows, rowCount: rows.length };
    }
    if (normalized.startsWith("UPDATE student_feedback SET status = 'reviewed'")) {
      const f = feedback.find((x) => x.feedback_id === Number(params[2]));
      if (!f) return { rows: [], rowCount: 0 };
      f.status = "reviewed";
      f.admin_note = params[0];
      return { rows: [{ feedback_id: f.feedback_id, user_id: f.user_id, subject: f.subject }], rowCount: 1 };
    }
    throw new Error(`Unexpected SQL in student-features fixture: ${normalized}`);
  }

  return {
    pool: {
      query,
      connect: async () => ({ query, release: () => {} }),
    },
    notifications,
  };
}

function tokenFor(userId) {
  return jwt.sign({ userId, tokenVersion: 0 }, process.env.JWT_SECRET, { expiresIn: "1h" });
}

test("saved events bookmark, deduplicate, reject unpublished, and unbookmark", async () => {
  const fx = createStudentFeaturesFixture();
  setPool(fx.pool);
  const studentToken = tokenFor(3);

  const save1 = await invokeApp("POST", "/api/events/101/save", { token: studentToken });
  assert.equal(save1.status, 200);
  assert.equal(save1.body.saved, true);

  const saveDup = await invokeApp("POST", "/api/events/101/save", { token: studentToken });
  assert.equal(saveDup.status, 200);

  const savePending = await invokeApp("POST", "/api/events/102/save", { token: studentToken });
  assert.equal(savePending.status, 404);

  const list = await invokeApp("GET", "/api/me/saved-events", { token: studentToken });
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.savedEventIds, ["101"]);

  const remove = await invokeApp("DELETE", "/api/events/101/save", { token: studentToken });
  assert.equal(remove.status, 200);
  assert.equal(remove.body.saved, false);
});

test("opportunities allow authorized publishers and deny students", async () => {
  const fx = createStudentFeaturesFixture();
  setPool(fx.pool);
  const studentToken = tokenFor(3);
  const repToken = tokenFor(4);

  const denied = await invokeApp("POST", "/api/opportunities", {
    token: studentToken,
    body: {
      title: "Student Hack",
      category: "Hackathon",
      organization: "AICOE",
      description: "Test description",
    },
  });
  assert.equal(denied.status, 403);

  const created = await invokeApp("POST", "/api/opportunities", {
    token: repToken,
    body: {
      title: "Spring AI Hackathon",
      category: "Hackathon",
      organization: "AI Foundry",
      description: "Build campus AI tools.",
      deadline: "2027-02-01",
      applyUrl: "https://example.com/apply",
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.opportunity.title, "Spring AI Hackathon");

  const list = await invokeApp("GET", "/api/opportunities");
  assert.equal(list.status, 200);
  assert.equal(list.body.opportunities.length, 1);
});

test("student feedback creates admin queue item, primary admin reviews, and student receives notification", async () => {
  const fx = createStudentFeaturesFixture();
  setPool(fx.pool);
  const studentToken = tokenFor(3);
  const secondaryToken = tokenFor(2);
  const primaryToken = tokenFor(1);

  const submitted = await invokeApp("POST", "/api/feedback", {
    token: studentToken,
    body: { category: "Events", subject: "More workshops", message: "Please add weekend hands-on sessions." },
  });
  assert.equal(submitted.status, 201);
  const feedbackId = submitted.body.feedback.id;

  const secondaryPatch = await invokeApp("PATCH", `/api/admin/feedback/${feedbackId}`, {
    token: secondaryToken,
    body: { adminNote: "Should be denied" },
  });
  assert.equal(secondaryPatch.status, 403);

  const primaryPatch = await invokeApp("PATCH", `/api/admin/feedback/${feedbackId}`, {
    token: primaryToken,
    body: { adminNote: "Scheduled for next month." },
  });
  assert.equal(primaryPatch.status, 200);

  const notifs = await invokeApp("GET", "/api/me/notifications", { token: studentToken });
  assert.equal(notifs.status, 200);
  assert.equal(notifs.body.unreadCount, 1);
  assert.match(notifs.body.notifications[0].message, /Scheduled for next month/);

  const markRead = await invokeApp("PATCH", `/api/me/notifications/${notifs.body.notifications[0].id}/read`, {
    token: studentToken,
    body: { isRead: true },
  });
  assert.equal(markRead.status, 200);

  const notifsAfter = await invokeApp("GET", "/api/me/notifications", { token: studentToken });
  assert.equal(notifsAfter.body.unreadCount, 0);
});

test("cross-club representative cannot review another club's membership requests", async () => {
  const fx = createStudentFeaturesFixture();
  setPool(fx.pool);
  const otherRepToken = tokenFor(5); // club 20

  const forbiddenReview = await invokeApp("POST", "/api/clubs/10/memberships/1/review", {
    token: otherRepToken,
    body: { action: "approve" },
  });
  assert.equal(forbiddenReview.status, 403);
});
