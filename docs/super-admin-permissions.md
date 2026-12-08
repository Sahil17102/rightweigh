# Super Admin implemented permission boundaries

This document covers the implemented Super Admin slice only. It is not the complete permission matrix in the pasted master prompt. The referenced `Gym_Fitness_Management_Master_SOW.pdf` was not supplied.

## Authentication and authorization

- Login accepts email or phone plus password. Only an active user whose primary role is `super_admin` can receive an OTP.
- The six-digit email OTP is hashed, expires after ten minutes, allows at most five attempts, and is rate limited.
- The development code is returned only in `local` or unit-test environments. Production sends an email and never includes the code in the response.
- Protected routes require Sanctum authentication, active-account middleware and a server-side Super Admin role check. Hiding navigation is not authorization.
- The initial account is seeded only when `APP_ENV=local`; production credentials require a trusted provisioning process.

## Implemented capabilities

| Capability | Server-side boundary |
|---|---|
| Dashboard, profile, branches, users, audit and health | Authenticated active Super Admin only |
| Create/edit branch | Validated fields; changes are recorded in the Super Admin audit ledger |
| Deactivate branch | Requires reason and explicit impact confirmation; preserves historical records |
| Create Branch Admin | Requires existing branch and one manager, reception or finance permission template; branch ID is persisted in the existing branch access model |
| Suspend/reactivate user | Requires reason; suspension revokes Sanctum personal access tokens and database sessions |
| Suspend Super Admin | Cannot suspend the last active Super Admin |
| System health | Returns status/configuration class only; no infrastructure secrets |

Branch-scoped Admin and Trainer checks remain in their existing route groups. This implementation does not grant Super Admin-derived access to member health data or modify the public landing page.

## Not yet provided

Configurable roles and granular permission editing, multi-role active-role selection, MFA enrollment/recovery, session management UI, reauthentication for sensitive actions, invitations, approval workflows, financial ledgers, privacy workflows, backup/restore controls and full security-event monitoring are not implemented here.

## Local sign-in

Open `http://localhost:5173/super-admin/login`. In local development, use `super.admin@rightweigh.local` and `RightweighDemo!2026`; submit the displayed development OTP as the second factor. These are disposable local fixtures, never production credentials. OTP expires after ten minutes and is limited to five attempts.
