<?php

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

Route::prefix('v1/admin')->group(function () {
    Route::post('/auth/login', function (Request $request) {
        $data = $request->validate(['login' => ['required', 'string', 'max:190'], 'password' => ['required', 'string']]);
        $login = trim($data['login']);
        $user = filter_var($login, FILTER_VALIDATE_EMAIL)
            ? User::whereRaw('LOWER(email) = ?', [mb_strtolower($login)])->first()
            : User::where('phone', preg_replace('/[^+\d]/', '', $login))->first();
        if (! $user || $user->role !== 'branch_admin' || ! $user->is_active || ! Hash::check($data['password'], $user->password)
            || ! DB::table('branch_admin_accesses')->where('user_id', $user->id)->where('is_active', true)->exists()) {
            throw ValidationException::withMessages(['login' => 'These details do not match an active Branch Admin account.']);
        }
        return ['admin' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email], 'token' => $user->createToken('Rightweigh branch admin web', ['branch-admin'], now()->addDays(7))->plainTextToken];
    })->middleware('throttle:6,1');

    Route::middleware(['auth:sanctum', 'active.account', 'throttle:90,1'])->group(function () {
        $scope = function (Request $request, string $permission = 'dashboard.read'): array {
            $user = $request->user();
            abort_unless($user && $user->role === 'branch_admin', 403, 'Branch Admin access is required.');
            $accesses = DB::table('branch_admin_accesses')->join('branches', 'branches.id', '=', 'branch_admin_accesses.branch_id')
                ->where('branch_admin_accesses.user_id', $user->id)->where('branch_admin_accesses.is_active', true)
                ->where('branches.is_active', true)->get(['branch_admin_accesses.branch_id', 'branch_admin_accesses.subrole', 'branch_admin_accesses.permissions', 'branches.name']);
            abort_if($accesses->isEmpty(), 403, 'No active branch access is assigned to this account.');
            $selected = (int) ($request->header('X-Branch-ID') ?: $request->query('branch_id') ?: $accesses->first()->branch_id);
            $access = $accesses->firstWhere('branch_id', $selected);
            abort_unless($access, 403, 'This branch is not assigned to your account.');
            $permissions = json_decode($access->permissions, true) ?: [];
            abort_unless(in_array($permission, $permissions, true), 403, 'Your branch role does not allow this action.');

            return [$user, $selected, $accesses, $access];
        };
        $audit = function (int $branchId, ?int $actorId, string $action, string $entity, ?int $entityId, Request $request, array $metadata = []): void {
            DB::table('branch_audit_logs')->insert(['branch_id' => $branchId, 'actor_id' => $actorId, 'action' => $action, 'entity_type' => $entity, 'entity_id' => $entityId, 'metadata' => json_encode($metadata), 'ip_address' => $request->ip(), 'created_at' => now(), 'updated_at' => now()]);
        };

        Route::get('/me', function (Request $request) use ($scope) {
            [$user, $branch, $branches, $access] = $scope($request);

            return ['admin' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'subrole' => $access->subrole], 'active_branch_id' => $branch, 'branches' => $branches->map(fn ($row) => ['id' => $row->branch_id, 'name' => $row->name, 'subrole' => $row->subrole, 'permissions' => json_decode($row->permissions, true) ?: []])];
        });
        Route::post('/auth/logout', function (Request $request) {
            $request->user()->currentAccessToken()?->delete();

            return response()->noContent();
        });

        Route::get('/dashboard', function (Request $request) use ($scope) {
            [, $branch, , $access] = $scope($request);
            $permissions = json_decode($access->permissions, true) ?: [];
            $can = fn (string $permission): bool => in_array($permission, $permissions, true);
            $today = today();

            return [
                'stats' => [
                    'members' => User::where('branch_id', $branch)->where('role', 'member')->count(),
                    'trainers' => User::where('branch_id', $branch)->where('role', 'trainer')->where('is_active', true)->count(),
                    'active_members' => DB::table('memberships')->where('branch_id', $branch)->where('status', 'active')->whereDate('expires_on', '>=', $today)->count(),
                    'new_leads' => $can('leads.read') ? DB::table('crm_leads')->where('branch_id', $branch)->whereIn('stage', ['new', 'contacted'])->count() : null,
                    'trials_today' => $can('trials.read') ? DB::table('trial_bookings')->where('branch_id', $branch)->whereDate('starts_at', $today)->where('status', 'booked')->count() : null,
                    'visits_today' => $can('attendance.read') ? DB::table('attendance_records')->where('branch_id', $branch)->whereDate('checked_in_at', $today)->count() : null,
                    'open_tasks' => $can('tasks.read') ? DB::table('branch_admin_tasks')->where('branch_id', $branch)->where('status', 'open')->count() : null,
                    'pending_freezes' => null,
                    'low_stock' => $can('inventory.read') ? DB::table('branch_products as p')->where('p.branch_id', $branch)->where('p.is_active', true)->whereRaw('(select coalesce(sum(quantity_delta),0) from inventory_movements m where m.product_id=p.id) <= p.reorder_level')->count() : null,
                ],
                'recent_leads' => $can('leads.read') ? DB::table('crm_leads')->where('branch_id', $branch)->orderByDesc('created_at')->limit(5)->get(['id', 'name', 'phone', 'stage', 'source', 'created_at']) : [],
                'trainers_list' => DB::table('users as u')->join('trainer_profiles as p', 'p.user_id', '=', 'u.id')->where('u.branch_id', $branch)->where('u.role', 'trainer')->where('u.is_active', true)->orderBy('u.name')->limit(12)->get(['u.id', 'u.name', 'u.email', 'p.job_title', 'p.specialization']),
                'upcoming_trials' => $can('trials.read') ? DB::table('trial_bookings')->where('branch_id', $branch)->where('status', 'booked')->where('starts_at', '>=', now())->orderBy('starts_at')->limit(5)->get(['id', 'guest_name', 'starts_at', 'status']) : [],
                'low_stock_items' => $can('inventory.read') ? DB::table('branch_products as p')->where('p.branch_id', $branch)->where('p.is_active', true)->select('p.id', 'p.sku', 'p.name', 'p.reorder_level')->selectSub(fn ($q) => $q->from('inventory_movements')->selectRaw('coalesce(sum(quantity_delta),0)')->whereColumn('product_id', 'p.id'), 'quantity_on_hand')->orderBy('quantity_on_hand')->limit(5)->get() : [],
            ];
        });

        Route::get('/leads', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'leads.read');
            $query = DB::table('crm_leads')->where('branch_id', $branch);
            if ($request->filled('q')) {
                $query->where(fn ($q) => $q->where('name', 'like', '%'.$request->string('q').'%')->orWhere('email', 'like', '%'.$request->string('q').'%')->orWhere('phone', 'like', '%'.$request->string('q').'%'));
            }
            if ($request->filled('stage')) {
                $query->where('stage', $request->string('stage'));
            }

            return $query->orderByDesc('updated_at')->paginate(min(max((int) $request->query('per_page', 20), 1), 100));
        });
        Route::post('/leads', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'leads.write');
            $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:120'], 'email' => ['nullable', 'email', 'max:190'], 'phone' => ['nullable', 'string', 'max:24'], 'source' => ['required', 'in:walk_in,website,referral,phone,social,other'], 'notes' => ['nullable', 'string', 'max:4000'], 'follow_up_at' => ['nullable', 'date', 'after_or_equal:now']]);
            if (! $data['email'] && ! $data['phone']) {
                throw ValidationException::withMessages(['phone' => 'Add an email address or phone number.']);
            }
            $duplicate = DB::table('crm_leads')->where('branch_id', $branch)->where(function ($q) use ($data) {
                if (! empty($data['email'])) {
                    $q->orWhereRaw('LOWER(email) = ?', [mb_strtolower($data['email'])]);
                } if (! empty($data['phone'])) {
                    $q->orWhere('phone', preg_replace('/[^+\d]/', '', $data['phone']));
                }
            })->whereNotIn('stage', ['converted', 'lost'])->first();
            if ($duplicate) {
                return response()->json(['message' => 'A matching open lead already exists.', 'duplicate_id' => $duplicate->id], 409);
            }
            $id = DB::table('crm_leads')->insertGetId(['branch_id' => $branch, 'created_by' => $user->id, 'name' => trim($data['name']), 'email' => isset($data['email']) ? mb_strtolower($data['email']) : null, 'phone' => isset($data['phone']) ? preg_replace('/[^+\d]/', '', $data['phone']) : null, 'source' => $data['source'], 'stage' => 'new', 'notes' => $data['notes'] ?? null, 'follow_up_at' => $data['follow_up_at'] ?? null, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('crm_lead_activities')->insert(['branch_id' => $branch, 'lead_id' => $id, 'actor_id' => $user->id, 'activity_type' => 'created', 'body' => 'Lead added to branch pipeline.', 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'lead.created', 'crm_lead', $id, $request);

            return response()->json(DB::table('crm_leads')->find($id), 201);
        });
        Route::patch('/leads/{id}', function (Request $request, int $id) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'leads.write');
            $lead = DB::table('crm_leads')->where('id', $id)->where('branch_id', $branch)->first();
            abort_unless($lead, 404);
            $data = $request->validate(['name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'], 'email' => ['sometimes', 'nullable', 'email', 'max:190'], 'phone' => ['sometimes', 'nullable', 'string', 'max:24'], 'source' => ['sometimes', 'in:walk_in,website,referral,phone,social,other'], 'stage' => ['sometimes', 'in:new,contacted,trial_booked,qualified,converted,lost'], 'notes' => ['sometimes', 'nullable', 'string', 'max:4000'], 'follow_up_at' => ['sometimes', 'nullable', 'date'], 'activity_note' => ['nullable', 'string', 'max:2000']]);
            $activity = $data['activity_note'] ?? null;
            unset($data['activity_note']);
            if (isset($data['stage']) && $data['stage'] !== $lead->stage) {
                DB::table('crm_lead_activities')->insert(['branch_id' => $branch, 'lead_id' => $id, 'actor_id' => $user->id, 'activity_type' => 'stage_changed', 'body' => "{$lead->stage} → {$data['stage']}", 'metadata' => json_encode(['from' => $lead->stage, 'to' => $data['stage']]), 'created_at' => now(), 'updated_at' => now()]);
            }
            if ($activity) {
                DB::table('crm_lead_activities')->insert(['branch_id' => $branch, 'lead_id' => $id, 'actor_id' => $user->id, 'activity_type' => 'note', 'body' => $activity, 'created_at' => now(), 'updated_at' => now()]);
            }
            if (isset($data['email'])) {
                $data['email'] = $data['email'] ? mb_strtolower($data['email']) : null;
            }
            if (isset($data['phone'])) {
                $data['phone'] = $data['phone'] ? preg_replace('/[^+\d]/', '', $data['phone']) : null;
            }
            if (($data['stage'] ?? null) === 'lost') {
                $data['lost_at'] = now();
            }
            if (($data['stage'] ?? null) === 'converted') {
                $data['converted_at'] = now();
            }
            if ($data) {
                DB::table('crm_leads')->where('id', $id)->where('branch_id', $branch)->update([...$data, 'updated_at' => now()]);
            }
            $audit($branch, $user->id, 'lead.updated', 'crm_lead', $id, $request, ['changed_fields' => array_keys($data)]);

            return DB::table('crm_leads')->find($id);
        });
        Route::get('/leads/{id}/activities', function (Request $request, int $id) use ($scope) {
            [, $branch] = $scope($request, 'leads.read');
            abort_unless(DB::table('crm_leads')->where('id', $id)->where('branch_id', $branch)->exists(), 404);

            return DB::table('crm_lead_activities')->where('branch_id', $branch)->where('lead_id', $id)->orderByDesc('created_at')->get();
        });

        Route::get('/trials', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'trials.read');

            return DB::table('trial_bookings')->leftJoin('crm_leads', 'trial_bookings.lead_id', '=', 'crm_leads.id')->where('trial_bookings.branch_id', $branch)->orderBy('starts_at')->paginate(30, ['trial_bookings.*', 'crm_leads.stage as lead_stage']);
        });
        Route::post('/trials', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'trials.write');
            $d = $request->validate(['lead_id' => ['nullable', 'integer'], 'guest_name' => ['required', 'string', 'max:120'], 'guest_email' => ['nullable', 'email', 'max:190'], 'guest_phone' => ['nullable', 'string', 'max:24'], 'starts_at' => ['required', 'date', 'after:now'], 'notes' => ['nullable', 'string', 'max:2000']]);
            if (isset($d['lead_id'])) {
                abort_unless(DB::table('crm_leads')->where('id', $d['lead_id'])->where('branch_id', $branch)->exists(), 404);
            } $id = DB::table('trial_bookings')->insertGetId([...$d, 'branch_id' => $branch, 'created_by' => $user->id, 'status' => 'booked', 'created_at' => now(), 'updated_at' => now()]);
            if (! empty($d['lead_id'])) {
                DB::table('crm_leads')->where('id', $d['lead_id'])->where('branch_id', $branch)->update(['stage' => 'trial_booked', 'updated_at' => now()]);
            } $audit($branch, $user->id, 'trial.created', 'trial_booking', $id, $request);

            return response()->json(DB::table('trial_bookings')->find($id), 201);
        });
        Route::patch('/trials/{id}', function (Request $request, int $id) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'trials.write');
            $trial = DB::table('trial_bookings')->where('id', $id)->where('branch_id', $branch)->first();
            abort_unless($trial, 404);
            $d = $request->validate(['status' => ['required', 'in:booked,attended,no_show,cancelled'], 'notes' => ['nullable', 'string', 'max:2000']]);
            DB::table('trial_bookings')->where('id', $id)->where('branch_id', $branch)->update([...$d, 'updated_at' => now()]);
            $audit($branch, $user->id, 'trial.updated', 'trial_booking', $id, $request, $d);

            return DB::table('trial_bookings')->find($id);
        });

        Route::get('/members', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'members.read');
            $query = User::where(fn ($q) => $q->where('branch_id', $branch)->orWhereNull('branch_id'))->where('role', 'member')->select('id', 'member_code', 'name', 'email', 'phone', 'blood_group', 'profile_photo_path', 'branch_id', 'email_verified_at', 'created_at');
            if ($request->filled('q')) {
                $query->where(fn ($q) => $q->where('name', 'like', '%'.$request->string('q').'%')->orWhere('email', 'like', '%'.$request->string('q').'%')->orWhere('phone', 'like', '%'.$request->string('q').'%')->orWhere('member_code', 'like', '%'.$request->string('q').'%'));
            }

            return $query->orderBy('name')->paginate(30);
        });
        Route::get('/plans', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'plans.read');

            return DB::table('membership_plans')->where(fn ($q) => $q->whereNull('branch_id')->orWhere('branch_id', $branch))->orderBy('validity_days')->get();
        });
        Route::post('/plans', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'plans.write');
            $d = $request->validate(['name' => ['required', 'string', 'max:120'], 'description' => ['nullable', 'string', 'max:2000'], 'validity_days' => ['required', 'integer', 'min:1', 'max:3650'], 'visit_limit' => ['nullable', 'integer', 'min:1'], 'personal_training_credits' => ['nullable', 'integer', 'min:0', 'max:500'], 'price_paise' => ['required', 'integer', 'min:0'], 'is_available' => ['required', 'boolean']]);
            $id = DB::table('membership_plans')->insertGetId([...$d, 'branch_id' => $branch, 'currency' => 'INR', 'terms_snapshot' => json_encode(['version' => 1, 'created_by' => $user->id]), 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'membership_plan.created', 'membership_plan', $id, $request);

            return response()->json(DB::table('membership_plans')->find($id), 201);
        });
        Route::patch('/plans/{id}', function (Request $request, int $id) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'plans.write');
            $plan = DB::table('membership_plans')->where('id', $id)->where('branch_id', $branch)->first();
            abort_unless($plan, 404);
            $d = $request->validate(['name' => ['required', 'string', 'max:120'], 'description' => ['nullable', 'string', 'max:2000'], 'validity_days' => ['required', 'integer', 'min:1', 'max:3650'], 'visit_limit' => ['nullable', 'integer', 'min:1'], 'personal_training_credits' => ['nullable', 'integer', 'min:0', 'max:500'], 'price_paise' => ['required', 'integer', 'min:0'], 'is_available' => ['required', 'boolean']]);
            DB::table('membership_plans')->where('id', $id)->update([...$d, 'updated_at' => now()]);
            $audit($branch, $user->id, 'membership_plan.updated', 'membership_plan', $id, $request);
            return DB::table('membership_plans')->find($id);
        });
        Route::delete('/plans/{id}', function (Request $request, int $id) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'plans.write');
            $plan = DB::table('membership_plans')->where('id', $id)->where('branch_id', $branch)->first();
            abort_unless($plan, 404);
            abort_if(DB::table('memberships')->where('membership_plan_id', $id)->exists(), 422, 'This plan has membership records. Mark it unavailable instead.');
            DB::table('membership_plans')->where('id', $id)->delete();
            $audit($branch, $user->id, 'membership_plan.deleted', 'membership_plan', $id, $request);
            return response()->noContent();
        });
        Route::post('/memberships', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'plans.write');
            $d = $request->validate(['member_id' => ['required', 'integer'], 'membership_plan_id' => ['required', 'integer'], 'starts_on' => ['required', 'date']]);
            $member = User::whereKey($d['member_id'])->where(fn ($q) => $q->where('branch_id', $branch)->orWhereNull('branch_id'))->where('role', 'member')->firstOrFail();
            if ($member->branch_id === null) {
                $member->branch_id = $branch;
                $member->save();
            }
            $plan = DB::table('membership_plans')->where('id', $d['membership_plan_id'])->where(fn ($q) => $q->whereNull('branch_id')->orWhere('branch_id', $branch))->where('is_available', true)->first();
            abort_unless($plan, 404, 'Choose an available membership plan from this branch.');
            $starts = now()->parse($d['starts_on'])->startOfDay();
            $expires = $starts->copy()->addDays(max(1, (int) $plan->validity_days) - 1)->toDateString();
            $id = DB::table('memberships')->insertGetId(['member_id' => $member->id, 'branch_id' => $branch, 'membership_plan_id' => $plan->id, 'status' => 'active', 'starts_on' => $starts->toDateString(), 'expires_on' => $expires, 'price_paise' => $plan->price_paise, 'currency' => $plan->currency, 'terms_snapshot' => json_encode(['version' => 1, 'assigned_by' => $user->id, 'assigned_at' => now()->toIso8601String()]), 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'membership.assigned', 'membership', $id, $request, ['member_id' => $member->id, 'membership_plan_id' => $plan->id]);
            return response()->json(DB::table('memberships')->find($id), 201);
        });

        Route::get('/attendance', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'attendance.read');
            $query = DB::table('attendance_records')->join('users', 'users.id', '=', 'attendance_records.member_id')->where('attendance_records.branch_id', $branch)->select('attendance_records.*', 'users.name as member_name', 'users.member_code');
            if ($request->filled('date')) {
                $query->whereDate('checked_in_at', $request->date('date'));
            } else {
                $query->whereDate('checked_in_at', today());
            }

            return $query->orderByDesc('checked_in_at')->paginate(50);
        });
        Route::post('/attendance/check-in', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'attendance.override');
            $d = $request->validate(['member_id' => ['required', 'integer'], 'reason' => ['required', 'string', 'min:5', 'max:500']]);
            $member = User::whereKey($d['member_id'])->where('branch_id', $branch)->where('role', 'member')->firstOrFail();
            $active = DB::table('memberships')->where('member_id', $member->id)->where('branch_id', $branch)->where('status', 'active')->whereDate('starts_on', '<=', today())->whereDate('expires_on', '>=', today())->exists();
            abort_unless($active, 422, 'Member has no active membership for today.');
            $id = DB::table('attendance_records')->insertGetId(['member_id' => $member->id, 'branch_id' => $branch, 'result' => 'checked_in', 'checked_in_at' => now(), 'source' => 'admin_override', 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'attendance.manual_check_in', 'attendance_record', $id, $request, ['reason' => $d['reason']]);

            return response()->json(DB::table('attendance_records')->find($id), 201);
        });

        Route::get('/trainers', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'trainer_assignments.read');

            return DB::table('trainer_profiles as p')->join('users as u', 'u.id', '=', 'p.user_id')->where('p.branch_id', $branch)->where('u.role', 'trainer')->where('u.branch_id', $branch)->orderBy('u.name')->get(['u.id', 'u.name', 'u.email', 'p.job_title', 'p.specialization', 'p.availability_status']);
        });
        Route::post('/trainers', function (Request $request) use ($scope, $audit) {
            [$actor, $branch] = $scope($request, 'trainer_assignments.write');
            $data = $request->validate([
                'name' => ['required', 'string', 'min:2', 'max:120'],
                'email' => ['required', 'email:rfc', 'max:190', Rule::unique('users', 'email')],
                'phone' => ['nullable', 'string', 'max:24', Rule::unique('users', 'phone')],
                'password' => ['required', 'string', 'min:12', 'max:250'],
                'job_title' => ['required', 'string', 'max:100'],
                'specialization' => ['nullable', 'string', 'max:180'],
            ]);
            $trainer = DB::transaction(function () use ($data, $branch, $actor, $request, $audit): User {
                $user = User::create(['name' => trim($data['name']), 'email' => mb_strtolower(trim($data['email'])), 'phone' => ! empty($data['phone']) ? preg_replace('/[^+\d]/', '', $data['phone']) : null, 'password' => $data['password'], 'role' => 'trainer', 'branch_id' => $branch, 'member_code' => null, 'is_active' => true]);
                DB::table('trainer_profiles')->insert(['user_id' => $user->id, 'branch_id' => $branch, 'job_title' => $data['job_title'], 'specialization' => $data['specialization'] ?? null, 'availability_status' => 'available', 'created_at' => now(), 'updated_at' => now()]);
                $audit($branch, $actor->id, 'trainer.created', 'user', $user->id, $request, ['job_title' => $data['job_title']]);
                return $user;
            });
            return response()->json(['id' => $trainer->id, 'name' => $trainer->name, 'email' => $trainer->email, 'branch_id' => $branch, 'role' => 'trainer'], 201);
        });
        Route::get('/trainer-assignments', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'trainer_assignments.read');

            return DB::table('trainer_client_assignments as a')->join('users as t', 't.id', '=', 'a.trainer_id')->join('users as m', 'm.id', '=', 'a.member_id')->where('a.branch_id', $branch)->orderByRaw("case a.status when 'active' then 0 else 1 end")->orderByDesc('a.started_at')->get(['a.id', 'a.trainer_id', 'a.member_id', 'a.status', 'a.started_at', 'a.ended_at', 't.name as trainer_name', 't.email as trainer_email', 'm.name as member_name', 'm.member_code']);
        });
        Route::post('/trainer-assignments', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'trainer_assignments.write');
            $d = $request->validate(['trainer_id' => ['required', 'integer'], 'member_id' => ['required', 'integer', 'different:trainer_id']]);
            $trainer = DB::table('trainer_profiles as p')->join('users as u', 'u.id', '=', 'p.user_id')->where('p.user_id', $d['trainer_id'])->where('p.branch_id', $branch)->where('u.branch_id', $branch)->where('u.role', 'trainer')->exists();
            abort_unless($trainer, 404, 'Choose a trainer from this branch.');
            $member = User::whereKey($d['member_id'])->where('branch_id', $branch)->where('role', 'member')->exists();
            abort_unless($member, 404, 'Choose a member from this branch.');
            $already = DB::table('trainer_client_assignments')->where('trainer_id', $d['trainer_id'])->where('member_id', $d['member_id'])->where('branch_id', $branch)->where('status', 'active')->exists();
            if ($already) {
                return response()->json(['message' => 'This trainer is already assigned to the member.'], 409);
            } $id = DB::table('trainer_client_assignments')->insertGetId(['trainer_id' => $d['trainer_id'], 'member_id' => $d['member_id'], 'branch_id' => $branch, 'status' => 'active', 'started_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'trainer.assignment_created', 'trainer_client_assignment', $id, $request, $d);

            return response()->json(DB::table('trainer_client_assignments')->find($id), 201);
        });
        Route::patch('/trainer-assignments/{id}', function (Request $request, int $id) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'trainer_assignments.write');
            $assignment = DB::table('trainer_client_assignments')->where('id', $id)->where('branch_id', $branch)->where('status', 'active')->first();
            abort_unless($assignment, 404);
            $request->validate(['status' => ['required', 'in:revoked']]);
            DB::table('trainer_client_assignments')->where('id', $id)->where('branch_id', $branch)->update(['status' => 'revoked', 'ended_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'trainer.assignment_revoked', 'trainer_client_assignment', $id, $request);

            return DB::table('trainer_client_assignments')->find($id);
        });

        Route::get('/tasks', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'tasks.read');

            return DB::table('branch_admin_tasks')->where('branch_id', $branch)->orderByRaw("case status when 'open' then 0 else 1 end")->orderBy('due_on')->paginate(50);
        });
        Route::post('/tasks', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'tasks.write');
            $d = $request->validate(['title' => ['required', 'string', 'max:180'], 'description' => ['nullable', 'string', 'max:2000'], 'priority' => ['required', 'in:low,normal,high'], 'due_on' => ['nullable', 'date'], 'lead_id' => ['nullable', 'integer']]);
            if (isset($d['lead_id'])) {
                abort_unless(DB::table('crm_leads')->where('id', $d['lead_id'])->where('branch_id', $branch)->exists(), 404);
            } $id = DB::table('branch_admin_tasks')->insertGetId([...$d, 'branch_id' => $branch, 'created_by' => $user->id, 'assignee_id' => $user->id, 'status' => 'open', 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'task.created', 'branch_admin_task', $id, $request);

            return response()->json(DB::table('branch_admin_tasks')->find($id), 201);
        });
        Route::patch('/tasks/{id}', function (Request $request, int $id) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'tasks.write');
            $task = DB::table('branch_admin_tasks')->where('id', $id)->where('branch_id', $branch)->first();
            abort_unless($task, 404);
            $d = $request->validate(['status' => ['required', 'in:open,completed']]);
            DB::table('branch_admin_tasks')->where('id', $id)->where('branch_id', $branch)->update(['status' => $d['status'], 'completed_at' => $d['status'] === 'completed' ? now() : null, 'updated_at' => now()]);
            $audit($branch, $user->id, 'task.status_changed', 'branch_admin_task', $id, $request, $d);

            return DB::table('branch_admin_tasks')->find($id);
        });

        Route::get('/products', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'inventory.read');

            return DB::table('branch_products as p')->where('branch_id', $branch)->select('p.*')->selectSub(fn ($q) => $q->from('inventory_movements')->selectRaw('coalesce(sum(quantity_delta),0)')->whereColumn('product_id', 'p.id'), 'quantity_on_hand')->orderBy('name')->paginate(50);
        });
        Route::post('/products', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'inventory.write');
            $d = $request->validate(['sku' => ['required', 'string', 'max:48'], 'name' => ['required', 'string', 'max:140'], 'category' => ['nullable', 'string', 'max:80'], 'unit_price' => ['required', 'numeric', 'min:0'], 'reorder_level' => ['required', 'integer', 'min:0']]);
            $id = DB::table('branch_products')->insertGetId([...$d, 'branch_id' => $branch, 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'product.created', 'branch_product', $id, $request);

            return response()->json(DB::table('branch_products')->find($id), 201);
        });
        Route::post('/stock-movements', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'inventory.write');
            $d = $request->validate(['product_id' => ['required', 'integer'], 'quantity_delta' => ['required', 'integer', 'not_in:0'], 'movement_type' => ['required', 'in:receipt,adjustment,return,damage'], 'reference' => ['nullable', 'string', 'max:100'], 'notes' => ['nullable', 'string', 'max:1000']]);

            return DB::transaction(function () use ($d, $user, $branch, $audit, $request) {
                $product = DB::table('branch_products')->where('id', $d['product_id'])->where('branch_id', $branch)->lockForUpdate()->first();
                abort_unless($product, 404);
                $current = (int) DB::table('inventory_movements')->where('product_id', $product->id)->sum('quantity_delta');
                abort_if($current + $d['quantity_delta'] < 0, 422, 'This movement would make stock negative.');
                $id = DB::table('inventory_movements')->insertGetId([...$d, 'branch_id' => $branch, 'actor_id' => $user->id, 'created_at' => now(), 'updated_at' => now()]);
                $audit($branch, $user->id, 'stock.movement_recorded', 'inventory_movement', $id, $request, ['quantity_delta' => $d['quantity_delta']]);

                return response()->json(DB::table('inventory_movements')->find($id), 201);
            });
        });

        Route::get('/expenses', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'finance.read');

            return DB::table('branch_expenses')->where('branch_id', $branch)->orderByDesc('spent_on')->paginate(50);
        });
        Route::post('/expenses', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'finance.expenses.write');
            $d = $request->validate(['category' => ['required', 'string', 'max:80'], 'description' => ['required', 'string', 'max:180'], 'amount' => ['required', 'numeric', 'gt:0', 'max:99999999'], 'spent_on' => ['required', 'date', 'before_or_equal:today'], 'reference' => ['nullable', 'string', 'max:100']]);
            $id = DB::table('branch_expenses')->insertGetId([...$d, 'branch_id' => $branch, 'created_by' => $user->id, 'status' => 'submitted', 'currency' => 'INR', 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'expense.submitted', 'branch_expense', $id, $request);

            return response()->json(DB::table('branch_expenses')->find($id), 201);
        });

        Route::get('/equipment', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'equipment.read');

            return DB::table('branch_equipment')->where('branch_id', $branch)->orderBy('name')->paginate(50);
        });
        Route::post('/equipment', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'equipment.write');
            $d = $request->validate(['asset_tag' => ['required', 'string', 'max:48'], 'name' => ['required', 'string', 'max:140'], 'location' => ['nullable', 'string', 'max:100'], 'purchased_on' => ['nullable', 'date'], 'warranty_until' => ['nullable', 'date']]);
            $id = DB::table('branch_equipment')->insertGetId([...$d, 'branch_id' => $branch, 'status' => 'available', 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'equipment.created', 'branch_equipment', $id, $request);

            return response()->json(DB::table('branch_equipment')->find($id), 201);
        });
        Route::get('/maintenance', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'equipment.read');

            return DB::table('equipment_maintenance_tickets as t')->join('branch_equipment as e', 'e.id', '=', 't.equipment_id')->where('t.branch_id', $branch)->select('t.*', 'e.asset_tag', 'e.name as equipment_name')->orderByDesc('t.created_at')->paginate(50);
        });
        Route::post('/maintenance', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'equipment.write');
            $d = $request->validate(['equipment_id' => ['required', 'integer'], 'title' => ['required', 'string', 'max:160'], 'description' => ['nullable', 'string', 'max:2000'], 'priority' => ['required', 'in:low,normal,high'], 'scheduled_for' => ['nullable', 'date']]);
            $equipment = DB::table('branch_equipment')->where('id', $d['equipment_id'])->where('branch_id', $branch)->first();
            abort_unless($equipment, 404);
            $id = DB::table('equipment_maintenance_tickets')->insertGetId([...$d, 'branch_id' => $branch, 'created_by' => $user->id, 'status' => 'open', 'created_at' => now(), 'updated_at' => now()]);
            if ($d['priority'] === 'high') {
                DB::table('branch_equipment')->where('id', $equipment->id)->update(['status' => 'out_of_service', 'updated_at' => now()]);
            } $audit($branch, $user->id, 'maintenance.created', 'maintenance_ticket', $id, $request);

            return response()->json(DB::table('equipment_maintenance_tickets')->find($id), 201);
        });

        Route::get('/announcements', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'communications.read');

            return DB::table('branch_announcements')->where('branch_id', $branch)->orderByDesc('created_at')->paginate(30);
        });
        Route::post('/announcements', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'communications.write');
            $d = $request->validate(['title' => ['required', 'string', 'max:160'], 'body' => ['required', 'string', 'max:5000'], 'audience' => ['required', 'in:members,trainers,staff,all']]);
            $id = DB::table('branch_announcements')->insertGetId([...$d, 'branch_id' => $branch, 'created_by' => $user->id, 'published_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'announcement.published', 'branch_announcement', $id, $request);

            return response()->json(DB::table('branch_announcements')->find($id), 201);
        });
        Route::get('/support', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'support.read');

            return DB::table('branch_support_tickets')->where('branch_id', $branch)->orderByRaw("case status when 'open' then 0 else 1 end")->orderByDesc('created_at')->paginate(50);
        });
        Route::post('/support', function (Request $request) use ($scope, $audit) {
            [$user, $branch] = $scope($request, 'support.write');
            $d = $request->validate(['subject' => ['required', 'string', 'max:180'], 'description' => ['nullable', 'string', 'max:4000'], 'priority' => ['required', 'in:low,normal,high']]);
            $id = DB::table('branch_support_tickets')->insertGetId([...$d, 'branch_id' => $branch, 'requester_id' => $user->id, 'status' => 'open', 'created_at' => now(), 'updated_at' => now()]);
            $audit($branch, $user->id, 'support_ticket.created', 'branch_support_ticket', $id, $request);

            return response()->json(DB::table('branch_support_tickets')->find($id), 201);
        });
        Route::get('/audit-logs', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'audit.read');

            return DB::table('branch_audit_logs')->leftJoin('users', 'users.id', '=', 'branch_audit_logs.actor_id')->where('branch_audit_logs.branch_id', $branch)->orderByDesc('branch_audit_logs.created_at')->paginate(50, ['branch_audit_logs.*', 'users.name as actor_name']);
        });
        Route::get('/reports/attendance', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'reports.read');
            $from = $request->date('from') ?? today()->subDays(29);
            $to = $request->date('to') ?? today();

            return DB::table('attendance_records')->where('branch_id', $branch)->whereBetween('checked_in_at', [$from->startOfDay(), $to->endOfDay()])->selectRaw('date(checked_in_at) as date, count(*) as visits, count(distinct member_id) as unique_members')->groupByRaw('date(checked_in_at)')->orderBy('date')->get();
        });
        Route::get('/reports/finance', function (Request $request) use ($scope) {
            [, $branch] = $scope($request, 'finance.read');
            $from = $request->date('from') ?? today()->startOfMonth();
            $to = $request->date('to') ?? today();

            return ['expenses' => DB::table('branch_expenses')->where('branch_id', $branch)->where('status', 'approved')->whereBetween('spent_on', [$from->toDateString(), $to->toDateString()])->sum('amount'), 'expense_submissions' => DB::table('branch_expenses')->where('branch_id', $branch)->where('status', 'submitted')->whereBetween('spent_on', [$from->toDateString(), $to->toDateString()])->sum('amount'), 'note' => 'Revenue and collections are excluded until verified payment records are integrated.'];
        });
    });
});
