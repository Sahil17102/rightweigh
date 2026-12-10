<?php

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

Route::prefix('v1/super-admin')->group(function () {
    Route::post('/auth/login', function (Request $request) {
        $data = $request->validate([
            'login' => ['required', 'string', 'max:190'],
            'password' => ['required', 'string', 'max:250'],
        ]);
        $login = trim($data['login']);
        $user = filter_var($login, FILTER_VALIDATE_EMAIL)
            ? User::whereRaw('LOWER(email) = ?', [mb_strtolower($login)])->first()
            : User::where('phone', preg_replace('/[^+\d]/', '', $login))->first();

        if (! $user || $user->role !== 'super_admin' || ! $user->is_active || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['login' => 'These details do not match an active Super Admin account.']);
        }

        DB::transaction(function () use ($user, $request): void {
            DB::table('super_admin_audit_logs')->insert([
                'actor_id' => $user->id,
                'action' => 'super_admin.login',
                'subject_type' => 'user',
                'subject_id' => $user->id,
                'summary' => 'Super Admin signed in with email and password.',
                'metadata' => json_encode(['factor' => 'password']),
                'ip_address' => $request->ip(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        });
        return response()->json([
            'admin' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => $user->role],
            'token' => $user->createToken('Rightweigh super admin web', ['super-admin'], now()->addDays(1))->plainTextToken,
        ]);
    })->middleware('throttle:6,1');

    Route::middleware(['auth:sanctum', 'active.account', 'throttle:90,1'])->group(function () {
        $authorize = function (Request $request): User {
            $user = $request->user();
            abort_unless($user && $user->role === 'super_admin' && $user->is_active, 403, 'Super Admin access is required.');

            return $user;
        };
        $audit = function (User $actor, Request $request, string $action, string $type, ?int $id, string $summary, ?int $branchId = null, array $metadata = []): void {
            DB::table('super_admin_audit_logs')->insert([
                'actor_id' => $actor->id,
                'branch_id' => $branchId,
                'action' => $action,
                'subject_type' => $type,
                'subject_id' => $id,
                'summary' => $summary,
                'metadata' => $metadata ? json_encode($metadata) : null,
                'ip_address' => $request->ip(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        };

        Route::get('/me', function (Request $request) use ($authorize) {
            $user = $authorize($request);

            return ['admin' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'role' => 'Super Admin']];
        });

        Route::patch('/me/credentials', function (Request $request) use ($authorize, $audit) {
            $actor = $authorize($request);
            $data = $request->validate([
                'current_password' => ['required', 'string', 'max:250'],
                'email' => ['sometimes', 'required', 'email:rfc', 'max:190', Rule::unique('users', 'email')->ignore($actor->id)],
                'new_password' => ['sometimes', 'required', 'string', 'min:12', 'max:250', 'confirmed'],
            ]);
            abort_unless(Hash::check($data['current_password'], $actor->password), 422, 'The current password is incorrect.');
            $changes = [];
            if (isset($data['email']) && mb_strtolower($data['email']) !== mb_strtolower($actor->email)) {
                $changes['email'] = $data['email'];
            }
            if (isset($data['new_password'])) {
                $changes['password'] = Hash::make($data['new_password']);
            }
            abort_if($changes === [], 422, 'Enter a new email address or password to update.');
            $actor->forceFill($changes)->save();
            $audit($actor, $request, 'super_admin.credentials.updated', 'user', $actor->id, 'Super Admin login credentials were updated.', null, ['fields' => array_keys($changes)]);

            return ['admin' => ['id' => $actor->id, 'name' => $actor->name, 'email' => $actor->email, 'role' => 'Super Admin']];
        });

        Route::post('/auth/logout', function (Request $request) use ($authorize, $audit) {
            $user = $authorize($request);
            $audit($user, $request, 'super_admin.logout', 'user', $user->id, 'Super Admin signed out.');
            $request->user()->currentAccessToken()?->delete();

            return response()->noContent();
        });

        Route::get('/dashboard', function (Request $request) use ($authorize) {
            $authorize($request);
            $today = today();
            $activeMemberships = DB::table('memberships')->where('status', 'active')->whereDate('starts_on', '<=', $today)->whereDate('expires_on', '>=', $today);
            $activeVisits = DB::table('attendance_records')->whereNull('checked_out_at');
            $capacity = (int) DB::table('branches')->where('is_active', true)->sum('capacity');
            $occupied = (clone $activeVisits)->join('branches', 'branches.id', '=', 'attendance_records.branch_id')->where('branches.is_active', true)->count();
            $openTickets = DB::table('branch_support_tickets')->whereNotIn('status', ['resolved', 'closed'])->count();
            $lowStock = DB::table('branch_products as p')->join('branches as b', 'b.id', '=', 'p.branch_id')->where('b.is_active', true)->where('p.is_active', true)
                ->whereRaw('(select coalesce(sum(quantity_delta), 0) from inventory_movements m where m.product_id = p.id) <= p.reorder_level')->count();

            return [
                'as_of' => now()->toIso8601String(),
                'stats' => [
                    'branches' => DB::table('branches')->count(),
                    'active_branches' => DB::table('branches')->where('is_active', true)->count(),
                    'members' => User::where('role', 'member')->count(),
                    'active_members' => (clone $activeMemberships)->distinct('member_id')->count('member_id'),
                    'new_members_this_month' => User::where('role', 'member')->whereBetween('created_at', [now()->startOfMonth(), now()->endOfMonth()])->count(),
                    'expired_memberships' => DB::table('memberships')->where('status', 'active')->whereDate('expires_on', '<', $today)->count(),
                    'frozen_memberships' => DB::table('memberships')->where('status', 'frozen')->count(),
                    'upcoming_renewals' => DB::table('memberships')->where('status', 'active')->whereBetween('expires_on', [$today, $today->copy()->addDays(30)])->count(),
                    'trainers' => User::where('role', 'trainer')->count(),
                    'branch_admins' => User::where('role', 'branch_admin')->where('is_active', true)->count(),
                    'check_ins_today' => DB::table('attendance_records')->whereDate('checked_in_at', $today)->count(),
                    'current_occupancy' => ['current' => $occupied, 'capacity' => $capacity, 'percentage' => $capacity > 0 ? round(($occupied / $capacity) * 100, 1) : null],
                    'leads' => DB::table('crm_leads')->count(),
                    'open_support_tickets' => $openTickets,
                    'low_stock_items' => $lowStock,
                    'revenue_paise' => null,
                    'collections_paise' => null,
                    'outstanding_dues_paise' => null,
                    'finance_available' => false,
                ],
                'branches' => DB::table('branches')->select('id', 'name', 'code', 'timezone', 'capacity', 'is_active')
                    ->selectSub(fn ($query) => $query->from('users')->selectRaw('count(*)')->whereColumn('branch_id', 'branches.id')->where('role', 'member'), 'members_count')
                    ->selectSub(fn ($query) => $query->from('memberships')->selectRaw('count(distinct member_id)')->whereColumn('branch_id', 'branches.id')->where('status', 'active')->whereDate('starts_on', '<=', $today)->whereDate('expires_on', '>=', $today), 'active_members_count')
                    ->orderBy('name')->limit(8)->get(),
                'finance_note' => 'Revenue, collections and dues are not calculated until verified payment and invoice records are integrated.',
                'formula_notes' => [
                    'Active members count distinct members with an active membership inside its start and expiry dates.',
                    'Current occupancy counts check-ins without a recorded checkout across active branches; percentage is null until branch capacities are configured.',
                    'New members counts member accounts created in the current calendar month.',
                ],
            ];
        });

        Route::get('/organization', function (Request $request) use ($authorize) {
            $authorize($request);
            $profile = DB::table('organization_profiles')->where('profile_key', 'default')->first();

            return $profile ?: ['name' => 'Rightweigh', 'currency' => 'INR', 'timezone' => 'Asia/Kolkata', 'language' => 'en-IN', 'financial_year_start' => '04-01', 'invoice_prefix' => 'RW'];
        });

        Route::patch('/organization', function (Request $request) use ($authorize, $audit) {
            $actor = $authorize($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'max:120'],
                'legal_name' => ['nullable', 'string', 'max:160'],
                'contact_email' => ['nullable', 'email', 'max:190'],
                'contact_phone' => ['nullable', 'string', 'max:24'],
                'website' => ['nullable', 'url', 'max:190'],
                'address' => ['nullable', 'string', 'max:2000'],
                'tax_registration_number' => ['nullable', 'string', 'max:64'],
                'currency' => ['required', 'string', 'size:3'],
                'timezone' => ['required', 'timezone'],
                'language' => ['required', 'string', 'max:12'],
                'financial_year_start' => ['required', 'date_format:m-d'],
                'invoice_prefix' => ['required', 'alpha_dash', 'max:24'],
            ]);
            $profileExists = DB::table('organization_profiles')->where('profile_key', 'default')->exists();
            $profileData = [...$data, 'updated_at' => now()];
            if (! $profileExists) {
                $profileData['created_at'] = now();
            }
            DB::table('organization_profiles')->updateOrInsert(['profile_key' => 'default'], $profileData);
            $audit($actor, $request, 'organization.updated', 'organization_profile', null, 'Organization profile was updated.');

            return DB::table('organization_profiles')->where('profile_key', 'default')->first();
        });

        Route::get('/branches', function (Request $request) use ($authorize) {
            $authorize($request);
            $query = DB::table('branches')->select('id', 'name', 'code', 'timezone', 'is_active', 'address', 'contact_phone', 'contact_email', 'capacity', 'opens_on', 'created_at')
                ->selectSub(fn ($subquery) => $subquery->from('users')->selectRaw('count(*)')->whereColumn('branch_id', 'branches.id')->where('role', 'member'), 'members_count')
                ->selectSub(fn ($subquery) => $subquery->from('branch_admin_accesses')->selectRaw('count(*)')->whereColumn('branch_id', 'branches.id')->where('is_active', true), 'admins_count')
                ->selectSub(fn ($subquery) => $subquery->from('users')->selectRaw('count(*)')->whereColumn('branch_id', 'branches.id')->where('role', 'trainer'), 'trainers_count');
            if ($request->filled('q')) {
                $term = '%'.$request->string('q')->toString().'%';
                $query->where(fn ($filter) => $filter->where('name', 'like', $term)->orWhere('code', 'like', $term));
            }
            if ($request->filled('status')) {
                $query->where('is_active', $request->string('status')->toString() === 'active');
            }

            return $query->orderBy('name')->paginate(min(max($request->integer('per_page', 50), 1), 100));
        });

        Route::get('/announcements', function (Request $request) use ($authorize) {
            $authorize($request);
            return DB::table('branch_announcements as a')->leftJoin('branches as b', 'b.id', '=', 'a.branch_id')->orderByDesc('a.created_at')->limit(100)->get(['a.id', 'a.branch_id', 'b.name as branch_name', 'a.title', 'a.body', 'a.audience', 'a.published_at', 'a.expires_at']);
        });
        Route::post('/announcements', function (Request $request) use ($authorize, $audit) {
            $actor = $authorize($request);
            $data = $request->validate(['branch_id' => ['required', 'integer', 'exists:branches,id'], 'title' => ['required', 'string', 'max:180'], 'body' => ['required', 'string', 'max:4000'], 'audience' => ['required', 'in:members,trainers,staff,all'], 'expires_at' => ['nullable', 'date', 'after_or_equal:today']]);
            $id = DB::table('branch_announcements')->insertGetId([...$data, 'created_by' => $actor->id, 'published_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
            $audit($actor, $request, 'announcement.published', 'branch_announcement', $id, 'Super Admin published a branch announcement.', (int) $data['branch_id'], ['audience' => $data['audience']]);
            return response()->json(DB::table('branch_announcements')->find($id), 201);
        });

        Route::post('/branches', function (Request $request) use ($authorize, $audit) {
            $actor = $authorize($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'min:2', 'max:120'],
                'code' => ['required', 'alpha_dash', 'max:32', Rule::unique('branches', 'code')],
                'timezone' => ['required', 'timezone'],
                'address' => ['nullable', 'string', 'max:2000'],
                'contact_phone' => ['nullable', 'string', 'max:24'],
                'contact_email' => ['nullable', 'email', 'max:190'],
                'capacity' => ['nullable', 'integer', 'min:1', 'max:100000'],
                'opens_on' => ['nullable', 'date'],
            ]);
            $id = DB::table('branches')->insertGetId([...$data, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
            $audit($actor, $request, 'branch.created', 'branch', $id, 'A branch was created.', $id, ['code' => $data['code']]);

            return response()->json(DB::table('branches')->find($id), 201);
        });

        Route::patch('/branches/{branch}', function (Request $request, int $branch) use ($authorize, $audit) {
            $actor = $authorize($request);
            $existing = DB::table('branches')->where('id', $branch)->first();
            abort_unless($existing, 404);
            $data = $request->validate([
                'name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
                'code' => ['sometimes', 'required', 'alpha_dash', 'max:32', Rule::unique('branches', 'code')->ignore($branch)],
                'timezone' => ['sometimes', 'required', 'timezone'],
                'address' => ['sometimes', 'nullable', 'string', 'max:2000'],
                'contact_phone' => ['sometimes', 'nullable', 'string', 'max:24'],
                'contact_email' => ['sometimes', 'nullable', 'email', 'max:190'],
                'capacity' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100000'],
                'opens_on' => ['sometimes', 'nullable', 'date'],
            ]);
            abort_if($data === [], 422, 'Submit at least one branch field to update.');
            DB::table('branches')->where('id', $branch)->update([...$data, 'updated_at' => now()]);
            $audit($actor, $request, 'branch.updated', 'branch', $branch, 'Branch settings were updated.', $branch, ['fields' => array_keys($data)]);

            return DB::table('branches')->find($branch);
        });

        Route::patch('/branches/{branch}/status', function (Request $request, int $branch) use ($authorize, $audit) {
            $actor = $authorize($request);
            $data = $request->validate(['is_active' => ['required', 'boolean'], 'reason' => ['required', 'string', 'min:8', 'max:1000'], 'confirm_impact' => ['required', 'accepted']]);
            $record = DB::table('branches')->where('id', $branch)->first();
            abort_unless($record, 404);
            $impact = [
                'active_memberships' => DB::table('memberships')->where('branch_id', $branch)->where('status', 'active')->whereDate('expires_on', '>=', today())->count(),
                'members' => User::where('branch_id', $branch)->where('role', 'member')->count(),
                'trainers' => User::where('branch_id', $branch)->where('role', 'trainer')->count(),
                'assigned_admins' => DB::table('branch_admin_accesses')->where('branch_id', $branch)->where('is_active', true)->count(),
                'open_support_tickets' => DB::table('branch_support_tickets')->where('branch_id', $branch)->whereNotIn('status', ['resolved', 'closed'])->count(),
            ];
            DB::table('branches')->where('id', $branch)->update(['is_active' => $data['is_active'], 'updated_at' => now()]);
            $audit($actor, $request, $data['is_active'] ? 'branch.activated' : 'branch.deactivated', 'branch', $branch, 'Branch status changed: '.($data['is_active'] ? 'active' : 'inactive').'. Reason: '.$data['reason'], $branch, ['impact' => $impact]);

            return ['branch' => DB::table('branches')->find($branch), 'impact' => $impact, 'historical_records_preserved' => true];
        });

        Route::get('/admins', function (Request $request) use ($authorize) {
            $authorize($request);
            $query = DB::table('branch_admin_accesses as access')->join('users as user', 'user.id', '=', 'access.user_id')->join('branches as branch', 'branch.id', '=', 'access.branch_id')
                ->where('user.role', 'branch_admin')->select('user.id', 'user.name', 'user.email', 'user.phone', 'user.is_active', 'access.subrole', 'access.permissions', 'branch.id as branch_id', 'branch.name as branch_name', 'access.created_at as assigned_at');
            if ($request->filled('q')) {
                $term = '%'.$request->string('q')->toString().'%';
                $query->where(fn ($filter) => $filter->where('user.name', 'like', $term)->orWhere('user.email', 'like', $term));
            }
            if ($request->filled('branch_id')) {
                $query->where('branch.id', $request->integer('branch_id'));
            }

            return $query->orderBy('user.name')->paginate(50);
        });

        Route::post('/admins', function (Request $request) use ($authorize, $audit) {
            $actor = $authorize($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'min:2', 'max:120'],
                'email' => ['required', 'email:rfc', 'max:190', Rule::unique('users', 'email')],
                'phone' => ['nullable', 'string', 'max:24', Rule::unique('users', 'phone')],
                'password' => ['required', 'string', 'min:12', 'max:250'],
                'branch_id' => ['required', 'integer', Rule::exists('branches', 'id')->where('is_active', true)],
                'subrole' => ['required', Rule::in(['branch_manager', 'reception', 'finance'])],
            ]);
            $permissions = match ($data['subrole']) {
                'reception' => ['dashboard.read', 'members.read', 'attendance.read', 'attendance.override', 'leads.read', 'leads.write', 'trials.read', 'trials.write', 'tasks.read', 'tasks.write', 'communications.read', 'support.read', 'support.write'],
                'finance' => ['dashboard.read', 'members.read', 'plans.read', 'finance.read', 'finance.expenses.write', 'reports.read'],
                default => ['dashboard.read', 'leads.read', 'leads.write', 'trials.read', 'trials.write', 'members.read', 'plans.read', 'plans.write', 'attendance.read', 'attendance.override', 'trainer_assignments.read', 'trainer_assignments.write', 'tasks.read', 'tasks.write', 'inventory.read', 'inventory.write', 'finance.read', 'finance.expenses.write', 'equipment.read', 'equipment.write', 'communications.read', 'communications.write', 'support.read', 'support.write', 'audit.read', 'reports.read'],
            };

            $admin = DB::transaction(function () use ($data, $permissions, $actor, $request, $audit): User {
                $admin = User::create([
                    'name' => trim($data['name']),
                    'email' => mb_strtolower(trim($data['email'])),
                    'phone' => isset($data['phone']) ? preg_replace('/[^+\d]/', '', $data['phone']) : null,
                    'password' => $data['password'],
                    'role' => 'branch_admin',
                    'branch_id' => $data['branch_id'],
                    'member_code' => null,
                    'is_active' => true,
                ]);
                DB::table('branch_admin_accesses')->insert([
                    'user_id' => $admin->id,
                    'branch_id' => $data['branch_id'],
                    'subrole' => $data['subrole'],
                    'permissions' => json_encode($permissions),
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                $audit($actor, $request, 'branch_admin.created', 'user', $admin->id, 'A Branch Admin account and branch access were created.', (int) $data['branch_id'], ['subrole' => $data['subrole'], 'permissions' => $permissions]);

                return $admin;
            });

            return response()->json(['id' => $admin->id, 'name' => $admin->name, 'email' => $admin->email, 'branch_id' => $admin->branch_id, 'subrole' => $data['subrole'], 'permissions' => $permissions], 201);
        });

        Route::post('/trainers', function (Request $request) use ($authorize, $audit) {
            $actor = $authorize($request);
            $data = $request->validate([
                'name' => ['required', 'string', 'min:2', 'max:120'],
                'email' => ['required', 'email:rfc', 'max:190', Rule::unique('users', 'email')],
                'phone' => ['nullable', 'string', 'max:24', Rule::unique('users', 'phone')],
                'password' => ['required', 'string', 'min:12', 'max:250'],
                'branch_id' => ['required', 'integer', Rule::exists('branches', 'id')->where('is_active', true)],
                'job_title' => ['required', 'string', 'max:100'],
                'specialization' => ['nullable', 'string', 'max:180'],
            ]);
            $trainer = DB::transaction(function () use ($data, $actor, $request, $audit): User {
                $user = User::create([
                    'name' => trim($data['name']), 'email' => mb_strtolower(trim($data['email'])),
                    'phone' => ! empty($data['phone']) ? preg_replace('/[^+\d]/', '', $data['phone']) : null,
                    'password' => $data['password'], 'role' => 'trainer', 'branch_id' => $data['branch_id'],
                    'member_code' => null, 'is_active' => true,
                ]);
                DB::table('trainer_profiles')->insert([
                    'user_id' => $user->id, 'branch_id' => $data['branch_id'], 'job_title' => $data['job_title'],
                    'specialization' => $data['specialization'] ?? null, 'availability_status' => 'available',
                    'created_at' => now(), 'updated_at' => now(),
                ]);
                $audit($actor, $request, 'trainer.created', 'user', $user->id, 'Trainer credentials and branch profile were created.', (int) $data['branch_id'], ['job_title' => $data['job_title']]);
                return $user;
            });
            return response()->json(['id' => $trainer->id, 'name' => $trainer->name, 'email' => $trainer->email, 'branch_id' => $trainer->branch_id, 'role' => 'trainer'], 201);
        });

        Route::patch('/users/{user}/status', function (Request $request, int $user) use ($authorize, $audit) {
            $actor = $authorize($request);
            $target = User::findOrFail($user);
            $data = $request->validate(['is_active' => ['required', 'boolean'], 'reason' => ['required', 'string', 'min:8', 'max:1000']]);
            if ($target->role === 'super_admin' && ! $data['is_active']) {
                abort_if(User::where('role', 'super_admin')->where('is_active', true)->count() <= 1, 409, 'The last active Super Admin account cannot be suspended.');
            }
            DB::transaction(function () use ($target, $data, $actor, $request, $audit): void {
                $target->update(['is_active' => $data['is_active']]);
                if (! $data['is_active']) {
                    DB::table('personal_access_tokens')->where('tokenable_type', User::class)->where('tokenable_id', $target->id)->delete();
                    DB::table('sessions')->where('user_id', $target->id)->delete();
                }
                $audit($actor, $request, $data['is_active'] ? 'user.activated' : 'user.suspended', 'user', $target->id, 'Account status changed: '.($data['is_active'] ? 'active' : 'suspended').'. Reason: '.$data['reason'], $target->branch_id, ['role' => $target->role]);
            });

            return ['id' => $target->id, 'is_active' => (bool) $data['is_active']];
        });

        Route::get('/users', function (Request $request) use ($authorize) {
            $authorize($request);
            $query = User::query()->leftJoin('branches', 'branches.id', '=', 'users.branch_id')->select('users.id', 'users.name', 'users.email', 'users.phone', 'users.role', 'users.branch_id', 'branches.name as branch_name', 'users.is_active', 'users.email_verified_at', 'users.created_at');
            if ($request->filled('q')) {
                $term = '%'.$request->string('q')->toString().'%';
                $query->where(fn ($filter) => $filter->where('name', 'like', $term)->orWhere('email', 'like', $term)->orWhere('phone', 'like', $term));
            }
            if ($request->filled('role')) {
                $query->where('users.role', $request->string('role')->toString());
            }
            if ($request->filled('branch_id')) {
                $query->where('users.branch_id', $request->integer('branch_id'));
            }
            if ($request->filled('status')) {
                $query->where('users.is_active', $request->string('status')->toString() === 'active');
            }

            return $query->orderBy('name')->paginate(min(max($request->integer('per_page', 50), 1), 100));
        });

        Route::get('/users/{user}/details', function (Request $request, int $user) use ($authorize, $audit) {
            $actor = $authorize($request);
            $member = User::query()->leftJoin('branches', 'branches.id', '=', 'users.branch_id')
                ->where('users.id', $user)->where('users.role', 'member')
                ->select('users.id', 'users.name', 'users.email', 'users.phone', 'users.role', 'users.branch_id', 'branches.name as branch_name', 'users.member_code', 'users.emergency_contact_name', 'users.emergency_contact_phone', 'users.is_active', 'users.email_verified_at', 'users.terms_accepted_at', 'users.privacy_accepted_at', 'users.health_consent_at', 'users.ai_consent_at', 'users.progress_photo_consent_at', 'users.created_at')
                ->firstOrFail();

            $memberships = DB::table('memberships')->leftJoin('membership_plans', 'membership_plans.id', '=', 'memberships.membership_plan_id')
                ->leftJoin('branches', 'branches.id', '=', 'memberships.branch_id')->where('memberships.member_id', $member->id)
                ->orderByDesc('memberships.starts_on')->orderByDesc('memberships.id')
                ->get(['memberships.id', 'memberships.status', 'memberships.starts_on', 'memberships.expires_on', 'memberships.price_paise', 'memberships.currency', 'memberships.created_at', 'membership_plans.name as plan_name', 'branches.name as branch_name']);

            $attendance = DB::table('attendance_records')->leftJoin('branches', 'branches.id', '=', 'attendance_records.branch_id')->where('attendance_records.member_id', $member->id);
            $attendanceSummary = (clone $attendance)->selectRaw('COUNT(*) as total_visits, SUM(CASE WHEN checked_out_at IS NULL THEN 1 ELSE 0 END) as currently_checked_in, MAX(checked_in_at) as last_visit')->first();
            $attendanceRows = (clone $attendance)->orderByDesc('checked_in_at')->paginate(50, ['attendance_records.id', 'attendance_records.result', 'attendance_records.checked_in_at', 'attendance_records.checked_out_at', 'attendance_records.source', 'branches.name as branch_name'], 'attendance_page');

            $trainerAssignments = DB::table('trainer_client_assignments')->join('users as trainers', 'trainers.id', '=', 'trainer_client_assignments.trainer_id')->leftJoin('branches', 'branches.id', '=', 'trainer_client_assignments.branch_id')->where('trainer_client_assignments.member_id', $member->id)->orderByDesc('trainer_client_assignments.started_at')->get(['trainer_client_assignments.id', 'trainer_client_assignments.status', 'trainer_client_assignments.started_at', 'trainer_client_assignments.ended_at', 'trainers.name as trainer_name', 'trainers.email as trainer_email', 'branches.name as branch_name']);

            $workouts = DB::table('workout_sessions')->where('member_id', $member->id)->orderByDesc('started_at')->limit(50)->get(['id', 'plan_name', 'started_at', 'ended_at', 'status', 'performance_log']);
            $hydration = DB::table('hydration_entries')->where('member_id', $member->id);
            $hydrationSummary = (clone $hydration)->selectRaw('COUNT(*) as entries, COALESCE(SUM(millilitres), 0) as total_millilitres, MAX(logged_at) as last_logged_at')->first();
            $hydrationRows = (clone $hydration)->orderByDesc('logged_at')->limit(50)->get(['id', 'millilitres', 'logged_at']);
            $consents = DB::table('member_consent_events')->leftJoin('branches', 'branches.id', '=', 'member_consent_events.branch_id')->where('member_id', $member->id)->orderByDesc('effective_at')->get(['member_consent_events.id', 'member_consent_events.consent_type', 'member_consent_events.granted', 'member_consent_events.policy_version', 'member_consent_events.effective_at', 'branches.name as branch_name']);
            $assessments = DB::table('trainer_assessments')->join('users as trainers', 'trainers.id', '=', 'trainer_assessments.trainer_id')->where('trainer_assessments.member_id', $member->id)->orderByDesc('trainer_assessments.created_at')->limit(25)->get(['trainer_assessments.id', 'trainer_assessments.status', 'trainer_assessments.answers', 'trainer_assessments.safety_note', 'trainer_assessments.submitted_at', 'trainer_assessments.created_at', 'trainers.name as trainer_name']);
            $plans = DB::table('trainer_workout_plans')->join('users as trainers', 'trainers.id', '=', 'trainer_workout_plans.trainer_id')->where('trainer_workout_plans.member_id', $member->id)->orderByDesc('trainer_workout_plans.assigned_at')->limit(25)->get(['trainer_workout_plans.id', 'trainer_workout_plans.title', 'trainer_workout_plans.description', 'trainer_workout_plans.status', 'trainer_workout_plans.version', 'trainer_workout_plans.schedule', 'trainer_workout_plans.exercises', 'trainer_workout_plans.assigned_at', 'trainers.name as trainer_name']);
            $freezeRequests = DB::table('membership_freeze_requests')->join('memberships', 'memberships.id', '=', 'membership_freeze_requests.membership_id')->leftJoin('users as reviewers', 'reviewers.id', '=', 'membership_freeze_requests.reviewed_by')->where('memberships.member_id', $member->id)->orderByDesc('membership_freeze_requests.created_at')->get(['membership_freeze_requests.id', 'membership_freeze_requests.starts_on', 'membership_freeze_requests.ends_on', 'membership_freeze_requests.reason', 'membership_freeze_requests.status', 'membership_freeze_requests.reviewed_at', 'membership_freeze_requests.created_at', 'reviewers.name as reviewer_name']);

            $audit($actor, $request, 'member.profile.viewed', 'user', $member->id, 'Super Admin viewed a member profile including attendance and consent records.', $member->branch_id ? (int) $member->branch_id : null, ['member_code' => $member->member_code]);

            return response()->json([
                'member' => $member,
                'memberships' => $memberships,
                'attendance' => ['summary' => $attendanceSummary, 'records' => $attendanceRows],
                'trainer_assignments' => $trainerAssignments,
                'workouts' => $workouts,
                'hydration' => ['summary' => $hydrationSummary, 'records' => $hydrationRows],
                'consents' => $consents,
                'assessments' => $assessments,
                'trainer_plans' => $plans,
                'membership_freezes' => $freezeRequests,
            ]);
        });

        Route::get('/audit-logs', function (Request $request) use ($authorize) {
            $authorize($request);
            $query = DB::table('super_admin_audit_logs as log')->leftJoin('users as actor', 'actor.id', '=', 'log.actor_id')
                ->select('log.id', 'log.action', 'log.subject_type', 'log.subject_id', 'log.branch_id', 'log.summary', 'log.metadata', 'log.ip_address', 'log.created_at', 'actor.name as actor_name', 'actor.email as actor_email');
            if ($request->filled('q')) {
                $term = '%'.$request->string('q')->toString().'%';
                $query->where(fn ($filter) => $filter->where('log.action', 'like', $term)->orWhere('log.summary', 'like', $term)->orWhere('actor.name', 'like', $term));
            }

            return $query->orderByDesc('log.id')->paginate(50);
        });

        Route::get('/system-health', function (Request $request) use ($authorize) {
            $authorize($request);
            try {
                DB::select('select 1');
                $database = ['status' => 'healthy', 'checked_at' => now()->toIso8601String()];
            } catch (Throwable) {
                $database = ['status' => 'unavailable', 'checked_at' => now()->toIso8601String()];
            }

            return [
                'checked_at' => now()->toIso8601String(),
                'checks' => [
                    'api' => ['status' => 'available', 'checked_at' => now()->toIso8601String()],
                    'database' => $database,
                    'queue' => ['status' => config('queue.default') === 'sync' ? 'not_configured' : 'configured_unverified', 'driver' => config('queue.default')],
                    'cache' => ['status' => config('cache.default') === 'array' ? 'not_configured' : 'configured_unverified', 'driver' => config('cache.default')],
                    'private_storage' => ['status' => config('filesystems.default') === 'local' ? 'not_configured' : 'configured_unverified'],
                    'email' => ['status' => config('mail.default') === 'log' ? 'not_configured' : 'configured_unverified', 'driver' => config('mail.default')],
                    'payment_gateway' => ['status' => 'not_configured'],
                    'websockets' => ['status' => 'not_configured'],
                ],
            ];
        });
    });
});
