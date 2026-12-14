# AICOE Campus Connect — Supabase Migration Report

**Target Supabase Project:** `hbztnmxjtugmeobzsres` (`aws-0-ap-south-1.pooler.supabase.com:5432`, database `postgres`, Session Pooler)  
**Local Source Database:** PostgreSQL `aicoe_campus`

---

## 1. Current Status Summary

| Step | Status | Details |
| --- | --- | --- |
| `backend/.env` `DATABASE_URL` format | **BLOCKED** | Currently holds a `psql -h ... -p 5432 -d postgres -U postgres.hbztnmxjtugmeobzsres` CLI string (`97` chars, no password) instead of a `postgresql://...` URI. |
| Remote Supabase connection & SSL test | **BLOCKED** | Not attempted because `DATABASE_URL` lacks a valid PostgreSQL URI and password. |
| Local database backups | **PASS** | `aicoe_campus_before_007_migration.backup` and `aicoe_campus_before_supabase_migration.backup` (`656,603` bytes, `710` TOC entries via `pg_restore --list`) verified intact. |
| Schema & SQL migration compatibility (`001`–`007`) | **PASS** | All 7 migrations use standard PostgreSQL DDL/PLpgSQL with no unsupported extensions. |
| `createPoolConfig()` SSL & pooling readiness | **PASS** | `backend/server.js` automatically enables `ssl: { rejectUnauthorized: false }` for remote `DATABASE_URL` / `DB_HOST` with pool limits (`max: 10`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 10000`). |
| Remote schema & data migration | **NOT TESTED** | Pending valid `DATABASE_URL` in `backend/.env`. |
| Application cutover to Supabase | **NOT TESTED** | Pending migration verification. |

---

## 2. Verified Local Database Baseline (`aicoe_campus`)

| Table | Verified Row Count |
| --- | ---: |
| `users` | 11 |
| `clubs` | 4 |
| `club_memberships` | 9 |
| `events` | 1 |
| `event_review_history` | 2 |
| `event_registrations` | 0 |
| `newsletters` | 0 |
| `announcements` | 0 |
| `password_reset_tokens` | 0 |

---

## 3. Exact Steps to Complete the Supabase Migration

### Step 1: Set the Valid Session Pooler URI in `backend/.env`
1. Open Supabase Dashboard → Project `hbztnmxjtugmeobzsres` → **Connect** → **Session pooler** → **URI**.
2. Copy the URI (`postgresql://postgres.hbztnmxjtugmeobzsres:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres`).
3. Replace `[YOUR-PASSWORD]` with your real database password (URL-encode special characters like `@`, `:`, `/`, `?`, `#`, `%`).
4. Paste it into `backend/.env` as `DATABASE_URL=...`, keeping `JWT_SECRET` and all local `DB_*` variables intact.

### Step 2: Verify Remote Connection & Inspect Schema (Read-Only)
Test with Node/`pg` (`SELECT current_database(), current_user, version();`) and list `information_schema.tables` where `table_schema = 'public'`.

### Step 3: Restore Local Schema & Data to Supabase (`public` schema only)
From `backend/` (using the verified local backup or `pg_dump` `--schema=public --no-owner --no-acl`):
```powershell
# Export public schema + data (excluding Supabase internal schemas)
pg_dump -h localhost -p 5432 -U postgres -d aicoe_campus --schema=public --no-owner --no-acl -Fc -f ..\aicoe_campus_public_for_supabase.backup

# Restore into Supabase Session Pooler (set $env:PGPASSWORD or pass URI)
pg_restore --schema=public --no-owner --no-acl --dbname="$env:DATABASE_URL" ..\aicoe_campus_public_for_supabase.backup
```
*(Do not run against Supabase if `public` already contains conflicting tables—inspect first.)*

### Step 4: Post-Migration Verification
Compare local `aicoe_campus` and Supabase `public` tables for:
1. Exact row counts across all 9 tables (`users: 11`, `clubs: 4`, `club_memberships: 9`, `events: 1`, `event_review_history: 2`, etc.).
2. Identity sequence values (`SELECT setval(...)` / `last_value` >= `MAX(id)`).
3. Constraints (`events_status_check`, `event_review_history_action_check`, `users_role_check`, `club_memberships_representative_position_check`, `event_registrations_user_id_event_id_key`).
4. Triggers (`users_club_admin_membership_cardinality`, `memberships_club_admin_cardinality`, `memberships_representative_pair`, `users_representative_pair_role`).

---

## 4. Rollback Plan

Local PostgreSQL `aicoe_campus` is preserved untouched. To roll back immediately:
1. Clear or comment out `DATABASE_URL` in `backend/.env` (keeping `DB_HOST=localhost`, `DB_PORT=5432`, `DB_NAME=aicoe_campus`).
2. Restart `node server.js` in `backend/`.
3. If needed, restore from `aicoe_campus_before_supabase_migration.backup` using `pg_restore`.
