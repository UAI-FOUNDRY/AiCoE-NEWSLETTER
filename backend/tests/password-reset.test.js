const test = require("node:test");
const assert = require("node:assert/strict");
const { hasUniversityEmailDomain, normalizeEmail } = require("../email-policy");
const {
  getEmailConfigurationIssues,
  isEmailConfigured,
  verifyEmailConfiguration,
} = require("../email-service");

test("normalizes and accepts only exact Universal AI University email domains", () => {
  assert.equal(normalizeEmail(" Student@UNIVERSALAI.IN "), "student@universalai.in");
  assert.equal(hasUniversityEmailDomain(" Student@UNIVERSALAI.IN "), true);

  for (const email of [
    "student@gmail.com",
    "student@yahoo.com",
    "student@outlook.com",
    "student@universalai.in.attacker.com",
    "student@universalai.in.example",
    "student.university@gmail.com",
    "student@@universalai.in",
    "@universalai.in",
  ]) {
    assert.equal(hasUniversityEmailDomain(email), false, email);
  }
});

test("email delivery requires SMTP credentials and a safe configured frontend URL", () => {
  const names = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM", "FRONTEND_URL"];
  const original = Object.fromEntries(names.map(name => [name, process.env[name]]));
  try {
    for (const name of names) delete process.env[name];
    assert.equal(isEmailConfigured(), false);
    assert.deepEqual(getEmailConfigurationIssues(), names);

    Object.assign(process.env, {
      SMTP_HOST: "smtp.example.test",
      SMTP_PORT: "587",
      SMTP_USER: "test-user",
      SMTP_PASS: "test-password",
      EMAIL_FROM: "AICOE <no-reply@example.test>",
      FRONTEND_URL: "http://localhost:5173",
    });
    assert.equal(isEmailConfigured(), true);
    assert.deepEqual(getEmailConfigurationIssues(), []);

    process.env.FRONTEND_URL = "http://campus.example.test";
    assert.equal(isEmailConfigured(), false);
    assert.deepEqual(getEmailConfigurationIssues(), ["FRONTEND_URL"]);
    process.env.FRONTEND_URL = "not a URL";
    assert.equal(isEmailConfigured(), false);
    assert.deepEqual(getEmailConfigurationIssues(), ["FRONTEND_URL"]);
  } finally {
    for (const name of names) {
      if (original[name] === undefined) delete process.env[name];
      else process.env[name] = original[name];
    }
  }
});

test("SMTP verification reports missing configuration without exposing secret values", async () => {
  const names = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASS", "EMAIL_FROM", "FRONTEND_URL"];
  const original = Object.fromEntries(names.map(name => [name, process.env[name]]));
  try {
    for (const name of names) delete process.env[name];

    await assert.rejects(verifyEmailConfiguration(), error => {
      assert.equal(error.code, "EMAIL_CONFIG_INVALID");
      assert.deepEqual(error.configurationIssues, names);
      assert.doesNotMatch(error.message, /password|secret|credential value/i);
      return true;
    });
  } finally {
    for (const name of names) {
      if (original[name] === undefined) delete process.env[name];
      else process.env[name] = original[name];
    }
  }
});
