# AICOE Campus Connect

The redesigned React/Vite frontend uses the existing Express and PostgreSQL backend. Published events, club profiles and memberships, newsletter articles, announcements, authentication, event registrations, submissions, and review decisions are served by the API. Demo content is stored in PostgreSQL and created through the existing authenticated API workflows.

## Requirements

- Node.js and npm
- PostgreSQL with the existing AICOE Campus Connect database
- The existing backend's `backend/.env` configuration (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `JWT_SECRET`; `PORT` is optional)
- `psql` or another PostgreSQL client for the additive migration

Keep backend credentials in `backend/.env`. Never put database credentials or JWT secrets in frontend code or `VITE_*` variables.

## Database migration

`backend/migrations/001-campus-connect-features.sql` has been applied to the PostgreSQL database configured for this workspace. For another environment, apply it after taking a backup. The migration adds event status/media/review fields, review history and event-registration tables, optional club contact/social fields, newsletter metadata, and announcements. Existing events are marked published; no accounts or clubs are created.

Apply `backend/migrations/010-club-newsletters.sql` after the existing migrations before using club newsletter management. It adds nullable `newsletters.club_id` with `ON DELETE SET NULL`; existing newsletter records are preserved as campus-wide articles. This migration has not been run by this implementation task.

From PowerShell in the project root, run this with your normal PostgreSQL connection values (the password is prompted for):

```powershell
psql -h <DB_HOST> -p <DB_PORT> -U <DB_USER> -d <DB_NAME> -v ON_ERROR_STOP=1 -f .\backend\migrations\001-campus-connect-features.sql
```

Club administrators must have the `club_admin` role assigned by an authorized database administrator and exactly one row in `club_memberships` for their assigned club. Other administrator roles must also be assigned explicitly. Self-registration always creates a `Guest`.

## Run locally

Terminal 1 — backend:

```powershell
cd C:\Users\mouli\Desktop\aicoe-campus\backend
npm start
```

Terminal 2 — redesigned frontend:

```powershell
cd C:\Users\mouli\Desktop\aicoe-campus\frontend-new
npm run dev
```

The API defaults to `http://localhost:5000`; the frontend uses that API origin by default. To use another origin, set `VITE_API_URL` to the origin only (for example, `http://localhost:5000`, without `/api`).

## Features and data

- Login, Guest registration, logout, session restoration, and role information use the backend. The two-hour JWT is stored in browser `localStorage`; all privileged operations re-check the current database role on the server.
- Public events and club directory data are read from PostgreSQL. Joining a club and event registration require a signed-in account.
- An assigned club administrator can save event drafts, submit/edit eligible events, and view persisted review feedback/history. Primary and secondary administrators can approve, reject, or request changes; the server enforces each transition.
- The calendar, landing page's recent/upcoming sections, dashboard, and dedicated event/club/newsletter pages render API data.
- Newsletter categories, expandable stories, dynamic club filters, and announcements are database-backed. A primary administrator can publish campus-wide stories; designated club Presidents and Vice Presidents can create drafts or immediately publish, edit, preview, and delete only their club's stories without admin approval.
- Club social links, contact fields, and event image/video URLs are optional database fields. Social buttons are hidden when a real link has not been configured.
- Events can be filtered by category and club; clubs can be searched and filtered by category. Announcement publication dates are returned by the API and shown with each update.

## Seed realistic sample content

`backend/seed-mock-data.js` creates eight future events, six newsletter articles, and six announcements through the existing backend API. Events are submitted as pending by an existing `club_admin` assigned to one club and approved through the normal admin review endpoint by an existing `primary_admin`. Newsletter articles and announcements are published through their authenticated API endpoints. The script fills only missing club categories, preserves descriptions and existing records, serializes concurrent seed runs, and skips content with matching stable titles.

Provision the administrator accounts and club membership using your authorized account-management process first. The script never registers users, changes roles, or inserts published content directly. Set these variables only in the current terminal (do not add them to frontend variables or commit them):

- `SEED_PRIMARY_ADMIN_EMAIL` and `SEED_PRIMARY_ADMIN_PASSWORD`
- `SEED_CLUB_ADMIN_EMAIL` and `SEED_CLUB_ADMIN_PASSWORD`
- Optional: `SEED_API_URL` (defaults to `http://localhost:5000`)

Run from PowerShell:

```powershell
Set-Location 'C:\Users\mouli\Desktop\aicoe-campus\backend'
$env:SEED_PRIMARY_ADMIN_EMAIL = '<authorized primary admin email>'
$env:SEED_PRIMARY_ADMIN_PASSWORD = '<authorized primary admin password>'
$env:SEED_CLUB_ADMIN_EMAIL = '<authorized club admin email>'
$env:SEED_CLUB_ADMIN_PASSWORD = '<authorized club admin password>'
node .\seed-mock-data.js
```

The seed command is safe to repeat. It needs the backend running and its normal database environment configured. It exits without content changes if either login does not have the required existing role and club assignment.

## Commands

```powershell
npm run build
npm run preview
```
