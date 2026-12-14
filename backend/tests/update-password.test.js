const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { Readable } = require("node:stream");
const bcrypt = require("bcryptjs");
const { hasUniversityEmailDomain, isAllowedLoginEmail } = require("../email-policy");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-for-unit-tests";
const { app, setPool } = require("../server");

function invokeApp(method, url, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? null : Buffer.from(JSON.stringify(body), "utf8");
    const req = Readable.from(payload ? [payload] : []);
    req.method = method;
    req.url = url;
    req.headers = {
      host: "localhost",
      ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])),
    };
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
    res.end = (chunk, encoding, cb) => {
      if (chunk && typeof chunk !== "function") {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      const raw = Buffer.concat(chunks).toString("utf8");
      let parsed = raw;
      try {
        parsed = JSON.parse(raw);
      } catch {
        // leave raw string if not JSON
      }
      if (typeof chunk === "function") chunk();
      else if (typeof cb === "function") cb();
      resolve({ status: res.statusCode, body: parsed, raw });
      return res;
    };

    app(req, res, reject);
  });
}

function createInMemoryPool(initialUsers) {
  const users = new Map(initialUsers.map((user) => [user.user_id, { ...user }]));

  return {
    users,
    async query(sql, params = []) {
      const normalized = sql.replace(/\s+/g, " ").trim();

      if (normalized.startsWith("SELECT user_id, full_name, email, role, token_version FROM users WHERE user_id = $1")) {
        const user = users.get(Number(params[0]));
        return { rows: user ? [{ ...user }] : [] };
      }

      if (normalized.startsWith("SELECT user_id, full_name, email, password_hash, role, token_version FROM users WHERE LOWER(email) = $1")) {
        const target = String(params[0]).toLowerCase();
        const user = Array.from(users.values()).find((u) => u.email.toLowerCase() === target);
        return { rows: user ? [{ ...user }] : [] };
      }

      if (normalized.startsWith("SELECT user_id, password_hash FROM users WHERE user_id = $1")) {
        const user = users.get(Number(params[0]));
        return { rows: user ? [{ user_id: user.user_id, password_hash: user.password_hash }] : [] };
      }

      if (normalized.startsWith("UPDATE users SET password_hash = $1 WHERE user_id = $2")) {
        const user = users.get(Number(params[1]));
        if (!user) return { rows: [], rowCount: 0 };
        user.password_hash = params[0];
        return { rows: [], rowCount: 1 };
      }

      throw new Error(`Unexpected SQL in mock pool: ${normalized}`);
    },
  };
}

test("authenticated update-password flow satisfies all security and validation requirements", async (t) => {
  const initialPassword = "InitialPassword123";
  const otherInitialPassword = "OtherUserPass456";
  const updatedPassword = "UpdatedPassword789";

  const mockPool = createInMemoryPool([
    {
      user_id: 1,
      full_name: "Campus Student",
      email: "student@universalai.in",
      password_hash: await bcrypt.hash(initialPassword, 4),
      role: "Guest",
      token_version: 0,
    },
    {
      user_id: 2,
      full_name: "Other Student",
      email: "other@universalai.in",
      password_hash: await bcrypt.hash(otherInitialPassword, 4),
      role: "Guest",
      token_version: 0,
    },
  ]);

  setPool(mockPool);
  t.after(() => setPool(null));

  // Unauthenticated request is rejected
  const unauthRes = await invokeApp("PUT", "/api/auth/update-password", {
    body: {
      currentPassword: initialPassword,
      newPassword: updatedPassword,
      confirmNewPassword: updatedPassword,
    },
  });
  assert.equal(unauthRes.status, 401);
  assert.equal(unauthRes.body.success, false);

  // Invalid JWT is rejected
  const badTokenRes = await invokeApp("PUT", "/api/auth/update-password", {
    headers: { Authorization: "Bearer invalid.jwt.token" },
    body: {
      currentPassword: initialPassword,
      newPassword: updatedPassword,
      confirmNewPassword: updatedPassword,
    },
  });
  assert.equal(badTokenRes.status, 401);

  // Login with initial password
  const login1 = await invokeApp("POST", "/api/login", {
    body: { email: "student@universalai.in", password: initialPassword },
  });
  assert.equal(login1.status, 200);
  assert.equal(login1.body.success, true);
  assert.ok(login1.body.token);
  const authHeaders = { Authorization: `Bearer ${login1.body.token}` };

  // 2. Incorrect current password is rejected
  const wrongCurrent = await invokeApp("PUT", "/api/auth/update-password", {
    headers: authHeaders,
    body: {
      currentPassword: "WrongPassword123",
      newPassword: updatedPassword,
      confirmNewPassword: updatedPassword,
    },
  });
  assert.equal(wrongCurrent.status, 400);
  assert.equal(wrongCurrent.body.success, false);
  assert.match(wrongCurrent.body.message, /incorrect/i);

  // 3. Mismatched new passwords are rejected
  const mismatched = await invokeApp("PUT", "/api/auth/update-password", {
    headers: authHeaders,
    body: {
      currentPassword: initialPassword,
      newPassword: updatedPassword,
      confirmNewPassword: "DifferentPassword999",
    },
  });
  assert.equal(mismatched.status, 400);
  assert.equal(mismatched.body.success, false);
  assert.match(mismatched.body.message, /do not match/i);

  // 4. Weak passwords are rejected
  for (const weak of ["short", "1234567", "        ", "a".repeat(129)]) {
    const weakRes = await invokeApp("PUT", "/api/auth/update-password", {
      headers: authHeaders,
      body: {
        currentPassword: initialPassword,
        newPassword: weak,
        confirmNewPassword: weak,
      },
    });
    assert.equal(weakRes.status, 400);
    assert.equal(weakRes.body.success, false);
  }

  // Attempting to pass another userId/email in body cannot affect user 2
  const otherHashBefore = mockPool.users.get(2).password_hash;

  // 1. Correct current password updates successfully
  const updateRes = await invokeApp("PUT", "/api/auth/update-password", {
    headers: authHeaders,
    body: {
      userId: 2,
      email: "other@universalai.in",
      currentPassword: initialPassword,
      newPassword: updatedPassword,
      confirmNewPassword: updatedPassword,
    },
  });
  assert.equal(updateRes.status, 200);
  assert.equal(updateRes.body.success, true);
  assert.equal(updateRes.body.password_hash, undefined);
  assert.notEqual(mockPool.users.get(1).password_hash, updatedPassword);
  assert.equal(await bcrypt.compare(updatedPassword, mockPool.users.get(1).password_hash), true);
  assert.equal(mockPool.users.get(2).password_hash, otherHashBefore);

  // Session stays logged in after update
  const meAfterUpdate = await invokeApp("GET", "/api/me", { headers: authHeaders });
  assert.equal(meAfterUpdate.status, 200);
  assert.equal(meAfterUpdate.body.user.userId, 1);

  // 5. Updated password works for the next login
  const loginNew = await invokeApp("POST", "/api/login", {
    body: { email: "student@universalai.in", password: updatedPassword },
  });
  assert.equal(loginNew.status, 200);
  assert.equal(loginNew.body.success, true);
  assert.ok(loginNew.body.token);

  // 6. Old password no longer works
  const loginOld = await invokeApp("POST", "/api/login", {
    body: { email: "student@universalai.in", password: initialPassword },
  });
  assert.equal(loginOld.status, 401);
  assert.equal(loginOld.body.success, false);

  // Removed forgot/reset password endpoints are no longer exposed
  const forgotRes = await invokeApp("POST", "/api/auth/forgot-password", {
    body: { email: "student@universalai.in" },
  });
  assert.equal(forgotRes.status, 404);

  const resetRes = await invokeApp("POST", "/api/auth/reset-password", {
    body: { token: "x".repeat(43), password: updatedPassword },
  });
  assert.equal(resetRes.status, 404);
});

test("login email policy permits university and demo domains while registration remains university-only", () => {
  assert.equal(isAllowedLoginEmail("admin@aicoe.demo"), true);
  assert.equal(isAllowedLoginEmail("student@universalai.in"), true);
  assert.equal(isAllowedLoginEmail("student@gmail.com"), false);
  assert.equal(hasUniversityEmailDomain("admin@aicoe.demo"), false);
  assert.equal(hasUniversityEmailDomain("student@universalai.in"), true);
});
