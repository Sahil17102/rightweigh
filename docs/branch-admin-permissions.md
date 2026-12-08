# Branch Admin permission matrix (local development)

The backend checks an explicit permission key for each operation and verifies the selected `X-Branch-ID` against an active `branch_admin_accesses` record. Wildcard permissions are rejected. Local development fixtures include a manager, receptionist and finance user. Permission changes are currently trusted-provisioning tasks; this portal does not let a Branch Admin grant permissions.

| Capability | API permission key | Manager | Reception | Finance | Boundary |
|---|---|---:|---:|---:|---|
| Dashboard | `dashboard.read` | Allow | Allow | Allow | Assigned branches only |
| Leads and activity | `leads.read`, `leads.write` | Allow | Allow | Deny | Branch-scoped, duplicate check, activity trail |
| Trials | `trials.read`, `trials.write` | Allow | Allow | Deny | Lead and trial must belong to selected branch |
| Member directory | `members.read` | Allow | Allow | Allow | Basic identity fields only; no health profile |
| Membership plans | `plans.read`, `plans.write` | Allow | Read only | Read only | Global plans are read-only; branch plans are created in branch scope |
| Attendance | `attendance.read`, `attendance.override` | Allow | Allow | Deny | Manual override requires a reason and active membership |
| Trainer assignments | `trainer_assignments.read`, `trainer_assignments.write` | Allow | Read only | Deny | Branch-bound trainer/member; revocation removes Trainer Portal access |
| Tasks | `tasks.read`, `tasks.write` | Allow | Allow | Deny | Branch-scoped; create and complete only |
| Inventory | `inventory.read`, `inventory.write` | Allow | Deny | Deny | Product and movement must match branch; negative stock rejected |
| Finance | `finance.read`, `finance.expenses.write` | Allow | Deny | Allow | Expense write is submission only; approved totals remain separate |
| Equipment | `equipment.read`, `equipment.write` | Allow | Deny | Deny | High-priority service ticket takes asset out of service |
| Communications | `communications.read`, `communications.write` | Allow | Allow | Deny | Announcements carry branch scope and audience |
| Support | `support.read`, `support.write` | Allow | Allow | Deny | Tickets remain branch-scoped |
| Audit history | `audit.read` | Allow | Allow | Allow | Read-only API; branch mutations create log records |
| Other branches | Any key | Deny | Deny | Deny | Unassigned `X-Branch-ID` returns 403 |
| Super Admin controls | — | Deny | Deny | Deny | No global role grants or organization-wide reads in this panel |

Local accounts use synthetic data and the development password documented in the root README. Do not deploy these fixtures. MFA, account/session administration, the permission provisioning UI, and Super Admin approval remain outstanding.
