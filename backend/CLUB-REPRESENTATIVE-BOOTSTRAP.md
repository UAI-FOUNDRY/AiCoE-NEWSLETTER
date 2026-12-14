# Controlled COE Super Admin bootstrap

The role-expansion migration does not change any user records. Since the current database constraint does not allow `primary_admin`, the assignment interface remains unavailable until an authorized database operator explicitly designates the initial COE Super Admin.

## Required controls

1. Obtain documented approval from the university authority responsible for naming the COE Super Admin. Do not infer the account from the legacy role name: `Admin`, `Patron`, `Secretary 1`, and `Secretary 2` are not mapped automatically by the application.
2. Apply the separately reviewed role-expansion migration through the normal database change process. This document is not a migration and the application does not execute it.
3. Independently verify the chosen person's identity and existing `user_id`, email, and current role. Do not use credentials or JWT values for identity selection.
4. Have an authorized database operator run a separately reviewed, single-account update in a transaction. Bind the approved ID, verified email, and observed current role as parameters; require exactly one returned row matching the approved person. Commit only after that check; otherwise roll back.

Illustrative statement for the operator's reviewed transaction (placeholders are not executable SQL):

```sql
UPDATE public.users
SET role = 'primary_admin'
WHERE user_id = <approved_user_id>
  AND email = '<independently_verified_email>'
  AND role = '<verified_current_role>'
RETURNING user_id, full_name, email, role;
```

This is a distinct, explicit bootstrap action. It must not be bundled into the role migration or Club Representative assignment endpoint. Do not update `club_memberships` for the Super Admin. After commit, verify the user through the normal login flow and `GET /api/me`; do not print or share passwords or tokens.
