# Rightweigh Member Portal Requirements Tracker

Status reflects the implementation present in this repository. “In Progress” means the user-facing scope or its required operational dependencies are incomplete; a route or screen alone is not treated as completion.

| SOW area | Current implementation | API / files | Verification | Status |
|---|---|---|---|---|
| Public landing page preservation | Existing public site remains the default route; member portal is isolated under `/member`. | `src/App.jsx`, `src/member/` | Vite production build | Implemented |
| Member portal shell and responsive styling | Sidebar, member dashboard, auth screens, theme control, local preview and logo. | `src/member/MemberPortal.jsx`, `src/member/member.css`, `src/member/member-auth.css` | Vite production build; manual local browser review | In Progress |
| Local development runtime | Vite and Laravel launch together; this machine uses SQLite because MySQL is unavailable. | `member-api/dev.ps1`, `vite.config.js`, `package.json` | `/member` and API branch endpoint return HTTP 200 | In Progress |
| Branches and member identity | Branch-scoped user model, normalized email/phone, demo branches and two isolated local demo accounts. | migrations, `User.php`, `DatabaseSeeder.php`, `GET /api/v1/branches` | Laravel feature suite | In Progress |
| Registration, consent, verification, session auth | Registration consent fields, email OTP, web session login/logout, Sanctum mobile token endpoint. | `routes/api.php`, `POST /api/v1/auth/*`, `GET /api/v1/me` | `MemberApiTest.php` | In Progress |
| Dashboard and membership summary | Member-owned dashboard data, membership and hydration/workout attendance counts; demo-only local preview is explicitly labeled. | `GET /api/v1/member/dashboard`, `MemberPortal.jsx` | Feature suite; local API smoke check | In Progress |
| Hydration | Add intake persists by member and branch; dashboard aggregates today's amount. | `POST /api/v1/member/hydration` | Feature suite | In Progress |
| Workout session persistence | Start session and save validated performance log, enforcing member ownership. Workout plans, pause/resume, sets, discomfort and trainer approval workflows are outstanding. | `POST/PATCH /api/v1/member/workouts`, `workout_sessions` | Feature suite | In Progress |
| Dynamic QR | Short-lived signed QR, single-use nonce, membership/branch validation; scanner is local-only and disabled unless explicitly enabled. | `POST /api/v1/member/qr-token`, `POST /api/v1/dev/scanner/check-in` | Security-focused feature tests pending | In Progress |
| Membership lifecycle and policies | Tables exist for plans and memberships; seeded demo plans are fixtures only. Purchase, renewals, freeze, transfers and cancellation approval are outstanding. | membership migrations, `membership_plans`, `memberships` | Not covered yet | In Progress |
| Payments, tax, invoices, refunds | No payment provider, verified webhook or billing ledger is connected. | No live routes yet | Not covered | Blocked by External Dependency |
| Exercise library, nutrition, food diary, progress | Navigation shell only; no complete member-owned workflows or data model yet. | `MemberPortal.jsx` | Not covered | Not Started |
| Trainer and PT booking | Navigation shell only; no availability, booking conflict or credit-ledger workflows yet. | `MemberPortal.jsx` | Not covered | Not Started |
| Group classes and calendar | Navigation shell only; class capacity and waitlist workflows are not implemented. | `MemberPortal.jsx` | Not covered | Not Started |
| Messaging, notifications and announcements | Navigation shell only; no conversations, notification preferences or event outbox yet. | `MemberPortal.jsx` | Not covered | Not Started |
| Help and support | Local preview form only; no persisted ticket API, lifecycle or attachments. | `MemberPortal.jsx` | Not covered | Not Started |
| Profile, privacy requests and consent history | Optional health/AI/photo consents are recorded; profile editing, export/correction/deletion requests and privacy history UI remain. | consent migrations, `PATCH /api/v1/member/consents` | Consent tests | In Progress |
| AI coach and food estimation | No AI responses are simulated or presented as live; secure consent-gated service is not configured. | No live route | Not covered | Blocked by External Dependency |
| MySQL, Redis, queue, WebSockets, storage | Production-oriented env example exists; local app uses SQLite and no Redis/WebSocket/storage service is configured. | `member-api/.env.example`, `member-api/README.md` | Not available on this workstation | Blocked by External Dependency |
| OpenAPI, ERD, API resources/policies, full test coverage | Not yet generated; authorization exists inline in current endpoints, but SOW's controller/service/policy architecture and broad tests remain. | Laravel API | 6 backend tests currently pass | In Progress |
| Flutter API compatibility | Separate Sanctum personal access token login is available; broader API contract remains incomplete. | `POST /api/v1/auth/mobile-token` | Not independently tested | In Progress |

## Development-only account fixtures

`php artisan db:seed` in `APP_ENV=local` creates two synthetic accounts on different local branches. Both use `RightweighDemo!2026` as the development password. These are not production credentials and must never be deployed. Registration is available for creating an individual account; its OTP is written to the local Laravel log when `APP_ENV=local`.

## External dependencies and decisions still required

- Provision MySQL and Redis for a production-like runtime; configure mail delivery for real verification messages.
- Configure Razorpay test credentials and webhook secret before enabling checkout.
- Approve operational rules for membership freezes, cancellations, branch access, class cancellation, taxes, and age safeguards.
- Configure approved AI credentials/provider, licensed exercise media, private object storage, and real-time transport if those modules are enabled.
- Define trainer/admin workflows and authorized role provisioning before staff-facing approvals can be exercised.
