function normalizeRole(role) {
  return String(role || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function getAssignmentError(role, memberships, requestedClubId) {
  const normalizedRole = normalizeRole(role);
  if (["primary_admin", "secondary_admin", "admin", "patron", "secretary_1", "secretary_2"].includes(normalizedRole)) {
    return "Administrative and legacy officer accounts cannot be converted into Club Representatives.";
  }
  if (!['guest', 'club_admin'].includes(normalizedRole)) {
    return "Only an eligible Guest or existing Club Representative can be assigned.";
  }
  if (memberships.length > 1) {
    const clubs = memberships.map((membership) => membership.club_name).join(", ");
    return `This user already has multiple club memberships (${clubs}). No memberships were changed; resolve the existing memberships before assignment.`;
  }
  if (memberships.length === 1 && Number(memberships[0].club_id) !== requestedClubId) {
    return `This user already belongs to ${memberships[0].club_name}. Assignment to another club was rejected; the existing membership was not changed.`;
  }
  return null;
}

function getRepresentativePairError(presidentUserId, vicePresidentUserId) {
  if (!Number.isSafeInteger(presidentUserId) || presidentUserId < 1 ||
      !Number.isSafeInteger(vicePresidentUserId) || vicePresidentUserId < 1) {
    return "Select an existing user for both representative positions.";
  }
  if (presidentUserId === vicePresidentUserId) {
    return "The President and Vice President must be different users.";
  }
  return null;
}

module.exports = { getAssignmentError, getRepresentativePairError };
