const test = require("node:test");
const assert = require("node:assert/strict");
const { getAssignmentError, getRepresentativePairError } = require("../club-representative-policy");

test("allows assignment when no memberships exist", () => {
  assert.equal(getAssignmentError("Guest", [], 12), null);
});

test("allows assignment when the existing membership is already the selected club", () => {
  assert.equal(
    getAssignmentError("club_admin", [{ club_id: 12, club_name: "AI Foundry" }], 12),
    null,
  );
});

test("rejects membership in a different club without suggesting a move", () => {
  const message = getAssignmentError(
    "Guest",
    [{ club_id: 4, club_name: "AI ConnectX" }],
    12,
  );
  assert.match(message, /already belongs to AI ConnectX/);
  assert.match(message, /was not changed/);
});

test("rejects users with multiple memberships and preserves those memberships", () => {
  const message = getAssignmentError(
    "Guest",
    [
      { club_id: 4, club_name: "AI ConnectX" },
      { club_id: 8, club_name: "AI Pulse" },
    ],
    12,
  );
  assert.match(message, /multiple club memberships/);
  assert.match(message, /No memberships were changed/);
});

test("protects canonical administrators and the legacy Admin account", () => {
  for (const role of ["primary_admin", "secondary_admin", "Admin", "Patron", "Secretary 1", "Secretary 2"]) {
    assert.match(getAssignmentError(role, [], 12), /cannot be converted|cannot be assigned/);
  }
});

test("accepts an eligible Guest or same-club representative membership", () => {
  assert.equal(getAssignmentError("Guest", [], 12), null);
  assert.equal(getAssignmentError("club_admin", [{ club_id: 12, club_name: "AI Foundry" }], 12), null);
});

test("requires two distinct valid users for the representative pair", () => {
  assert.equal(getRepresentativePairError(12, 13), null);
  assert.match(getRepresentativePairError(12, 12), /different users/);
  assert.match(getRepresentativePairError(0, 13), /existing user/);
  assert.match(getRepresentativePairError(12, Number.NaN), /existing user/);
});
