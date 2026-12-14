const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { buildSslConfig, createPoolConfig, parseValidDatabaseUrl } = require("../server");

test("detects invalid and placeholder DATABASE_URL values", () => {
  for (const invalidUrl of [
    "",
    "   ",
    "psql -h aws-0-ap-south-1.pooler.supabase.com -p 5432 -d postgres -U postgres.ref",
    "postgresql://postgres.ref:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
    "postgresql://postgres.ref:%5BYOUR-PASSWORD%5D@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
    "postgresql://postgres.ref:YOUR-PASSWORD@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
    "postgresql://postgres.ref:replace-me@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
    "postgresql://postgres.ref:@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
    "http://postgres.ref:secret@localhost:5432/postgres",
  ]) {
    assert.equal(parseValidDatabaseUrl(invalidUrl), null, `Expected invalid/placeholder URL to be rejected: ${invalidUrl}`);
  }
});

test("accepts valid PostgreSQL DATABASE_URL and configures strict SSL for remote hosts", () => {
  const validUrl = "postgresql://postgres.ref:ActualStrongPass123@aws-0-ap-south-1.pooler.supabase.com:5432/postgres";
  const parsed = parseValidDatabaseUrl(validUrl);
  assert.ok(parsed);
  assert.equal(parsed.hostname, "aws-0-ap-south-1.pooler.supabase.com");

  const cfg = createPoolConfig({
    DATABASE_URL: validUrl,
    DB_SSL_CA_PATH: path.join(os.tmpdir(), "nonexistent-ca-cert.crt"),
  });
  assert.equal(cfg.connectionString, validUrl);
  assert.equal(cfg.host, undefined);
  assert.equal(cfg.ssl.rejectUnauthorized, true);
});

test("falls back to DB_* configuration when DATABASE_URL is a placeholder", () => {
  const cfg = createPoolConfig({
    DATABASE_URL: "postgresql://postgres.ref:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres",
    DB_HOST: "aws-0-ap-south-1.pooler.supabase.com",
    DB_PORT: "5432",
    DB_NAME: "postgres",
    DB_USER: "postgres.ref",
    DB_PASSWORD: "ActualDbPassword",
    DB_SSL_CA_PATH: path.join(os.tmpdir(), "nonexistent-ca-cert.crt"),
  });

  assert.equal(cfg.connectionString, undefined);
  assert.equal(cfg.host, "aws-0-ap-south-1.pooler.supabase.com");
  assert.equal(cfg.port, 5432);
  assert.equal(cfg.database, "postgres");
  assert.equal(cfg.user, "postgres.ref");
  assert.equal(cfg.password, "ActualDbPassword");
  assert.equal(cfg.ssl.rejectUnauthorized, true);
});

test("preserves non-SSL default for local PostgreSQL when DB_HOST is localhost", () => {
  const cfg = createPoolConfig({
    DATABASE_URL: "",
    DB_HOST: "localhost",
    DB_PORT: "5432",
    DB_NAME: "aicoe_campus",
    DB_USER: "postgres",
    DB_PASSWORD: "local-password",
  });

  assert.equal(cfg.host, "localhost");
  assert.equal(cfg.ssl, undefined);
});

test("loads CA certificate when present and always enforces rejectUnauthorized: true", () => {
  const tmpCert = path.join(os.tmpdir(), `test-supabase-ca-${Date.now()}.crt`);
  fs.writeFileSync(tmpCert, "-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----\n", "utf8");
  try {
    const ssl = buildSslConfig({ DB_SSL_CA_PATH: tmpCert });
    assert.equal(ssl.rejectUnauthorized, true);
    assert.match(ssl.ca, /BEGIN CERTIFICATE/);

    const fallbackSsl = buildSslConfig({ DB_SSL_CA_PATH: path.join(os.tmpdir(), "missing-cert.crt") });
    assert.equal(fallbackSsl.rejectUnauthorized, true);
    assert.equal(fallbackSsl.ca, undefined);
  } finally {
    fs.unlinkSync(tmpCert);
  }
});

test("defaults the CA certificate to backend/certs and resolves relative DB_SSL_CA_PATH from the backend folder", () => {
  const certDir = path.join(__dirname, "..", "certs");
  const relCert = path.join("certs", "test-relative-ca.crt");
  const absCert = path.join(__dirname, "..", relCert);
  fs.mkdirSync(certDir, { recursive: true });
  fs.writeFileSync(absCert, "-----BEGIN CERTIFICATE-----\nREL\n-----END CERTIFICATE-----\n", "utf8");
  try {
    const ssl = buildSslConfig({ DB_SSL_CA_PATH: relCert });
    assert.match(ssl.ca, /REL/);
  } finally {
    fs.rmSync(absCert, { force: true });
  }
});
