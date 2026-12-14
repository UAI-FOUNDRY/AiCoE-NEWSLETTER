require("dotenv").config();

const { verifyEmailConfiguration } = require("../email-service");

verifyEmailConfiguration()
  .then(({ host, port }) => {
    console.log(`SMTP connection and authentication succeeded (${host}:${port}).`);
  })
  .catch(error => {
    if (error.code === "EMAIL_CONFIG_INVALID") {
      console.error(
        `Email delivery is not configured. Set or correct: ${error.configurationIssues.join(", ")}.`,
      );
    } else {
      const details = [
        error.code && `code=${error.code}`,
        error.responseCode && `responseCode=${error.responseCode}`,
      ].filter(Boolean);
      console.error(
        `SMTP connection or authentication failed${details.length ? ` (${details.join(", ")})` : ""}.`,
      );
    }
    process.exitCode = 1;
  });
