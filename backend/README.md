# Backend Setup (`backend`)

Install dependencies with `npm install`, then create `backend/.env` using `backend/.env.example` as a template. Never commit `.env` or `DEMO_CREDENTIALS.md`.

## Environment Variables

Required in `backend/.env`:

- `DB_HOST`, `DB_PORT`, `DB_NAME` (`aicoe_campus`), `DB_USER`, `DB_PASSWORD`
- `JWT_SECRET` (long random secret used to sign 2-hour JWTs)
- `PORT` (defaults to `5000`)

## Commands

```powershell
npm start    # Start Express API server on http://localhost:5000
npm test     # Run backend test suite (node --test)
```

## Key Authentication & Admin Endpoints

- `POST /api/register` — Register a `Guest` account (`@universalai.in` email, password 8–128 chars)
- `POST /api/login` — Authenticate and receive a JWT token (`@universalai.in` or `@aicoe.demo`)
- `GET /api/me` — Fetch the authenticated user profile and club/position assignment
- `PUT /api/auth/update-password` — Update the authenticated user's password after verifying `currentPassword`
- `GET /api/admin/stats` — Fetch live PostgreSQL user, club, and event counts (`primary_admin`, `secondary_admin`)
- `GET /api/events` / `POST /api/events` / `PUT /api/events/:eventId` — View, submit, and update club events with PNG/JPG/JPEG poster storage (`bytea`, max 5 MB)
- `GET /api/events/:eventId/poster` — Serve stored event posters (public for published events; JWT-restricted to admins and the owning club for unpublished events)
- `POST /api/events/:eventId/review` — Approve, reject (with required note), or request changes (`primary_admin` only)

## Demo Account Bootstrap

Run once (safe to re-run idempotently) after database migrations are applied:

```powershell
node scripts/setup-demo-accounts.js
```

Local demo account credentials are recorded in `backend/DEMO_CREDENTIALS.md` (gitignored).
