# Branch Admin security review (current local release)

- [x] Admin account must have the provisioned `branch_admin` role and active branch access; there is no public admin registration route.
- [x] Login is throttled and password hashes use Laravel's configured hasher.
- [x] Authenticated admin endpoints require the shared Sanctum/session stack.
- [x] Every data query filters by authorized branch; user-supplied branch IDs are checked against branch grants.
- [x] Members returned by the directory endpoint expose only basic identity/contact fields, not health consent data or assessments.
- [x] Inventory balance is derived from movements; negative stock is rejected inside a transaction.
- [x] Manual attendance requires a reason, validates a current branch membership and writes audit history.
- [x] Posted expense records are submitted, not treated as paid or approved; reporting excludes unapproved spend.
- [x] High-priority equipment work makes the asset unavailable.
- [x] Trainer assignment validates the coach profile and member branch; revocation removes access from the shared Trainer Portal.
- [x] Local fixtures use synthetic records and local-only accounts.
- [ ] MFA, password reset, session inventory/revocation UI and per-user session expiry policy.
- [ ] Fine-grained staff subroles and permission administration workflow.
- [ ] Immutable/retention-controlled audit log storage and export permissions.
- [ ] MySQL, Redis, queue worker, private object storage, verified mail, rate-limit review and deployment secrets.
- [ ] Payment provider/webhook idempotency, reconciliation, refund approval and immutable invoice/receipt documents.
- [ ] Independent production security review, privacy impact review and penetration testing.

This checklist is scoped to the implemented Branch Admin slice and is not a production-readiness declaration.
