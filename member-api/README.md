# Rightweigh Member API

Laravel REST API for the member web portal and future Flutter clients. The public landing page and its existing Express service remain separate.

## Local development

Requirements: PHP 8.3+, Composer, MySQL 8+ or MariaDB 10.6+, and Redis 6+. The API expects MySQL/Redis in normal local and production configuration. Copy `.env.example` to `.env`, create a database and restricted application user, set the database password, set `APP_KEY` (the Windows launcher creates a local key), configure Redis, and set mail delivery before using email verification.

```powershell
npm install
npm run dev:member
```

Open `http://localhost:5173/member`. Vite forwards `/api/v1/*` requests to Laravel on `http://localhost:8000`. To provision dependencies manually:

```sh
composer install
php artisan key:generate
php artisan migrate
```

The checked-in `.env.example` targets MySQL and Redis. The current workstation's ignored `.env` uses SQLite for migration and endpoint development because a MySQL service is not installed here; SQLite is not the production target. Set `MEMBER_DEV_SCANNER_ENABLED=true` only in a local environment to enable the development check-in simulator. Never enable that endpoint in production.

Local-only synthetic accounts are seeded by `php artisan db:seed` when `APP_ENV=local`:

| Email | Development password | Home club |
|---|---|---|
| `maya.demo@rightweigh.local` | `RightweighDemo!2026` | Central Club (Local) |
| `arjun.demo@rightweigh.local` | `RightweighDemo!2026` | North Club (Local) |

These accounts and memberships are fake fixtures for local testing only. The OTP from a newly registered account is written to `member-api/storage/logs/laravel.log` in local development.

## Current API surface

- `GET /api/v1/branches`
- `POST /api/v1/auth/register` with separate terms, privacy, health, AI, and progress-photo consent fields
- `POST /api/v1/auth/verification-code` and `POST /api/v1/auth/verify-email`
- `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/me`
- Authenticated member dashboard, hydration and workout session endpoints
- 90-second member entry token issuance and single-use, branch-bound local scanner validation

See [`../REQUIREMENTS_TRACKER.md`](../REQUIREMENTS_TRACKER.md) for the current scope, verified implementation, and remaining integrations. The portal is still an early implementation phase; it is not ready for production or public deployment.

All member records are scoped in the API by authenticated member ID and assigned branch. Payment, membership approvals, class booking, trainer assignment, nutrition plans, photo/AI processing, messaging, and administration remain to be implemented before this is production-ready. No payment or live gym entry is enabled by this API scaffold.
