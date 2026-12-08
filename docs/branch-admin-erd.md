# Branch Admin data model (implemented slice)

The diagram covers the Branch Admin tables present in migration `2026_12_09_000002_create_branch_admin_erp_tables.php` and their links to the shared Member/Trainer schema. The original `Gym_Fitness_Management_Master_SOW.pdf` was not attached, so this is not a page-verified ERD for that source document.

```mermaid
erDiagram
  BRANCHES ||--o{ BRANCH_ADMIN_ACCESSES : grants
  USERS ||--o{ BRANCH_ADMIN_ACCESSES : assigned
  BRANCHES ||--o{ CRM_LEADS : owns
  USERS ||--o{ CRM_LEADS : creates
  CRM_LEADS ||--o{ CRM_LEAD_ACTIVITIES : history
  BRANCHES ||--o{ TRIAL_BOOKINGS : schedules
  CRM_LEADS o|--o{ TRIAL_BOOKINGS : converts_to_visit
  BRANCHES ||--o{ BRANCH_ADMIN_TASKS : scopes
  BRANCHES ||--o{ BRANCH_PRODUCTS : stocks
  BRANCH_PRODUCTS ||--o{ INVENTORY_MOVEMENTS : ledger
  BRANCHES ||--o{ BRANCH_EXPENSES : records
  BRANCHES ||--o{ BRANCH_EQUIPMENT : contains
  BRANCH_EQUIPMENT ||--o{ EQUIPMENT_MAINTENANCE_TICKETS : services
  BRANCHES ||--o{ BRANCH_ANNOUNCEMENTS : publishes
  BRANCHES ||--o{ BRANCH_SUPPORT_TICKETS : scopes
  BRANCHES ||--o{ BRANCH_AUDIT_LOGS : records
  USERS ||--o{ BRANCH_AUDIT_LOGS : acts
  BRANCHES ||--o{ MEMBERSHIPS : scopes
  MEMBERSHIPS ||--o{ MEMBERSHIP_FREEZE_REQUESTS : requests
```

Money values in the existing membership-plan table stay integer minor units (`price_paise`). Branch operating expense and product prices use decimal INR fields. Inventory is append-only through signed quantity movements; stock-on-hand is derived as the sum of movements. Audit logs are read-only in the admin API. Branch authorization is represented by `branch_admin_accesses` and validated for every admin request; branch IDs supplied by the browser are only accepted when assigned to that user.

## Shared entities reused

`branches`, `users`, `memberships`, `membership_plans`, `attendance_records`, `trainer_profiles`, and `trainer_client_assignments` are shared with the Member/Trainer implementation. Branch Admin does not create another DB connection or user identity table.
