# Rightweigh

Rightweigh is built with React + Vite, an Express API, and PostgreSQL. `render.yaml` defines the Render static site, API service, and PostgreSQL database as a single Blueprint connected to this GitHub repository.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:5173. The API health endpoint is http://localhost:5000/api/health.

## Pages

`/clubs`, `/classes`, `/timetable`, `/personal-training`, `/membership`, `/blog`, `/able`, `/visit-us`, and `/login` are available as separate pages. Journal stories and class details use nested paths.

Copy `.env.example` to `.env` and set `DATABASE_URL` to connect PostgreSQL. Set `FRONTEND_ORIGIN` to the frontend's origin when hosting the API separately.

## Trainer workspace (local development)

Start the React app and Laravel member API together with `npm run dev:member`. The Laravel service applies migrations and seeds development-only accounts in `APP_ENV=local`. If port 5173 is already in use, Vite selects the next free port and prints it in the terminal; open `/trainer/login` on that port.

Development trainer accounts (never deploy these seeded credentials):

- `priya.coach@rightweigh.local` / `RightweighDemo!2026` — Central Club, Maya assigned
- `dev.coach@rightweigh.local` / `RightweighDemo!2026` — North Club, Arjun assigned

The trainer workspace currently includes role-gated login, branch-scoped assigned clients, consent-aware fitness assessments, private follow-up tasks, a published exercise library, member-specific workout drafts, and assignment into the existing member workout flow. Other trainer areas remain tracked in `REQUIREMENTS_TRACKER.md`.

## Branch Admin workspace (local development)

Open `http://localhost:5173/admin/login` (or the alternate port printed by Vite if 5173 is already occupied). Branch Admin uses the existing Laravel API and shared SQLite development database; it does not provision a separate store. The public landing page and Member/Trainer entry points are unchanged.

Local-only branch manager accounts, seeded by `APP_ENV=local`:

- `central.admin@rightweigh.local` / `RightweighDemo!2026` — Central Club (Local)
- `north.admin@rightweigh.local` / `RightweighDemo!2026` — North Club (Local)
- `central.reception@rightweigh.local` / `RightweighDemo!2026` — Reception role, Central Club
- `central.finance@rightweigh.local` / `RightweighDemo!2026` — Finance role, Central Club

These are synthetic development accounts. Never deploy them. The current Branch Admin release implements branch-scoped access, explicit manager/reception/finance permissions, dashboard KPIs, lead pipeline and activity history, trial scheduling, member/plan lists, task follow-ups, attendance overrides, trainer allocation into the shared Trainer Portal, inventory receipts, expense submissions, equipment and maintenance tickets, announcements, support records, audit history, and record-backed reports. Payments, MFA, a permission administration UI, approval integrations and the other modules listed as outstanding in `REQUIREMENTS_TRACKER.md` are not represented as complete.

Backend tests (use the runtime ini written by `npm run dev:member` so PHP loads its extensions):

```powershell
$env:PHPRC = "$env:TEMP\rightweigh-member-php.ini"
php artisan test --compact
```

The OpenAPI surface, ERD sketch, permission boundary and security review notes are in `docs/`.

## Deploy to Render

Create a new Blueprint from `https://github.com/Sahil17102/rightweigh`. Render reads `render.yaml` and creates the static website, API service, and PostgreSQL database. All resources use the free plan; Render's free Postgres database expires 30 days after creation unless upgraded.
