# AICOE Campus Connect

AICOE Campus Connect is a full-stack campus events, clubs, and communications portal built for Universal AI University's Artificial Intelligence Centre of Excellence (AICOE).

## Technologies Used

- **Active Frontend (`frontend-new`)**: React 18, TypeScript, Vite 5, React Router v6, Tailwind CSS v4, Lucide React
- **Backend (`backend`)**: Node.js, Express 5, `jsonwebtoken` (JWT), `bcryptjs`, `pg` (PostgreSQL client), `dotenv`, `cors`
- **Database**: PostgreSQL (`aicoe_campus`) with binary `bytea` poster storage and relational role/membership constraints

## Main Features

- **JWT Authentication & Role-Based Portals**:
  - **Student / Guest (`/student`)**: Browse approved upcoming and past events, register for events, join campus clubs, and view the interactive campus calendar and newsletter.
  - **Club President (`/president`) & Vice President (`/vice-president`)**: Submit events with full descriptions, date, time, venue, expected participants, and PNG/JPG/JPEG posters (up to 5 MB), track submission status, view rejection reasons and review history, and edit/resubmit drafts or rejected events.
  - **COE Super Admin (`/super-admin`)**: View real-time PostgreSQL platform statistics (total users, clubs, events, pending, published, rejected), inspect submitted descriptions and uploaded posters, approve and publish events, reject events with a required reason, request changes, and assign club President/Vice President pairs.
  - **Secondary Admin (`/secondary-admin`)**: Monitor platform statistics, submissions, and review queues.
- **Account Settings & Update Password (`/account`)**:
  - Authenticated users can view their profile details and update their password (`PUT /api/auth/update-password`) after verifying their current password, while keeping their active session intact.

## Application Architecture

```text
aicoe-campus/
├── backend/                  # Express API server, PostgreSQL pool, auth, migrations, tests
│   ├── migrations/           # SQL migrations (001 through 006)
│   ├── scripts/              # setup-demo-accounts.js and verification utilities
│   ├── tests/                # Node test runner unit & route tests
│   ├── .env.example          # Environment variable template
│   └── server.js             # Express routes and PostgreSQL integration
├── frontend-new/             # Active React + TypeScript + Vite application
│   ├── public/               # Static university & club assets
│   └── src/                  # Pages, dashboards, auth store, API client
└── README.md
```

> Note: `frontend-new/` is the active frontend application. Do not use the legacy `frontend/` directory.

## Database Setup & Migrations

1. Ensure PostgreSQL is running (local PostgreSQL or Supabase-hosted PostgreSQL) and create/select the `aicoe_campus` database.
2. Copy `backend/.env.example` to `backend/.env` and configure either:
   - Local PostgreSQL (`DB_HOST`, `DB_PORT`, `DB_NAME=aicoe_campus`, `DB_USER`, `DB_PASSWORD`, `DB_SSL=false`), **or**
   - Supabase PostgreSQL (`DATABASE_URL` from Supabase Dashboard → Connect → Session/Transaction Pooler, or `DB_HOST` + `DB_SSL=true`).
3. Set a strong `JWT_SECRET` in `backend/.env`. Never commit `.env` files.
4. Apply SQL migrations in `backend/migrations/` (`001` through `007`) in order using `psql` after taking a backup:
   - `001-campus-connect-features.sql` (clubs, events status, review history, `event_registrations`, newsletters, announcements)
   - `002-password-reset.sql` (`token_version` on `users`)
   - `003-event-submission-details.sql` (`event_time`, `expected_participants`, `poster_data`, `poster_mime_type`)
   - `004-club-representative-roles.sql` (canonical roles + `club_admin` membership cardinality triggers)
   - `005-club-representative-positions.sql` (`president` / `vice_president` pair triggers)
   - `006-optional-historical-event-date.sql` (nullable date/time for historical events)
   - `007-event-lifecycle-and-registration-management.sql` (`unpublished`, `deleted` statuses, lifecycle actions, `event_registrations_event_id_idx`)

## Supabase Integration Notes

- **Architecture**: The Express backend (`backend/server.js`) connects to Supabase-hosted PostgreSQL over SSL (`createPoolConfig()` automatically enables `ssl: { rejectUnauthorized: false }` for remote `DATABASE_URL` or `DB_HOST` unless `DB_SSL=false`).
- **Authentication & RLS**: Authentication and role enforcement run on the Express backend via JWT + `bcrypt`. Keep `DB_PASSWORD`, `DATABASE_URL`, `JWT_SECRET`, and any Supabase `service_role` key strictly on the backend. If direct Supabase client access is added later, enable Row Level Security (RLS) on all tables.
- **Poster Storage**: Event posters (PNG/JPG/JPEG, max 5 MB) are currently stored in `events.poster_data` (`BYTEA`) and served via `GET /api/events/:eventId/poster` with JWT access control for unpublished/rejected/deleted events. If migrating to Supabase Storage later, use a private bucket with signed URLs for unpublished posters and public/CDN URLs only after approval.

## Running Locally

### 1. Backend (`backend`)

```powershell
cd backend
npm install
npm start
```

- Backend API URL: `http://localhost:5000`
- Run backend tests:

```powershell
cd backend
npm test
```

### 2. Active Frontend (`frontend-new`)

```powershell
cd frontend-new
npm install
npm run dev
```

- Frontend URL: `http://127.0.0.1:5173`
- Build for production:

```powershell
cd frontend-new
npm run build
```

Optional: set `VITE_API_URL` (origin only, e.g. `http://localhost:5000`) if the backend runs on a non-default host or port. Never put secrets in `VITE_*` variables.

## Demo Accounts

To provision the demonstration Super Admin (`primary_admin`) and Club President / Vice President accounts (`club_admin`) in PostgreSQL safely and idempotently:

```powershell
cd backend
node scripts/setup-demo-accounts.js
```

Demo login credentials are stored locally in `backend/DEMO_CREDENTIALS.md` (excluded from Git via `.gitignore`). Never commit passwords, `.env` files, or database backup files to source control.

## Project Documentation & Reports

- [Presentation & Viva Guide](docs/AICOE_PROJECT_PRESENTATION_AND_VIVA_GUIDE.md) — Architecture, code walkthrough, 100 viva Q&As, and live demonstration script
- [Supabase Migration Report](docs/SUPABASE_MIGRATION_REPORT.md) — Migration status, local baseline, step-by-step cutover commands, and rollback plan
- [Final Project Verification Report](docs/FINAL_PROJECT_VERIFICATION_REPORT.md) — Complete verification matrix and test results
