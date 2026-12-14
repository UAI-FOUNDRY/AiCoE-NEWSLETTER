# AICOE Campus Connect — Project Presentation & Viva Guide

> Written for B.Tech AI & ML demonstration and technical viva. Every section reflects the **actual implemented code** in `frontend-new/`, `backend/`, and PostgreSQL (`aicoe_campus`).

---

## 1. Project Fundamentals

### Introduction
**AICOE Campus Connect** is a full-stack web application built for Universal AI University's Artificial Intelligence Centre of Excellence (AICOE). It centralizes student club event proposals, administrative review and publishing, campus club memberships, event calendar discovery, student event registrations, and campus newsletters/announcements.

### Problem Statement
Campus clubs previously coordinated event proposals, posters, approvals, and student sign-ups across scattered spreadsheets, messages, and manual forms. This caused:
- Lack of a single approved event calendar for students.
- No standardized approval trail or rejection feedback for club representatives.
- Manual registration tracking without duplicate checks or clean CSV exports.

### Objectives
1. Provide role-based portals for **Students/Guests**, **Club Representatives** (President & Vice President), **Secondary Admins**, and the **COE Super Admin (`primary_admin`)**.
2. Enforce a structured event lifecycle (`draft` → `pending` → `published` / `changes_requested` / `rejected`, plus `unpublished` and soft-`deleted`).
3. Store event details, binary posters (PNG/JPG/JPEG up to 5 MB), review history, and student registrations reliably in PostgreSQL.
4. Secure every protected route with JWT authentication, `bcryptjs` password hashing, and server-side role/club isolation.

### Proposed Solution
A three-tier web application:
- **React + TypeScript SPA (`frontend-new/`)** for public discovery and role-specific dashboards.
- **Node.js + Express 5 REST API (`backend/server.js`)** for validation, authentication, authorization, and business rules.
- **PostgreSQL (`aicoe_campus`, ready for Supabase-hosted PostgreSQL)** for relational persistence and transactional integrity.

### Scope & Honest Limitations
- **Scope**: Event lifecycle management, poster upload/retrieval, club directory & join, student registration & cancellation, CSV export, newsletters, announcements, and authenticated password updates.
- **Not an AI system**: Although built for AICOE, the application is a campus management platform—it does not include ML models or generative AI features.
- **Limitations**: Posters are stored in PostgreSQL `BYTEA` (5 MB cap) rather than object storage; password updates are authenticated-only (self-service email reset was intentionally removed); ESLint is configured but not installed in `frontend-new/node_modules`.

---

## 2. Technology Stack

| Layer | Technology | Why It Is Used |
| --- | --- | --- |
| Frontend UI | **React 18 + TypeScript** | Component-based UI with compile-time type safety (`tsc`). |
| Build Tool | **Vite 5** | Fast local HMR dev server and optimized production bundling. |
| Routing | **React Router v6** | Client-side navigation and role-guarded portal routes (`AuthGate`, `PortalGuard`, `Guard`). |
| Styling | **Tailwind CSS v4 + custom CSS** | Responsive utility classes with consistent university palette (`ink`, `violet`, `mist`). |
| Backend Runtime | **Node.js + Express 5** | Lightweight REST API server with async error handling. |
| Auth & Crypto | **JWT (`jsonwebtoken`) + `bcryptjs`** | Stateless 2-hour bearer tokens and salted bcrypt password hashing (12 rounds). |
| Database | **PostgreSQL (`pg`)** | ACID transactions, foreign keys, CHECK constraints, triggers, and connection pooling (local & Supabase-ready). |

---

## 3. System Architecture & Data Flow

```text
Browser (React + TypeScript on 127.0.0.1:5173)
   │  fetch() + JSON + Authorization: Bearer <JWT>
   ▼
Express 5 API Server (backend/server.js on localhost:5000)
   │  optionalAuth -> requireAuth -> requireRoles / requireClubRepresentative
   │  Parameterized SQL ($1, $2, ...) via pg Pool
   ▼
PostgreSQL Database (aicoe_campus / Supabase PostgreSQL)
```

### Example End-to-End Flow: Submitting & Approving an Event
1. Club President fills out `EventForm` in `frontend-new/src/dash.tsx` and selects a PNG/JPG poster (`FileReader.readAsDataURL`).
2. `useStore().save()` calls `saveEvent()` in `frontend-new/src/api.ts`, sending `POST /api/events` with the JWT in `Authorization`.
3. `backend/server.js` runs `optionalAuth`, `requireAuth`, `requireRoles("club_admin")`, `requireClubRepresentative`, validates fields via `validEvent()` and magic bytes via `parsePoster()`, and executes a parameterized `INSERT INTO events ...` using `req.user.clubId` (never trusting a client-sent club ID).
4. Primary Admin logs in, views the pending event in `AdminHome` (`GET /api/events`), inspects the poster via `AuthPoster` (`GET /api/events/:eventId/poster` with JWT), and clicks **Approve & Publish** (`POST /api/events/:eventId/review`).
5. Inside a PostgreSQL transaction (`BEGIN ... COMMIT`), the backend updates `events.status = 'published'` and inserts an audit row in `event_review_history`.

---

## 4. Actual Code Walkthrough

- **[backend/server.js](file:///c:/Users/mouli/Desktop/aicoe-campus/backend/server.js)**: Express app, `createPoolConfig()` (local & Supabase SSL pooling), `optionalAuth` / `requireAuth` / `requireRoles` / `requireClubRepresentative` middleware, `parsePoster()` magic-byte validator, and all REST routes (`/api/login`, `/api/register`, `/api/me`, `/api/me/registrations`, `/api/auth/update-password`, `/api/events`, `/api/events/:id/poster`, `/api/events/:id/register`, `/api/events/:id/registrations`, `/api/events/:id/review`, `/api/admin/events/:id/lifecycle`, `/api/admin/stats`, `/api/clubs`).
- **[frontend-new/src/App.tsx](file:///c:/Users/mouli/Desktop/aicoe-campus/frontend-new/src/App.tsx)**: Top navigation bar, `AuthGate` (redirects unauthenticated users to `/login`), and route tree for public, student (`/student`), president (`/president`), vice president (`/vice-president`), secondary admin (`/secondary-admin`), super admin (`/super-admin`), and account settings (`/account`).
- **[frontend-new/src/api.ts](file:///c:/Users/mouli/Desktop/aicoe-campus/frontend-new/src/api.ts)**: Centralized `request()` wrapper attaching the `localStorage` JWT (`aicoe_token`), handling `401` session expiration, and typing all API calls.
- **[frontend-new/src/store.tsx](file:///c:/Users/mouli/Desktop/aicoe-campus/frontend-new/src/store.tsx)**: React Context (`StoreProvider`) holding `user`, `events`, `clubs`, `articles`, `announcements`, and action methods (`login`, `logout`, `save`, `decide`, `manageEventLifecycle`, `join`, `register`, `reload`).
- **[frontend-new/src/dash.tsx](file:///c:/Users/mouli/Desktop/aicoe-campus/frontend-new/src/dash.tsx)**: Role-protected `Guard`, `ClubHome`, `EventForm` (with module-level `EventField` preventing input focus loss), `AdminHome` (live stats, search, filters, lifecycle buttons, detail modal), `EventRegistrationPanel` (live table + CSV export), and `Review`.
- **[frontend-new/src/CampusPages.tsx](file:///c:/Users/mouli/Desktop/aicoe-campus/frontend-new/src/CampusPages.tsx)**: `EventsPage`, `StudentPortal` (including **My Registrations** + cancel), `ClubsPage`, `CalendarPage`, and `NewsletterPage`.
- **[frontend-new/src/AuthPoster.tsx](file:///c:/Users/mouli/Desktop/aicoe-campus/frontend-new/src/AuthPoster.tsx)**: Fetches unpublished event posters with `Authorization: Bearer <token>` and renders object URLs safely.
- **[frontend-new/src/AccountSettings.tsx](file:///c:/Users/mouli/Desktop/aicoe-campus/frontend-new/src/AccountSettings.tsx)**: Profile summary and authenticated Update Password form with show/hide toggles.

---

## 5. Database Design Summary

- **`users`**: `user_id` (PK), `full_name`, `email` (unique), `password_hash`, `role` (`CHECK` constraint), `token_version`.
- **`clubs`**: `club_id` (PK), `club_name`, `description`, `category`, `president_name`, `contact_phone`, social links.
- **`club_memberships`**: `membership_id` (PK), `user_id` (FK → `users` CASCADE), `club_id` (FK → `clubs` CASCADE), `representative_position` (`president` / `vice_president` / `NULL`). Constraint triggers ensure each club has either 0 representatives or a distinct `(president, vice_president)` pair, and each `club_admin` belongs to exactly 1 club.
- **`events`**: `event_id` (PK), `club_id` (FK → `clubs` SET NULL), `event_name`, `description`, `category`, `event_date`, `event_time`, `expected_participants`, `venue`, `status` (`draft`, `pending`, `changes_requested`, `rejected`, `published`, `unpublished`, `deleted`), `poster_data` (`BYTEA`), `poster_mime_type`, `submitted_by`, `reviewed_by`, `review_note`.
- **`event_review_history`**: `history_id` (PK), `event_id` (FK → `events` CASCADE), `actor_user_id` (FK → `users`), `action` (`approve`, `reject`, `changes`, `unpublish`, `republish`, `delete`), `note`, `created_at`.
- **`event_registrations`**: `registration_id` (PK), `user_id` (FK → `users` CASCADE), `event_id` (FK → `events` CASCADE), `registered_at`, `UNIQUE (user_id, event_id)`, index `event_registrations_event_id_idx`.
- **Soft Deletion**: Normal admin deletion sets `events.status = 'deleted'` rather than running `DELETE FROM events`, so `event_registrations` and `event_review_history` are preserved.

---

## 6. Viva Questions & Answers (100+ Questions Across 14 Topics)

### A. Project Fundamentals (1–8)
1. **What is AICOE Campus Connect?** A full-stack web platform for managing campus club events, admin approvals, student registrations, and campus announcements at Universal AI University.
2. **What problem does it solve?** It replaces scattered forms and manual approvals with one centralized workflow where submissions, posters, approvals, and registrations are tracked in PostgreSQL.
3. **Who are the target users?** Students (`Guest`), Club Presidents & Vice Presidents (`club_admin`), Secondary Admins (`secondary_admin`), and the COE Super Admin (`primary_admin`).
4. **Why did you choose a web application instead of a desktop app?** A browser-based app works across laptops and phones with zero installation and supports centralized real-time database updates.
5. **Does the project use AI/ML models?** No. It is a campus management platform built for the AI Centre of Excellence; we do not claim AI features that are not implemented.
6. **What is the scope of the current version?** Authentication, role-based dashboards, event submission with 5 MB poster upload, review & lifecycle management, student registrations + CSV export, clubs, calendar, newsletters, and password updates.
7. **What are its current limitations?** Posters are stored as `BYTEA` in PostgreSQL (5 MB max) rather than cloud object storage, and there is no email-based password reset (replaced with authenticated Update Password).
8. **Why is `frontend-new/` used instead of `frontend/`?** `frontend-new/` is the active TypeScript + Tailwind v4 frontend connected to the Express/PostgreSQL backend; `frontend/` is a legacy folder.

### B. Frontend Development (9–16)
9. **Why React 18?** Component reusability, declarative UI updates, and strong ecosystem support with React Router and TypeScript.
10. **Why TypeScript?** It catches type mismatches (like API response shapes or missing status values) at compile time (`tsc`) before runtime.
11. **What is Vite's role?** Vite provides fast Hot Module Replacement (HMR) during development and bundles/minifies assets into `dist/` for production.
12. **How does React Router handle protected pages?** `AuthGate` checks if `user` exists (redirecting to `/login`), `PortalGuard` checks exact role/position, and `Guard` renders the portal sidebar.
13. **How is global state managed?** Through `StoreProvider` (`frontend-new/src/store.tsx`) using React Context + `useState`/`useCallback`/`useEffect`.
14. **Why did the Event Title input lose focus while typing, and how did you fix it?** `Field` was defined inside `EventForm`, so React treated it as a new component type on every re-render and remounted the `<input>`. Extracting `EventField` to module scope fixed it.
15. **How does `AuthPoster` work?** It fetches `/api/events/:id/poster` using `fetch()` with the `Authorization: Bearer` header, converts the blob via `URL.createObjectURL`, and revokes it on unmount.
16. **How is responsiveness handled?** Using Tailwind responsive prefixes (`sm:`, `md:`, `lg:`, `xl:`), `overflow-x-auto` tables, and a mobile hamburger menu below `1180px`.

### C. Backend Development (17–24)
17. **Why Node.js and Express 5?** JavaScript/TypeScript across the stack, non-blocking I/O for API requests, and clean middleware chaining.
18. **How is `backend/server.js` structured?** Environment loading (`dotenv`), `pg` Pool setup, auth/role middleware, validation helpers, REST routes, 404/500 handlers, and `startServer()` guarded by `require.main === module`.
19. **Why guard `app.listen` with `if (require.main === module)`?** So `npm test` can import `{ app, setPool }` without binding port 5000.
20. **What middleware runs on every request?** `cors()` and `express.json({ limit: "8mb" })` (8 MB to accommodate base64-encoded 5 MB posters).
21. **How are unhandled API routes handled?** `app.use("/api", ...)` returns HTTP `404` JSON `{ success: false, message: "API endpoint not found." }`.
22. **How are unexpected errors handled?** The Express 5 error middleware logs `error.message` and returns HTTP `500` JSON without leaking stack traces or DB credentials.
23. **How does `npm start` differ from `npm test`?** `npm start` runs `node server.js` against PostgreSQL; `npm test` runs `node --test` against all `backend/tests/*.test.js` files.
24. **Why keep Express instead of calling PostgreSQL directly from React?** Express keeps database credentials, role checks, bcrypt hashing, and business rules safely on the server.

### D. REST APIs (25–32)
25. **What is a REST API?** An HTTP interface using resource URLs (`/api/events`, `/api/clubs`) and standard methods (`GET`, `POST`, `PUT`, `DELETE`) with JSON payloads.
26. **Which HTTP status codes does your API return?** `200` OK, `201` Created, `400` Bad Request/Validation error, `401` Unauthenticated, `403` Forbidden role, `404` Not Found, `409` Conflict/Invalid state transition, `500` Server error.
27. **What does `POST /api/events/:eventId/review` do?** Allows `primary_admin` to `approve` (`published`), `reject` (`rejected`, note required), or `changes` (`changes_requested`, note required) on `pending` events.
28. **What does `POST /api/admin/events/:eventId/lifecycle` do?** Allows `primary_admin` to `unpublish` (`published` → `unpublished`), `republish` (`unpublished` → `published`), or soft-`delete` (`→ deleted`).
29. **Why did `/lifecycle` return 404 earlier?** An older `node server.js` process without the new route was running on port 5000, and migration `007` had not yet been applied.
30. **What does `GET /api/me/registrations` return?** All event registrations belonging to `req.user.userId` joined with event and club details.
31. **What does `DELETE /api/events/:eventId/register` do?** Cancels the authenticated user's registration for that event.
32. **What does `GET /api/admin/stats` return?** Live PostgreSQL counts for users, clubs, total/pending/published/unpublished/rejected/changes-requested/draft/deleted events, and registrations.

### E. PostgreSQL (33–40)
33. **Why PostgreSQL instead of a NoSQL database?** Campus data has strict relationships (users, clubs, memberships, events, registrations) that benefit from foreign keys, CHECK constraints, and ACID transactions.
34. **What is connection pooling (`pg.Pool`)?** Reusing a pool of open database connections (`max: 10`) instead of opening/closing a TCP connection on every HTTP request.
35. **How are posters stored in PostgreSQL?** Binary image bytes in `events.poster_data` (`BYTEA`) and MIME type in `events.poster_mime_type`.
36. **Why use `TO_CHAR(event_date, 'YYYY-MM-DD')`?** To return plain date strings without timezone shift bugs between UTC and local time.
37. **What does `ON CONFLICT (user_id, event_id) DO NOTHING` do?** Atomically prevents duplicate student registrations even under concurrent clicks.
38. **What does `FOR UPDATE` do in transactions?** Locks the target row(s) until `COMMIT`/`ROLLBACK` so concurrent updates cannot cause race conditions.
39. **What is `DEFERRABLE INITIALLY DEFERRED` on triggers?** It delays trigger validation until `COMMIT`, allowing two `club_admin` users and two `club_memberships` rows to be inserted together atomically.
40. **Why take `pg_dump -Fc` backups before migrations?** Custom-format (`-Fc`) backups allow full or selective restoration via `pg_restore` if anything goes wrong.

### F. Database Design (41–48)
41. **What are the main tables in `aicoe_campus`?** `users`, `clubs`, `club_memberships`, `events`, `event_review_history`, `event_registrations`, `newsletters`, `announcements`, `password_reset_tokens`.
42. **What is the relationship between `users` and `clubs`?** Many-to-many through `club_memberships`, with an additional `representative_position` (`president` / `vice_president`).
43. **How is the 1-President / 1-Vice-President per club rule enforced?** By a partial unique index `club_memberships_one_representative_per_position` and the `assert_club_representative_pair` trigger.
44. **What is the relationship between `events` and `event_registrations`?** One-to-many (`events.event_id` → `event_registrations.event_id`).
45. **How are duplicate registrations prevented at the DB level?** `UNIQUE (user_id, event_id)` on `event_registrations`.
46. **Why did migration `007` add `event_registrations_event_id_idx`?** To speed up lookups of all registrations for a given `event_id` (since the unique index starts with `user_id`).
47. **What is the difference between soft delete and physical delete?** Soft delete sets `status = 'deleted'`, keeping the row, registrations, and review history; physical `DELETE` would cascade-delete `event_registrations` and `event_review_history`.
48. **Why keep `event_review_history`?** It provides an immutable audit trail of who approved, rejected, unpublished, republished, or soft-deleted an event and why.

### G. Authentication (49–56)
49. **How does login work?** `POST /api/login` normalizes email, validates format/domain, fetches `password_hash`, checks it with `bcrypt.compare()`, and signs a 2-hour JWT containing `{ userId, tokenVersion }`.
50. **Why `bcryptjs` instead of plain SHA-256?** Bcrypt is intentionally slow (cost factor 12) and includes a per-password salt, protecting against rainbow-table and brute-force attacks.
51. **What is stored in the JWT?** Only `userId` and `tokenVersion` (plus `exp`/`iat`)—never passwords or sensitive PII.
52. **Where is the JWT stored on the frontend?** In browser `localStorage` under `aicoe_token` and sent via `Authorization: Bearer <token>`.
53. **How does session restoration work on page refresh?** `StoreProvider` reads `aicoe_token` on mount and calls `GET /api/me` to verify the token and load the user's current DB role.
54. **What does `token_version` do?** Allows server-side invalidation of older tokens if `token_version` is incremented in `users`.
55. **How does Update Password keep the user logged in?** `PUT /api/auth/update-password` verifies `currentPassword`, hashes `newPassword`, updates `password_hash`, and leaves `token_version` unchanged so the active session stays valid.
56. **Why are `@aicoe.demo` emails allowed on login while registration requires `@universalai.in`?** `isAllowedLoginEmail` permits demo accounts (`@aicoe.demo`) and university accounts (`@universalai.in`) to log in, while `hasUniversityEmailDomain` keeps public registration restricted to `@universalai.in`.

### H. Authorization (57–64)
57. **Difference between authentication and authorization?** Authentication verifies *who* you are (JWT); authorization verifies *what* you are allowed to do (`requireRoles`).
58. **Why aren't frontend route guards enough?** Anyone can call the backend API directly using `curl` or DevTools, so every privileged endpoint enforces `requireRoles` on the backend.
59. **Who can approve, reject, unpublish, republish, or soft-delete events?** Only `primary_admin`.
60. **Can `secondary_admin` approve or delete events?** No; `secondary_admin` can view dashboards and publish announcements, not approve/lifecycle events.
61. **How are club representatives scoped to their own club?** `POST /api/events` uses `req.user.clubId` from the DB lookup in `findUser()`, and `PUT /api/events/:eventId` checks `WHERE event_id = $14 AND club_id = $15`.
62. **Can a Club President view another club's registrations?** No; `GET /api/events/:eventId/registrations` checks `e.club_id = req.user.clubId` and returns `404` for other clubs.
63. **Can a user change their role on `POST /api/register`?** No; `/api/register` hardcodes `'Guest'` in the `INSERT` statement.
64. **Can `PUT /api/auth/update-password` change another user's password?** No; it updates `WHERE user_id = $2` using `req.user.userId` from the verified JWT.

### I. Security (65–72)
65. **How is SQL injection prevented?** Every query uses PostgreSQL parameterized placeholders (`$1`, `$2`, ...) instead of string concatenation.
66. **How are file uploads validated?** `parsePoster()` checks MIME (`image/png`, `image/jpeg`), base64 format, 5 MB byte limit, and PNG/JPEG magic header bytes.
67. **Why set `X-Content-Type-Options: nosniff` on poster responses?** Prevents browsers from MIME-sniffing uploaded bytes as HTML/scripts.
68. **How is CSV formula injection prevented?** `registrationsToCsv()` prefixes cells starting with `=`, `+`, `-`, or `@` with a single quote (`'`).
69. **How are secrets protected?** Stored in `backend/.env` (gitignored), never hardcoded in frontend code or logged in error messages.
70. **Why is `app.disable("x-powered-by")` called?** Avoids advertising the Express framework version in HTTP headers.
71. **What happens if `JWT_SECRET` is missing?** `/api/login` fails closed with HTTP `500` rather than signing insecure tokens.
72. **How are unpublished event posters protected?** `GET /api/events/:eventId/poster` returns `404` unless the event is `published` or the caller's JWT belongs to an admin or the owning club.

### J. Supabase (73–80)
73. **How does Supabase fit into the architecture?** Supabase provides hosted PostgreSQL; Express connects to it via `pg` using `DATABASE_URL` over SSL.
74. **Why use Supabase Session Pooler (port 5432)?** It supports IPv4/IPv6 clients and long-lived connection pools compatible with standard `pg.Pool` and transactions.
75. **How does `createPoolConfig()` handle SSL?** It enables `ssl: { rejectUnauthorized: false }` automatically when `DATABASE_URL` or `DB_HOST` is non-localhost (or `DB_SSL=true`).
76. **Why didn't you replace Express auth with Supabase Auth?** The existing JWT + `bcryptjs` + `token_version` + `club_memberships` system already enforces all university role rules cleanly.
77. **What is Row Level Security (RLS)?** PostgreSQL policies restricting row access per user; critical if a frontend calls Supabase directly, whereas here all DB access goes through Express using server-side credentials.
78. **Are all 7 migrations compatible with Supabase PostgreSQL?** Yes—they use standard SQL, PL/pgSQL triggers, and indexes with no unsupported extensions.
79. **Why keep `BYTEA` poster storage instead of Supabase Storage for now?** It works atomically with event rows and JWT access control with zero extra bucket configuration; Supabase Storage is a clean future upgrade.
80. **What is the rollback plan if Supabase has an issue?** Remove/comment `DATABASE_URL` in `backend/.env` and restart `backend/server.js` to fall back to the intact local `aicoe_campus` database.

### K. Testing (81–88)
81. **What testing framework does the backend use?** Node.js built-in `node:test` and `node:assert/strict` (`npm test`).
82. **How do backend tests run without needing a live DB?** `server.js` exports `setPool()`, allowing tests to inject an in-memory mock pool and dispatch requests directly to `app(req, res)`.
83. **How many backend tests exist and what do they cover?** 18 tests covering club representative policy, event review/lifecycle, registration lookup/cancellation, email policy, and update-password.
84. **What frontend tests exist?** `src/registration-csv.test.mjs` tests CSV quoting, escaping, and formula-injection protection; `tsc` verifies TypeScript types.
85. **What is the difference between unit tests and E2E tests?** Unit/route tests use mocked pools for fast deterministic checks; E2E tests run against the real `aicoe_campus` PostgreSQL database.
86. **Why was ESLint not run?** `eslint.config.js` is present, but the `eslint` package is not installed in `frontend-new/node_modules`.
87. **How do you ensure tests aren't testing stale code?** By running `npm test`, `node --test`, and `npm run build` after the final edits.
88. **Why never weaken assertions to make a test pass?** Passing a broken test hides real bugs that will fail during live demo or production use.

### L. Deployment (89–92)
89. **How is the frontend built for production?** `cd frontend-new; npm run build` runs `tsc && vite build` to output static files in `frontend-new/dist/`.
90. **How does the frontend know the backend URL?** Via `VITE_API_URL` (defaulting to `http://localhost:5000`).
91. **Which files must never be deployed or committed to Git?** `backend/.env`, `backend/DEMO_CREDENTIALS.md`, and `*.backup` files (all listed in `.gitignore`).
92. **What environment variables are required in production?** `DATABASE_URL` (or `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD`), `DB_SSL`, `JWT_SECRET`, and `PORT`.

### M. Project Challenges (93–96)
93. **What was the trickiest frontend bug?** The Event Title input losing focus on every keystroke due to defining `Field` inside `EventForm`.
94. **What caused the unpublished poster 404 in dashboards?** Standard `<img>` tags don't send `Authorization` headers, so unpublished posters failed auth until `AuthPoster` fetched them with the JWT.
95. **What caused the `/lifecycle` 404?** An older backend process running on port 5000 plus unapplied migration `007`.
96. **What blocked Supabase cutover?** `DATABASE_URL` in `backend/.env` was saved as a `psql` command without a password instead of a `postgresql://` URI.

### N. Future Scope (97–100)
97. **Move posters to Supabase Storage** with signed URLs to reduce database size at scale.
98. **Email notifications** (using Brevo/SMTP or Resend) when events are approved or rejected.
99. **QR-code attendance check-in** for registered students at the event venue.
100. **Analytics & exportable reports** for semester-wide club participation trends.

---

## 7. Personal Presentation & Live Demo Script

### 2-Minute Introduction
> "Good morning/afternoon Professors. I am presenting **AICOE Campus Connect**, a full-stack campus event and club management platform built for Universal AI University. Previously, student clubs submitted event proposals and tracked student sign-ups manually across disconnected tools. To solve this, I built a React and TypeScript frontend (`frontend-new`) backed by a Node.js and Express 5 REST API (`backend`) and a PostgreSQL database (`aicoe_campus`). The platform enforces four distinct role portals—Students, Club Presidents/Vice Presidents, Secondary Admins, and the COE Super Admin—secured with JWT authentication and bcrypt password hashing. Club representatives submit events with posters up to 5 MB; the Super Admin reviews, approves, rejects with feedback, unpublishes, republishes, or soft-deletes events while preserving all student registrations and review history, and authorized users can export registration lists to CSV."

### Live Demonstration Sequence (Manual Checklist)
1. Open `http://127.0.0.1:5173` → show Home page, clubs, and calendar.
2. Log in as Club President (`president.aifoundry@aicoe.demo`, password in local `backend/DEMO_CREDENTIALS.md`).
3. Open **Submit Event** (`/president/new`) → type Event Title (continuous typing), add description, date, time, venue, participants, upload a PNG/JPG poster → click **Submit for approval**.
4. Refresh the page → confirm the `Pending` event and poster remain visible.
5. Log out → log in as Primary Admin (`admin@aicoe.demo`).
6. Show real PostgreSQL stat cards, search bar, and status filters → click **Details** or **Review** → inspect full description and poster → click **Approve & Publish**.
7. Log out → log in as a Student (`Guest` account) → browse `/events` → register for the published event → open **My Registrations** (`/student`).
8. Log out → log in as Primary Admin → open the event's **Details** modal → inspect registered students → click **Export CSV**.
9. Click **Unpublish** → show it disappears from `/events` → click **Republish** → confirm registrations are still intact → demonstrate **Delete** (soft delete) and show it in the **Deleted** tab.

### Advice for Handling Difficult Questions
- **If asked something you haven't implemented** (e.g., AI recommendations or Supabase Storage): Answer honestly—"Right now posters are stored in PostgreSQL `BYTEA` with a 5 MB limit and JWT access control; moving to Supabase Storage is planned as a future enhancement."
- **If you don't know a specific detail**: State what you do know about the module's responsibility and offer to check the exact file (`backend/server.js` or `frontend-new/src/dash.tsx`).
