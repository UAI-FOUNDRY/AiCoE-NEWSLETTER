const UNIVERSITY_EMAIL_DOMAIN = "universalai.in";
const DEMO_EMAIL_DOMAIN = "aicoe.demo";

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function hasEmailDomain(email, domain) {
  const normalizedEmail = normalizeEmail(email);
  const separator = normalizedEmail.lastIndexOf("@");
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) &&
    separator > 0 &&
    normalizedEmail.slice(separator + 1) === domain;
}

function hasUniversityEmailDomain(email) {
  return hasEmailDomain(email, UNIVERSITY_EMAIL_DOMAIN);
}

function isAllowedLoginEmail(email) {
  return hasEmailDomain(email, UNIVERSITY_EMAIL_DOMAIN) || hasEmailDomain(email, DEMO_EMAIL_DOMAIN);
}

module.exports = {
  UNIVERSITY_EMAIL_DOMAIN,
  DEMO_EMAIL_DOMAIN,
  hasUniversityEmailDomain,
  isAllowedLoginEmail,
  normalizeEmail,
};
