const nodemailer = require("nodemailer");

const REQUIRED_EMAIL_ENV = [
  "SMTP_HOST",
  "SMTP_PORT",
  "SMTP_USER",
  "SMTP_PASS",
  "EMAIL_FROM",
  "FRONTEND_URL",
];

function getEmailConfigurationIssues() {
  const missing = REQUIRED_EMAIL_ENV.filter(name => !process.env[name]?.trim());
  if (missing.length > 0) return missing;

  const port = Number(process.env.SMTP_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return ["SMTP_PORT"];
  }

  let baseUrl;
  try {
    baseUrl = new URL(process.env.FRONTEND_URL);
  } catch {
    return ["FRONTEND_URL"];
  }
  if (
    !["http:", "https:"].includes(baseUrl.protocol) ||
    (baseUrl.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(baseUrl.hostname))
  ) {
    return ["FRONTEND_URL"];
  }

  return [];
}

function getEmailConfiguration() {
  if (getEmailConfigurationIssues().length > 0) return null;

  return {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.EMAIL_FROM,
    baseUrl: new URL(process.env.FRONTEND_URL),
  };
}

function createTransporter(configuration) {
  return nodemailer.createTransport({
    host: configuration.host,
    port: configuration.port,
    secure: configuration.port === 465,
    auth: {
      user: configuration.user,
      pass: configuration.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

function isEmailConfigured() {
  return getEmailConfigurationIssues().length === 0;
}

async function verifyEmailConfiguration() {
  const issues = getEmailConfigurationIssues();
  if (issues.length > 0) {
    const error = new Error("Email delivery configuration is incomplete or invalid.");
    error.code = "EMAIL_CONFIG_INVALID";
    error.configurationIssues = issues;
    throw error;
  }

  const configuration = getEmailConfiguration();
  await createTransporter(configuration).verify();
  return { host: configuration.host, port: configuration.port };
}

async function sendPasswordResetEmail(email, token) {
  const configuration = getEmailConfiguration();
  if (!configuration) throw new Error("Email delivery is not configured.");

  const resetUrl = new URL("/reset-password", configuration.baseUrl);
  resetUrl.searchParams.set("token", token);

  await createTransporter(configuration).sendMail({
    from: configuration.from,
    to: email,
    subject: "Reset Your AiCoE Campus Connect Password",
    text: [
      "We received a request to reset your AiCoE Campus Connect password.",
      "",
      `Use this link within 15 minutes: ${resetUrl.toString()}`,
      "",
      "If you did not request this reset, you can ignore this email. Your password will not change unless the link is used.",
    ].join("\n"),
    html: `<p>We received a request to reset your AiCoE Campus Connect password.</p><p><a href="${resetUrl.toString()}">Reset your password</a></p><p>This link expires in 15 minutes.</p><p>If you did not request this reset, you can ignore this email. Your password will not change unless the link is used.</p>`,
  });
}

module.exports = {
  getEmailConfigurationIssues,
  isEmailConfigured,
  sendPasswordResetEmail,
  verifyEmailConfiguration,
};
