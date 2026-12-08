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
| OpenAPI, ERD, API resources/policies, full test coverage | Not yet generated; authorization exists inline in current endpoints, but SOW's controller/service/policy architecture and broad tests remain. | Laravel API | 12 backend tests currently pass | In Progress |
| Flutter API compatibility | Separate Sanctum personal access token login is available; broader API contract remains incomplete. | `POST /api/v1/auth/mobile-token` | Not independently tested | In Progress |
| Trainer login and role authorization | Shared Laravel user identity; login requires `role=trainer` plus a provisioned trainer profile. Trainer routes require authenticated trainer role/profile. | `member-api/routes/trainer.php`, `src/trainer/TrainerPortal.jsx` | `TrainerApiTest`: trainer login and member-role rejection | Implemented for local trainer workspace |
| Assigned trainer clients | Trainer branch and active assignment scope are enforced for dashboard, client list, assessment, task and workout access. Local fixture assigns Maya to Priya. | trainer migrations, `DatabaseSeeder.php`, `routes/trainer.php` | `TrainerApiTest`: assigned/unassigned access boundary | Implemented for local trainer workspace |
| Trainer dashboard and follow-up tasks | Real client, open task, draft assessment and active plan counts; create/complete/reopen trainer tasks. | `TrainerPortal.jsx`, `trainer.css`, trainer API | `TrainerApiTest`; Vite production build | Implemented for local trainer workspace |
| Trainer assessments | Create timestamped draft/submitted goal, readiness and preference assessments; health limitation entry requires member health consent; safety note blocks plan assignment pending review. | trainer migrations, trainer API, trainer UI | Consent and assignment checks in `TrainerApiTest` | Implemented for local trainer workspace |
| Exercise library, workout drafting and member delivery | Published seeded exercises, assigned-member selection, schedule and sets/reps builder, server validation, draft and active assignment lifecycle. Assigned plans are returned only to the assigned member, whose completed workout is stored in shared session history. | trainer migrations/seeder/API/UI; `MemberPortal.jsx`, `routes/api.php` | `TrainerApiTest`: draft → assigned → member sees plan → workout completed; Vite production build | Implemented for local trainer workspace |
| Remaining trainer SOW modules | Nutrition, meal plans, session/credit ledger, trainer availability, group classes, messaging, notification events, earnings, reports, AI, media, admin permissions, mobile apps, full audit/OpenAPI remain unimplemented. | Pasted trainer spec areas 16–40 | Not tested | Not Started |

## Branch Admin ERP & CRM (scope from the pasted prompt only)

The referenced 20-page `Gym_Fitness_Management_Master_SOW.pdf` was not present in the attachments or repository. Page numbers and requirement IDs below therefore refer to sections in the pasted master prompt, not to unverified PDF pages. This implementation is a functional slice and does not claim to complete the full enterprise scope.

| Prompt section | Requirement | Implementation files / entities | API and verification | Status |
|---|---|---|---|---|
| §5, §52 | Shared identities, assigned-branch authorization and explicit manager/reception/finance subrole permissions | `branch_admin_accesses`, `User`, local-only seeder, `/api/v1/admin` scope gate | `/api/v1/admin/auth/login`, `/me`; `BranchAdminApiTest` covers branch isolation, non-admin denial and restricted subrole permissions | Tested for seeded permission sets; permission administration remains outstanding |
| §3, §4, §6 | Responsive Branch Admin shell, branch selector, light/dark theme and database-backed dashboard | `src/admin/BranchAdminPortal.jsx`, `branch-admin.css`; shared `branches`, `memberships`, `attendance_records` plus branch records | `GET /api/v1/admin/dashboard`; Vite production build and local browser review at `/admin/login` | Tested |
| §7, §8 | Branch CRM pipeline, duplicate lead prevention, stage history and trial booking | `crm_leads`, `crm_lead_activities`, `trial_bookings` | `GET/POST /leads`, `PATCH /leads/{id}`, `/leads/{id}/activities`, `GET/POST/PATCH /trials`; duplicate and isolation tests | Tested |
| §9, §10 | Branch member directory and membership plan read/create | Shared `users`, `memberships`, `membership_plans` (nullable `branch_id` added) | `GET /members`, `GET/POST /plans`; no billing or plan-purchase flow | In Progress |
| §6 | Branch tasks and follow-ups | `branch_admin_tasks` | `GET/POST/PATCH /tasks`; create and completion routes are implemented | Implemented |
| §16 | Branch attendance view and manual override | Shared `attendance_records`, `memberships` | `GET /attendance`, `POST /attendance/check-in`; manual entry requires active branch membership, reason and audit write | Implemented |
| §19, §50 | Admin assignment and revocation of a trainer/member relationship, visible to the existing Trainer Portal | Shared `trainer_profiles`, `trainer_client_assignments`, `users` | `GET /trainers`, `GET/POST/PATCH /trainer-assignments`; integration test assigns, trainer sees client, admin revokes, trainer loses access | Tested |
| §35 | Branch products and stock receipt/adjustment ledger | `branch_products`, `inventory_movements` | `GET/POST /products`, `POST /stock-movements`; transaction, negative-stock and branch-boundary tests | Tested |
| §32 | Expense submission and approved/submitted totals | `branch_expenses` | `GET/POST /expenses`, `/reports/finance`; no approval or payment is fabricated | Implemented |
| §38, §39 | Equipment register and service tickets | `branch_equipment`, `equipment_maintenance_tickets` | `GET/POST /equipment`, `/maintenance`; high-priority ticket marks asset unavailable | Implemented |
| §40, §46 | Branch announcements and scoped support records | `branch_announcements`, `branch_support_tickets` | `GET/POST /announcements`, `/support`; creation and read are implemented | Implemented |
| §48 | Read-only admin audit history | `branch_audit_logs` | `GET /audit-logs`; branch mutations write audit rows, API has no update/delete routes | Implemented |
| §45 | Attendance and expense reporting based on stored data | Shared `attendance_records`, `branch_expenses` | `/reports/attendance`, `/reports/finance`; finance report explicitly excludes unverified revenue | Implemented |
| §5, §17–§25, §29–§44, §47, §50–§55 | Permission administration, occupancy, payments, invoices, refunds, reconciliation, membership lifecycle approvals, trainer/staff scheduling and payroll, PT/classes/nutrition, POS returns/vendors, communication delivery, automation, tax settings, private media, full reports, MFA, OpenAPI completeness and other security/reliability requirements | Some supporting branch tables are present; remaining workflow models/services/approval integrations are not | Full acceptance tests and business rules depend on missing SOW and configured external providers | Blocked by External Dependency / In Progress |

Admin feature and API details are documented in `docs/branch-admin-erd.md`, `docs/branch-admin-permissions.md`, `docs/branch-admin-security-checklist.md`, and `docs/openapi-branch-admin.yaml`. The OpenAPI file is deliberately scoped to the implemented slice.

## Super Admin Control Center (scope from the pasted prompt only)

The referenced 20-page `Gym_Fitness_Management_Master_SOW.pdf` is not present in the repository or provided attachments. The entries below trace only the pasted Super Admin prompt; no claim is made about the missing PDF. This is a verified foundation, not completion of its full 72-section scope.

| Prompt scope | Implemented slice | API / files | Verification | Status |
|---|---|---|---|---|
| Shared identity and protected sign-in | Active Super Admin password check followed by hashed, expiring, attempt-limited email OTP; local/test-only code visibility; role gate; logout; active-account middleware also blocks suspended member, trainer, and branch-admin accounts. | `/api/v1/super-admin/auth/*`, `EnsureActiveAccount`, `User` | `SuperAdminApiTest`; local login UI | Tested; forgot/reset, MFA enrollment, sessions and recovery remain outstanding |
| Local bootstrap | Seeder creates Super Admin only under `APP_ENV=local`, configurable via `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`. | `config/super-admin.php`, `DatabaseSeeder.php` | Seeder ran against existing SQLite without reset | Tested locally; production provisioning remains outstanding |
| Organization dashboard | Counts and current occupancy use shared branches, membership, trainer, attendance, CRM and support tables; revenue and approvals are unavailable without verified ledgers/workflows. | `GET /api/v1/super-admin/dashboard` | Feature tests; build | Tested for available metrics; other analytics remain outstanding |
| Organization profile | Persisted profile fields and audit record on save. | `GET/PATCH /organization`, `organization_profiles` | Feature test | Tested; logo propagation, version history and publishing remain outstanding |
| Branch operations | List/create/edit/activate/deactivate; impact counts and explicit reason/confirmation before deactivation; historical rows preserved. Additional contact, capacity, hours, holiday and settings columns are additive. | `/branches`, `/branches/{id}`, `/status`, migration | Feature tests cover create, status impact, history preservation and audit | Tested; archive/closure, assignment changes, membership rules and branch tabs remain outstanding |
| Branch Admin provisioning | Create scoped Branch Admin with one explicit manager/reception/finance permission set and branch ID. | `/admins`, `branch_admin_accesses` | Feature test verifies scoped permissions | Tested for provided templates; invites, MFA and assignment history remain outstanding |
| User directory and suspension | Search/filter/paginated list; activate/suspend with reason; suspension revokes Sanctum tokens and database sessions; last active Super Admin protection. | `/users`, `/users/{id}/status` | Feature test verifies revocation and denied access | Tested; multi-role identity, duplicate resolution and session UI remain outstanding |
| Audit and health | Append-only Super Admin action history with search; database/API checks; integrations reported configured/unverified or not configured without returning secrets. | `/audit-logs`, `/system-health` | Feature tests; build | Tested; queue/backup observability and alert delivery remain outstanding |
| Portal UI | Responsive dashboard, branch comparison, branch/admin/user/profile/audit/health pages, unavailable-approvals notice, light/dark theme, local OTP form. | `src/super-admin/`, `src/App.jsx` | Vite production build; local browser route review | Implemented for API-backed slice |
| Remaining prompt sections | Membership lifecycle/approvals, finance/payments/refunds/tax, CRM, trainer/staff/payroll, scheduling/PT/classes, fitness/nutrition masters, POS/inventory, equipment, AI, communication, integrations, reports/exports, privacy/support, configurable roles, backups, Flutter and end-to-end workflows. | Not complete in Super Admin | Not covered by this slice | Not implemented / dependencies and client decisions required |

The implemented routes are described in `docs/openapi-super-admin.yaml`; permission boundaries and local sign-in guidance are in `docs/super-admin-permissions.md`. Full traceability against the missing source SOW is not possible.

## Development-only account fixtures

`php artisan db:seed` in `APP_ENV=local` creates two synthetic accounts on different local branches. Both use `RightweighDemo!2026` as the development password. These are not production credentials and must never be deployed. Registration is available for creating an individual account; its OTP is written to the local Laravel log when `APP_ENV=local`.

The same local seeder creates two branch-scoped trainer accounts (`priya.coach@rightweigh.local` and `dev.coach@rightweigh.local`) with the same development-only password, separate client assignments, and one unassigned Central Club demo member. Trainer privileges are not granted through public registration.

## External dependencies and decisions still required

- The pasted trainer prompt references a 20-page `Gym_Fitness_Management_Master_SOW.pdf`, but that PDF was not attached. Trainer scope here is based on the pasted prompt only and cannot be audited against the missing SOW.
- The pasted Branch Admin prompt references the same 20-page `Gym_Fitness_Management_Master_SOW.pdf`; it is not attached. Branch Admin traceability is to the pasted prompt sections only, and exact SOW coverage remains blocked until the source is supplied.
- Composer is not installed as a command on this workstation and the default PHP CLI has no extensions enabled. The application's local launcher creates a temporary PHP ini that loads bundled extensions; use it for tests. The repository already has Laravel's vendor dependencies, so the new backend code and tests were run without changing the package manifest.

- Provision MySQL and Redis for a production-like runtime; configure mail delivery for real verification messages.
- Configure Razorpay test credentials and webhook secret before enabling checkout.
- Approve operational rules for membership freezes, cancellations, branch access, class cancellation, taxes, and age safeguards.
- Configure approved AI credentials/provider, licensed exercise media, private object storage, and real-time transport if those modules are enabled.
- Define trainer/admin workflows and authorized role provisioning before staff-facing approvals can be exercised.
- Create or authorize production trainer accounts through a trusted administrative process. The local seeded coach account and all seeded data are development-only.
