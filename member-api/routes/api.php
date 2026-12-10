<?php

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

require __DIR__.'/admin.php';
require __DIR__.'/super-admin.php';

Route::prefix('v1')->group(function () {
    Route::get('/branches', fn () => DB::table('branches')->where('is_active', true)->orderBy('name')->get(['id', 'name', 'code', 'timezone']));
    $sendEmailCode = function (User $user, bool $testingMode = false): ?string {
        $code = (string) random_int(100000, 999999);
        DB::table('member_verification_codes')->where('member_id', $user->id)->where('channel', 'email')->whereNull('verified_at')->delete();
        DB::table('member_verification_codes')->insert(['member_id' => $user->id, 'channel' => 'email', 'code_hash' => Hash::make($code), 'attempts' => 0, 'expires_at' => now()->addMinutes(10), 'created_at' => now(), 'updated_at' => now()]);
        $body = "Your Rightweigh verification code is {$code}. It expires in 10 minutes.";
        if (app()->environment('local')) {
            Log::info('Rightweigh member email verification code', ['member_id' => $user->member_code, 'code' => $code]);

            return $code;
        }
        // The temporary `?r=testing` flow is intentionally email-agnostic so a
        // tester can use any throwaway address without requiring SMTP. The
        // generated code is returned to the client and remains stored hashed.
        if ($testingMode && config('app.otp_testing_enabled')) {
            return $code;
        }
        Mail::raw($body, fn ($message) => $message->to($user->email)->subject('Your Rightweigh verification code'));

        return null;
    };

    Route::middleware('throttle:6,1')->group(function () use ($sendEmailCode) {
        Route::post('/auth/register', function (Request $request) use ($sendEmailCode) {
            $testingMode = $request->query('r') === 'testing';
            $data = $request->validate([
                'name' => ['required', 'string', 'min:2', 'max:120'],
                'email' => ['required', 'email:rfc', 'max:190'],
                'phone' => ['required', 'string', 'min:8', 'max:24'],
                'password' => ['required', 'string', 'min:10', 'confirmed'],
                'branch_id' => ['required', 'integer', 'exists:branches,id'],
                'terms_accepted' => ['accepted'],
                'privacy_accepted' => ['accepted'],
                'health_consent' => ['sometimes', 'boolean'],
                'ai_consent' => ['sometimes', 'boolean'],
                'progress_photo_consent' => ['sometimes', 'boolean'],
                'emergency_contact_name' => ['nullable', 'string', 'max:120'],
                'emergency_contact_phone' => ['nullable', 'string', 'max:24'],
            ]);
            $email = mb_strtolower(trim($data['email']));
            $phone = preg_replace('/[^+\d]/', '', $data['phone']);
            if (User::whereRaw('LOWER(email) = ?', [$email])->orWhere('phone', $phone)->exists()) {
                throw ValidationException::withMessages(['email' => 'An account with this email or phone already exists.']);
            }
            $branch = DB::table('branches')->where('id', $data['branch_id'])->where('is_active', true)->exists();
            if (! $branch) {
                throw ValidationException::withMessages(['branch_id' => 'Choose an active club.']);
            }

            try {
                [$user, $developmentCode] = DB::transaction(function () use ($data, $email, $phone, $sendEmailCode, $testingMode) {
                    $user = User::create([
                        'branch_id' => $data['branch_id'], 'name' => trim($data['name']), 'email' => $email,
                        'phone' => $phone, 'password' => $data['password'], 'role' => 'member',
                        'member_code' => 'RW-'.Str::upper(Str::random(10)),
                        'emergency_contact_name' => $data['emergency_contact_name'] ?? null,
                        'emergency_contact_phone' => isset($data['emergency_contact_phone']) ? preg_replace('/[^+\d]/', '', $data['emergency_contact_phone']) : null,
                        'terms_accepted_at' => now(), 'privacy_accepted_at' => now(),
                        'health_consent_at' => ($data['health_consent'] ?? false) ? now() : null,
                        'ai_consent_at' => ($data['ai_consent'] ?? false) ? now() : null,
                        'progress_photo_consent_at' => ($data['progress_photo_consent'] ?? false) ? now() : null,
                    ]);

                    return [$user, $sendEmailCode($user, $testingMode)];
                });
            } catch (\Throwable $exception) {
                Log::error('Member registration could not be completed.', ['exception' => $exception::class]);

                return response()->json([
                    'message' => 'We could not complete registration or send the verification email. Please try again shortly.',
                ], 503);
            }

            return response()->json(array_filter(['message' => $developmentCode ? 'Test account code is ready.' : 'Account created. Enter the verification code sent to your email.', 'member_id' => $user->member_code, 'verification_channel' => 'email', 'development_code' => $developmentCode]), 201);
        });

        Route::post('/auth/verification-code', function (Request $request) use ($sendEmailCode) {
            $data = $request->validate(['email' => ['required', 'email:rfc', 'max:190']]);
            $user = User::whereRaw('LOWER(email) = ?', [mb_strtolower(trim($data['email']))])->first();
            abort_unless($user && ! $user->email_verified_at, 404, 'This account does not need email verification.');
            $developmentCode = $sendEmailCode($user, $request->query('r') === 'testing');

            return array_filter(['message' => 'A fresh verification code was sent.', 'development_code' => $developmentCode]);
        });

        Route::post('/auth/verify-email', function (Request $request) {
            $data = $request->validate(['email' => ['required', 'email:rfc', 'max:190'], 'code' => ['required', 'digits:6']]);
            $user = User::whereRaw('LOWER(email) = ?', [mb_strtolower(trim($data['email']))])->first();
            abort_unless($user, 422, 'The verification details are invalid.');
            if ($user->email_verified_at) {
                return ['message' => 'Email address is already verified.'];
            }
            $verification = DB::table('member_verification_codes')->where('member_id', $user->id)->where('channel', 'email')->whereNull('verified_at')->orderByDesc('id')->first();
            abort_unless($verification && Carbon::parse($verification->expires_at)->isFuture() && $verification->attempts < 5, 422, 'The code has expired or too many attempts were made. Request a new code.');
            DB::table('member_verification_codes')->where('id', $verification->id)->increment('attempts');
            abort_unless(Hash::check($data['code'], $verification->code_hash), 422, 'The verification code is incorrect.');
            DB::transaction(function () use ($user, $verification) {
                User::whereKey($user->id)->update(['email_verified_at' => now(), 'updated_at' => now()]);
                DB::table('member_verification_codes')->where('id', $verification->id)->update(['verified_at' => now(), 'updated_at' => now()]);
            });

            return ['message' => 'Email verified. You can now sign in.'];
        });

        Route::post('/auth/login', function (Request $request) {
            $data = $request->validate(['login' => ['required', 'string', 'max:190'], 'password' => ['required', 'string']]);
            $login = trim($data['login']);
            $user = filter_var($login, FILTER_VALIDATE_EMAIL)
                ? User::whereRaw('LOWER(email) = ?', [mb_strtolower($login)])->first()
                : User::where('phone', preg_replace('/[^+\d]/', '', $login))->first();
            if (! $user || $user->role !== 'member' || ! $user->is_active || ! Hash::check($data['password'], $user->password)) {
                throw ValidationException::withMessages(['login' => 'Those details could not be verified.']);
            }
            if (! $user->email_verified_at) {
                return response()->json(['message' => 'Verify your email before signing in.'], 403);
            }
            if (! $user->branch_id || ! DB::table('branches')->where('id', $user->branch_id)->where('is_active', true)->exists()) {
                return response()->json(['message' => 'Your home club is not available. Contact the club team.'], 403);
            }
            return response()->json(['member' => ['id' => $user->member_code, 'name' => $user->name, 'email' => $user->email, 'branch_id' => $user->branch_id], 'token' => $user->createToken('Rightweigh member web', ['member'], now()->addDays(7))->plainTextToken]);
        });

        Route::post('/auth/mobile-token', function (Request $request) {
            $data = $request->validate(['login' => ['required', 'string', 'max:190'], 'password' => ['required', 'string'], 'device_name' => ['required', 'string', 'max:80']]);
            $login = trim($data['login']);
            $user = filter_var($login, FILTER_VALIDATE_EMAIL) ? User::whereRaw('LOWER(email) = ?', [mb_strtolower($login)])->first() : User::where('phone', preg_replace('/[^+\d]/', '', $login))->first();
            if (! $user || $user->role !== 'member' || ! $user->is_active || ! $user->email_verified_at || ! $user->branch_id || ! DB::table('branches')->where('id', $user->branch_id)->where('is_active', true)->exists() || ! Hash::check($data['password'], $user->password)) {
                throw ValidationException::withMessages(['login' => 'Those details could not be verified.']);
            }

            return ['token' => $user->createToken($data['device_name'], ['member'], now()->addDays(7))->plainTextToken];
        });
    });

    Route::middleware(['auth:sanctum', 'active.account', 'throttle:90,1'])->group(function () {
        Route::post('/auth/logout', function (Request $request) {
            $request->user()->currentAccessToken()?->delete();
            if ($request->hasSession()) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return response()->noContent();
        });
        Route::get('/me', function (Request $request) {
            $user = $request->user();
            abort_unless($user->role === 'member', 403);

            return ['id' => $user->member_code, 'name' => $user->name, 'email' => $user->email, 'phone' => $user->phone, 'blood_group' => $user->blood_group, 'profile_photo_url' => $user->profile_photo_path ? asset('storage/'.$user->profile_photo_path) : null, 'branch_id' => $user->branch_id, 'branch_name' => DB::table('branches')->where('id', $user->branch_id)->value('name'), 'consents' => ['health' => (bool) $user->health_consent_at, 'ai' => (bool) $user->ai_consent_at, 'progress_photo' => (bool) $user->progress_photo_consent_at]];
        });
        Route::post('/member/profile', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $data = $request->validate(['blood_group' => ['nullable', 'string', 'max:8'], 'profile_photo' => ['nullable', 'image', 'max:4096']]);
            $updates = ['blood_group' => $data['blood_group'] ?? null, 'updated_at' => now()];
            if ($request->hasFile('profile_photo')) { $updates['profile_photo_path'] = $request->file('profile_photo')->store('member-profiles', 'public'); }
            User::whereKey($member->id)->update($updates);
            return ['message' => 'Profile updated.', 'blood_group' => $updates['blood_group'], 'profile_photo_url' => isset($updates['profile_photo_path']) ? asset('storage/'.$updates['profile_photo_path']) : null];
        });
        Route::patch('/member/account', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $data = $request->validate([
                'name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
                'phone' => ['sometimes', 'nullable', 'string', 'max:30'],
                'current_password' => ['sometimes', 'required_with:new_password', 'string', 'max:250'],
                'new_password' => ['sometimes', 'required', 'string', 'min:10', 'max:250', 'confirmed'],
            ]);
            if (isset($data['new_password']) && ! Hash::check($data['current_password'] ?? '', $member->password)) {
                throw ValidationException::withMessages(['current_password' => 'The current password is incorrect.']);
            }
            $updates = ['updated_at' => now()];
            if (array_key_exists('name', $data)) $updates['name'] = trim($data['name']);
            if (array_key_exists('phone', $data)) $updates['phone'] = $data['phone'] ? preg_replace('/[^+\d]/', '', $data['phone']) : null;
            if (isset($data['new_password'])) $updates['password'] = Hash::make($data['new_password']);
            if (count($updates) === 1) throw ValidationException::withMessages(['account' => 'Enter a profile detail or a new password.']);
            User::whereKey($member->id)->update($updates);
            return ['message' => 'Account updated.', 'name' => $updates['name'] ?? $member->name, 'phone' => array_key_exists('phone', $updates) ? $updates['phone'] : $member->phone];
        });

        Route::patch('/member/consents', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $data = $request->validate(['type' => ['required', 'in:health,ai,progress_photo'], 'granted' => ['required', 'boolean']]);
            $column = ['health' => 'health_consent_at', 'ai' => 'ai_consent_at', 'progress_photo' => 'progress_photo_consent_at'][$data['type']];
            $timestamp = $data['granted'] ? now() : null;
            DB::transaction(function () use ($member, $data, $column, $timestamp) {
                User::whereKey($member->id)->where('branch_id', $member->branch_id)->update([$column => $timestamp, 'updated_at' => now()]);
                DB::table('member_consent_events')->insert(['member_id' => $member->id, 'branch_id' => $member->branch_id, 'consent_type' => $data['type'], 'granted' => $data['granted'], 'policy_version' => config('services.consent_policy_version', '1'), 'effective_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
            });

            return ['type' => $data['type'], 'granted' => $data['granted'], 'effective_at' => now()->toIso8601String()];
        });

        Route::get('/member/memberships', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);

            return DB::table('memberships')->leftJoin('membership_plans', 'memberships.membership_plan_id', '=', 'membership_plans.id')
                ->where('memberships.member_id', $member->id)->where('memberships.branch_id', $member->branch_id)
                ->orderByDesc('memberships.id')->get(['memberships.id', 'memberships.status', 'memberships.starts_on', 'memberships.expires_on', 'memberships.price_paise', 'memberships.currency', 'memberships.terms_snapshot', 'membership_plans.name as plan_name', 'membership_plans.validity_days', 'membership_plans.visit_limit', 'membership_plans.personal_training_credits']);
        });

        Route::get('/member/plans', function (Request $request) {
            abort_unless($request->user()->role === 'member', 403);

            return DB::table('membership_plans')->where('is_available', true)->orderBy('validity_days')->get(['id', 'name', 'description', 'validity_days', 'visit_limit', 'personal_training_credits', 'price_paise', 'currency', 'terms_snapshot']);
        });

        Route::get('/member/attendance', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);

            return DB::table('attendance_records')->where('member_id', $member->id)->where('branch_id', $member->branch_id)->orderByDesc('checked_in_at')->limit(100)->get(['id', 'result', 'checked_in_at', 'checked_out_at', 'source']);
        });

        Route::get('/member/exercises', function (Request $request) {
            abort_unless($request->user()->role === 'member', 403);
            return DB::table('trainer_exercises')->where('is_published', true)->orderBy('muscle_group')->orderBy('name')->get(['id', 'name', 'muscle_group', 'equipment', 'difficulty', 'instructions', 'video_url']);
        });

        Route::get('/member/nutrition-items', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            return DB::table('nutrition_items')->where('branch_id', $member->branch_id)->where('is_published', true)->orderBy('category')->orderBy('name')->get(['id', 'name', 'category', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'notes']);
        });

        Route::get('/member/dashboard', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $today = now()->startOfDay();

            return [
                'member' => ['id' => $member->member_code, 'name' => $member->name, 'branch_id' => $member->branch_id],
                'membership' => DB::table('memberships')->leftJoin('membership_plans', 'memberships.membership_plan_id', '=', 'membership_plans.id')->where('memberships.member_id', $member->id)->where('memberships.branch_id', $member->branch_id)->whereIn('memberships.status', ['active', 'frozen', 'expired'])->orderByDesc('memberships.id')->select('memberships.*', 'membership_plans.name as plan_name')->first(),
                'hydration_ml_today' => (int) DB::table('hydration_entries')->where('member_id', $member->id)->where('branch_id', $member->branch_id)->where('logged_at', '>=', $today)->sum('millilitres'),
                'workout_sessions_this_week' => (int) DB::table('workout_sessions')->where('member_id', $member->id)->where('branch_id', $member->branch_id)->where('status', 'completed')->where('started_at', '>=', now()->startOfWeek())->count(),
                'attendance_this_month' => (int) DB::table('attendance_records')->where('member_id', $member->id)->where('branch_id', $member->branch_id)->where('result', 'checked_in')->where('checked_in_at', '>=', now()->startOfMonth())->count(),
                'recent_workouts' => DB::table('workout_sessions')->where('member_id', $member->id)->where('branch_id', $member->branch_id)->where('status', 'completed')->orderByDesc('ended_at')->limit(5)->get(['id', 'plan_name', 'started_at', 'ended_at']),
                'latest_assessment' => (function () use ($member) {
                    $assessment = DB::table('trainer_assessments as a')->join('users as t', 't.id', '=', 'a.trainer_id')->where('a.member_id', $member->id)->where('a.status', 'submitted')->orderByDesc('a.submitted_at')->select('a.answers', 'a.safety_note', 'a.submitted_at', 't.name as trainer_name')->first();
                    if ($assessment) $assessment->answers = json_decode($assessment->answers, true) ?: [];
                    return $assessment;
                })(),
                'active_workout_plan' => (function () use ($member) {
                    $plan = DB::table('trainer_workout_plans as p')->join('trainer_client_assignments as a', function ($join) {
                        $join->on('a.trainer_id', '=', 'p.trainer_id')->on('a.member_id', '=', 'p.member_id')->where('a.status', '=', 'active');
                    })->join('trainer_profiles as tp', function ($join) use ($member) {
                        $join->on('tp.user_id', '=', 'p.trainer_id')->where('tp.branch_id', '=', $member->branch_id);
                    })->where('p.member_id', $member->id)->where('p.status', 'active')->whereNotNull('p.assigned_at')->orderByDesc('p.assigned_at')->select('p.id', 'p.title', 'p.description', 'p.version', 'p.schedule', 'p.exercises', 'p.assigned_at')->first();
                    if (! $plan) {
                        return null;
                    }
                    $entries = json_decode($plan->exercises, true) ?: [];
                    $ids = collect($entries)->pluck('exercise_id')->unique();
                    $catalog = DB::table('trainer_exercises')->whereIn('id', $ids)->where('is_published', true)->get(['id', 'name', 'muscle_group', 'instructions'])->keyBy('id');
                    $plan->schedule = json_decode($plan->schedule, true) ?: [];
                    $plan->exercises = collect($entries)->map(fn ($entry) => [...$entry, 'exercise' => $catalog[$entry['exercise_id']]->name ?? 'Movement'])->values();

                    return $plan;
                })(),
            ];
        });

        Route::post('/member/hydration', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $data = $request->validate(['millilitres' => ['required', 'integer', 'min:1', 'max:2000'], 'logged_at' => ['nullable', 'date', 'before_or_equal:now']]);
            $id = DB::table('hydration_entries')->insertGetId(['member_id' => $member->id, 'branch_id' => $member->branch_id, 'millilitres' => $data['millilitres'], 'logged_at' => $data['logged_at'] ?? now(), 'created_at' => now(), 'updated_at' => now()]);

            return response()->json(['id' => $id, 'millilitres' => $data['millilitres']], 201);
        });

        Route::post('/member/workouts', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $data = $request->validate(['plan_name' => ['required', 'string', 'max:120']]);
            $id = DB::table('workout_sessions')->insertGetId(['member_id' => $member->id, 'branch_id' => $member->branch_id, 'plan_name' => $data['plan_name'], 'started_at' => now(), 'status' => 'in_progress', 'created_at' => now(), 'updated_at' => now()]);

            return response()->json(['id' => $id, 'status' => 'in_progress'], 201);
        });
        Route::patch('/member/workouts/{session}', function (Request $request, int $session) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $data = $request->validate(['performance_log' => ['required', 'array'], 'performance_log.*.exercise' => ['required', 'string', 'max:120'], 'performance_log.*.sets' => ['required', 'array'], 'performance_log.*.sets.*.reps' => ['required', 'integer', 'min:0', 'max:500'], 'performance_log.*.sets.*.load_kg' => ['nullable', 'numeric', 'min:0', 'max:1000'], 'duration_seconds' => ['nullable', 'integer', 'min:1', 'max:86400']]);
            $affected = DB::table('workout_sessions')->where('id', $session)->where('member_id', $member->id)->where('branch_id', $member->branch_id)->where('status', 'in_progress')->update(['performance_log' => json_encode($data['performance_log']), 'ended_at' => now(), 'duration_seconds' => $data['duration_seconds'] ?? null, 'status' => 'completed', 'updated_at' => now()]);
            abort_unless($affected, 404);

            return ['id' => $session, 'status' => 'completed', 'ended_at' => now()->toIso8601String()];
        });

        Route::get('/member/trainer', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            return DB::table('trainer_client_assignments as a')->join('users as t', 't.id', '=', 'a.trainer_id')->leftJoin('trainer_profiles as p', 'p.user_id', '=', 't.id')->where('a.member_id', $member->id)->where('a.branch_id', $member->branch_id)->where('a.status', 'active')->orderByDesc('a.started_at')->get(['a.id', 'a.started_at', 't.name', 't.email', 't.phone', 'p.job_title', 'p.specialization', 'p.availability_status']);
        });

        Route::get('/member/support-tickets', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            return DB::table('branch_support_tickets')->where('requester_id', $member->id)->where('branch_id', $member->branch_id)->orderByDesc('created_at')->limit(50)->get(['id', 'subject', 'description', 'trainer_reply', 'trainer_replied_at', 'attachment_name', 'attachment_path', 'priority', 'status', 'created_at', 'updated_at']);
        });

        Route::post('/member/support-tickets', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $data = $request->validate(['subject' => ['required', 'string', 'max:180'], 'description' => ['required', 'string', 'min:3', 'max:4000'], 'attachment' => ['nullable', 'file', 'max:10240', 'mimes:jpg,jpeg,png,webp,pdf,txt,doc,docx']]);
            $attachmentPath = $request->hasFile('attachment') ? $request->file('attachment')->store('support-attachments', 'public') : null;
            $id = DB::table('branch_support_tickets')->insertGetId(['branch_id' => $member->branch_id, 'requester_id' => $member->id, 'subject' => $data['subject'], 'description' => $data['description'], 'attachment_name' => $request->file('attachment')?->getClientOriginalName(), 'attachment_path' => $attachmentPath, 'priority' => 'normal', 'status' => 'open', 'created_at' => now(), 'updated_at' => now()]);
            return response()->json(['id' => $id, 'status' => 'open', 'attachment_name' => $request->file('attachment')?->getClientOriginalName(), 'message' => 'Your request was sent to the club team.'], 201);
        });

        Route::post('/member/qr-token', function (Request $request) {
            $member = $request->user();
            abort_unless($member->role === 'member' && $member->branch_id, 403);
            $active = DB::table('memberships')->where('member_id', $member->id)->where('branch_id', $member->branch_id)->where('status', 'active')->whereDate('starts_on', '<=', today())->whereDate('expires_on', '>=', today())->exists();
            abort_unless($active, 403, 'An active membership is required for club entry.');
            $nonce = Str::random(48);
            $expires = now()->addSeconds(90);
            $id = DB::table('attendance_qr_tokens')->insertGetId(['member_id' => $member->id, 'branch_id' => $member->branch_id, 'nonce_hash' => hash('sha256', $nonce), 'expires_at' => $expires, 'created_at' => now(), 'updated_at' => now()]);
            $payload = $id.'.'.$nonce.'.'.$expires->timestamp;
            $token = rtrim(strtr(base64_encode($payload.'.'.hash_hmac('sha256', $payload, config('app.key'))), '+/', '-_'), '=');

            return ['token' => $token, 'expires_at' => $expires->toIso8601String(), 'refresh_after_seconds' => 60];
        });

        Route::post('/dev/scanner/check-in', function (Request $request) {
            abort_unless(app()->environment('local') && config('services.member_scanner.enabled', false), 404);
            $data = $request->validate(['token' => ['required', 'string', 'max:500']]);
            $decoded = base64_decode(strtr($data['token'], '-_', '+/'), true);
            abort_unless($decoded && preg_match('/^(\d+)\.([A-Za-z0-9]+)\.(\d+)\.([a-f0-9]{64})$/', $decoded, $matches), 422, 'This pass could not be read.');
            [$unused, $id, $nonce, $timestamp, $signature] = $matches;
            $payload = $id.'.'.$nonce.'.'.$timestamp;
            abort_unless(hash_equals(hash_hmac('sha256', $payload, config('app.key')), $signature) && (int) $timestamp >= now()->timestamp, 422, 'This pass has expired or is invalid.');

            return DB::transaction(function () use ($id, $nonce) {
                $pass = DB::table('attendance_qr_tokens')->where('id', $id)->lockForUpdate()->first();
                abort_unless($pass && ! $pass->used_at && Carbon::parse($pass->expires_at)->isFuture() && hash_equals($pass->nonce_hash, hash('sha256', $nonce)), 422, 'This pass has expired or has already been used.');
                $member = User::find($pass->member_id);
                abort_unless($member && $member->role === 'member' && $member->branch_id === $pass->branch_id && DB::table('memberships')->where('member_id', $member->id)->where('branch_id', $pass->branch_id)->where('status', 'active')->whereDate('starts_on', '<=', today())->whereDate('expires_on', '>=', today())->exists(), 403, 'This membership cannot check in at this club.');
                DB::table('attendance_qr_tokens')->where('id', $pass->id)->update(['used_at' => now(), 'updated_at' => now()]);
                $attendanceId = DB::table('attendance_records')->insertGetId(['member_id' => $member->id, 'branch_id' => $pass->branch_id, 'result' => 'checked_in', 'checked_in_at' => now(), 'source' => 'member_qr', 'created_at' => now(), 'updated_at' => now()]);

                return ['result' => 'checked_in', 'attendance_id' => $attendanceId, 'member' => $member->member_code, 'branch_id' => $pass->branch_id];
            });
        });
    });
});

require __DIR__.'/trainer.php';
