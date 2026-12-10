<?php

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;

Route::prefix('v1/trainer')->group(function () {
    Route::middleware('throttle:6,1')->post('/auth/login', function (Request $request) {
        $data = $request->validate(['login' => ['required', 'string', 'max:190'], 'password' => ['required', 'string']]);
        $login = trim($data['login']);
        $user = filter_var($login, FILTER_VALIDATE_EMAIL)
            ? User::whereRaw('LOWER(email) = ?', [mb_strtolower($login)])->first()
            : User::where('phone', preg_replace('/[^+\d]/', '', $login))->first();
        $profile = $user ? DB::table('trainer_profiles')->where('user_id', $user->id)->first() : null;
        if (! $user || $user->role !== 'trainer' || ! $user->is_active || ! $profile || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['login' => 'Those trainer details could not be verified.']);
        }
        return ['trainer' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'branch_id' => $profile->branch_id, 'job_title' => $profile->job_title], 'token' => $user->createToken('Rightweigh trainer web', ['trainer'], now()->addDays(7))->plainTextToken];
    });

    Route::middleware(['auth:sanctum', 'active.account', 'throttle:90,1'])->group(function () {
        $trainer = function (Request $request): array {
            $user = $request->user();
            abort_unless($user && $user->role === 'trainer', 403, 'An authorized trainer account is required.');
            $profile = DB::table('trainer_profiles')->where('user_id', $user->id)->first();
            abort_unless($profile, 403, 'An active trainer profile is required.');

            return [$user, $profile];
        };
        $assignedMember = function (int $trainerId, int $memberId, int $branchId): User {
            $assignment = DB::table('trainer_client_assignments')->where('trainer_id', $trainerId)->where('member_id', $memberId)->where('branch_id', $branchId)->where('status', 'active')->exists();
            abort_unless($assignment, 404, 'This client is not assigned to your trainer account.');

            return User::whereKey($memberId)->where('role', 'member')->where('branch_id', $branchId)->firstOrFail();
        };

        Route::get('/me', function (Request $request) use ($trainer) {
            [$user, $profile] = $trainer($request);

            return ['id' => $user->id, 'name' => $user->name, 'email' => $user->email, 'branch_id' => $profile->branch_id, 'branch_name' => DB::table('branches')->where('id', $profile->branch_id)->value('name'), 'job_title' => $profile->job_title, 'specialization' => $profile->specialization, 'availability_status' => $profile->availability_status];
        });
        Route::patch('/account', function (Request $request) use ($trainer) {
            [$user] = $trainer($request);
            $data = $request->validate(['current_password' => ['required', 'string', 'max:250'], 'new_password' => ['required', 'string', 'min:10', 'max:250', 'confirmed']]);
            abort_unless(Hash::check($data['current_password'], $user->password), 422, 'The current password is incorrect.');
            User::whereKey($user->id)->update(['password' => Hash::make($data['new_password']), 'updated_at' => now()]);
            return ['message' => 'Password updated successfully.'];
        });
        Route::post('/auth/logout', function (Request $request) use ($trainer) {
            $trainer($request);
            $request->user()->currentAccessToken()?->delete();

            return response()->noContent();
        });
        Route::get('/dashboard', function (Request $request) use ($trainer) {
            [$user, $profile] = $trainer($request);
            $assignments = DB::table('trainer_client_assignments as a')->join('users as m', 'm.id', '=', 'a.member_id')->where('a.trainer_id', $user->id)->where('a.branch_id', $profile->branch_id)->where('a.status', 'active')->select('a.member_id', 'm.member_code', 'm.name', 'm.email', 'a.started_at')->orderBy('m.name')->get();
            $memberIds = $assignments->pluck('member_id');
            $tasks = DB::table('trainer_tasks')->where('trainer_id', $user->id)->where('status', 'open')->orderByRaw('due_on is null')->orderBy('due_on')->limit(8)->get();
            $plans = DB::table('trainer_workout_plans')->where('trainer_id', $user->id)->whereIn('member_id', $memberIds)->orderByDesc('updated_at')->limit(8)->get();
            $assessmentCount = DB::table('trainer_assessments')->where('trainer_id', $user->id)->whereIn('member_id', $memberIds)->where('status', 'draft')->count();

            return ['trainer' => ['id' => $user->id, 'name' => $user->name, 'branch' => DB::table('branches')->where('id', $profile->branch_id)->value('name'), 'job_title' => $profile->job_title, 'availability_status' => $profile->availability_status], 'stats' => ['active_clients' => $assignments->count(), 'open_tasks' => $tasks->count(), 'draft_assessments' => $assessmentCount, 'active_plans' => $plans->where('status', 'active')->count()], 'clients' => $assignments, 'tasks' => $tasks, 'plans' => $plans];
        });
        Route::get('/clients', function (Request $request) use ($trainer) {
            [$user, $profile] = $trainer($request);

            return DB::table('trainer_client_assignments as a')->join('users as m', 'm.id', '=', 'a.member_id')->leftJoin('branches as b', 'b.id', '=', 'a.branch_id')->where('a.trainer_id', $user->id)->where('a.branch_id', $profile->branch_id)->where('a.status', 'active')->select('m.id', 'm.member_code', 'm.name', 'm.email', 'b.name as branch_name', 'a.started_at')->orderBy('m.name')->paginate(20);
        });
        Route::get('/messages', function (Request $request) use ($trainer) {
            [$user, $profile] = $trainer($request);
            return DB::table('branch_support_tickets as t')->join('trainer_client_assignments as a', function ($join) use ($user, $profile) {
                $join->on('a.member_id', '=', 't.requester_id')->where('a.trainer_id', $user->id)->where('a.branch_id', $profile->branch_id)->where('a.status', 'active');
            })->join('users as m', 'm.id', '=', 't.requester_id')->where('t.branch_id', $profile->branch_id)->orderByDesc('t.created_at')->limit(50)->get(['t.id', 't.subject', 't.description', 't.trainer_reply', 't.trainer_replied_at', 't.attachment_name', 't.attachment_path', 't.status', 't.created_at', 'm.name as member_name', 'm.email as member_email']);
        });
        Route::post('/messages/{ticket}/reply', function (Request $request, int $ticket) use ($trainer) {
            [$user, $profile] = $trainer($request);
            $data = $request->validate(['reply' => ['required', 'string', 'min:1', 'max:4000']]);
            $ticketRow = DB::table('branch_support_tickets as t')->join('trainer_client_assignments as a', function ($join) use ($user, $profile) {
                $join->on('a.member_id', '=', 't.requester_id')->where('a.trainer_id', $user->id)->where('a.branch_id', $profile->branch_id)->where('a.status', 'active');
            })->where('t.id', $ticket)->where('t.branch_id', $profile->branch_id)->first('t.id');
            abort_unless($ticketRow, 404);
            DB::table('branch_support_tickets')->where('id', $ticket)->update(['trainer_reply' => $data['reply'], 'trainer_replied_at' => now(), 'trainer_reply_by' => $user->id, 'status' => 'answered', 'updated_at' => now()]);
            return DB::table('branch_support_tickets')->where('id', $ticket)->first();
        });
        Route::get('/nutrition-items', function (Request $request) use ($trainer) {
            [, $profile] = $trainer($request);
            return DB::table('nutrition_items')->where('branch_id', $profile->branch_id)->where('is_published', true)->orderBy('category')->orderBy('name')->get();
        });
        Route::post('/nutrition-items', function (Request $request) use ($trainer) {
            [, $profile] = $trainer($request);
            $data = $request->validate(['name' => ['required','string','max:140'], 'category' => ['required','string','max:80'], 'calories' => ['required','integer','min:0','max:10000'], 'protein_g' => ['required','numeric','min:0','max:1000'], 'carbs_g' => ['required','numeric','min:0','max:1000'], 'fat_g' => ['required','numeric','min:0','max:1000'], 'notes' => ['nullable','string','max:1000']]);
            $id = DB::table('nutrition_items')->insertGetId([...$data, 'branch_id' => $profile->branch_id, 'is_published' => true, 'created_at' => now(), 'updated_at' => now()]);
            return response()->json(DB::table('nutrition_items')->find($id), 201);
        });
        Route::patch('/nutrition-items/{item}', function (Request $request, int $item) use ($trainer) {
            [, $profile] = $trainer($request);
            $data = $request->validate(['name' => ['required','string','max:140'], 'category' => ['required','string','max:80'], 'calories' => ['required','integer','min:0','max:10000'], 'protein_g' => ['required','numeric','min:0','max:1000'], 'carbs_g' => ['required','numeric','min:0','max:1000'], 'fat_g' => ['required','numeric','min:0','max:1000'], 'notes' => ['nullable','string','max:1000']]);
            $updated = DB::table('nutrition_items')->where('id', $item)->where('branch_id', $profile->branch_id)->update([...$data, 'updated_at' => now()]);
            abort_unless($updated, 404);
            return DB::table('nutrition_items')->find($item);
        });
        Route::delete('/nutrition-items/{item}', function (Request $request, int $item) use ($trainer) {
            [, $profile] = $trainer($request);
            $deleted = DB::table('nutrition_items')->where('id', $item)->where('branch_id', $profile->branch_id)->delete();
            abort_unless($deleted, 404);
            return response()->noContent();
        });
        Route::get('/exercises', function (Request $request) use ($trainer) {
            $trainer($request);

            return DB::table('trainer_exercises')->where('is_published', true)->orderBy('muscle_group')->orderBy('name')->get(['id', 'name', 'muscle_group', 'equipment', 'difficulty', 'instructions']);
        });
        Route::post('/exercises', function (Request $request) use ($trainer) {
            $trainer($request);
            $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:140'], 'muscle_group' => ['required', 'string', 'max:80'], 'equipment' => ['required', 'string', 'max:100'], 'difficulty' => ['required', 'in:beginner,intermediate,advanced'], 'instructions' => ['required', 'string', 'max:2000']]);
            $id = DB::table('trainer_exercises')->insertGetId([...$data, 'is_published' => true, 'created_at' => now(), 'updated_at' => now()]);
            return response()->json(DB::table('trainer_exercises')->find($id), 201);
        });
        Route::post('/clients/{member}/assessments', function (Request $request, int $member) use ($trainer, $assignedMember) {
            [$user, $profile] = $trainer($request);
            $client = $assignedMember($user->id, $member, $profile->branch_id);
            $data = $request->validate(['status' => ['required', 'in:draft,submitted'], 'answers' => ['required', 'array'], 'answers.goal' => ['nullable', 'string', 'max:500'], 'answers.experience' => ['nullable', 'string', 'max:120'], 'answers.days_per_week' => ['nullable', 'integer', 'min:1', 'max:7'], 'answers.equipment' => ['nullable', 'string', 'max:500'], 'answers.limitations' => ['nullable', 'string', 'max:1000'], 'safety_note' => ['nullable', 'string', 'max:1000']]);
            if (! empty($data['answers']['limitations']) && ! $client->health_consent_at) {
                throw ValidationException::withMessages(['answers.limitations' => 'The member has not consented to health information being recorded.']);
            }
            $id = DB::table('trainer_assessments')->insertGetId(['trainer_id' => $user->id, 'member_id' => $client->id, 'status' => $data['status'], 'answers' => json_encode($data['answers']), 'safety_note' => $data['safety_note'] ?? null, 'submitted_at' => $data['status'] === 'submitted' ? now() : null, 'created_at' => now(), 'updated_at' => now()]);

            return response()->json(DB::table('trainer_assessments')->where('id', $id)->first(), 201);
        });
        Route::get('/tasks', function (Request $request) use ($trainer) {
            [$user] = $trainer($request);

            return DB::table('trainer_tasks')->where('trainer_id', $user->id)->orderByRaw("case status when 'open' then 0 else 1 end")->orderBy('due_on')->paginate(30);
        });
        Route::post('/tasks', function (Request $request) use ($trainer, $assignedMember) {
            [$user, $profile] = $trainer($request);
            $data = $request->validate(['member_id' => ['nullable', 'integer'], 'title' => ['required', 'string', 'min:2', 'max:180'], 'description' => ['nullable', 'string', 'max:1500'], 'priority' => ['required', 'in:low,normal,high'], 'due_on' => ['nullable', 'date', 'after_or_equal:today']]);
            if (! empty($data['member_id'])) {
                $assignedMember($user->id, (int) $data['member_id'], $profile->branch_id);
            }
            $id = DB::table('trainer_tasks')->insertGetId(['trainer_id' => $user->id, 'member_id' => $data['member_id'] ?? null, 'title' => $data['title'], 'description' => $data['description'] ?? null, 'priority' => $data['priority'], 'due_on' => $data['due_on'] ?? null, 'created_at' => now(), 'updated_at' => now()]);

            return response()->json(DB::table('trainer_tasks')->where('id', $id)->first(), 201);
        });
        Route::patch('/tasks/{task}', function (Request $request, int $task) use ($trainer) {
            [$user] = $trainer($request);
            $data = $request->validate(['status' => ['required', 'in:open,completed']]);
            $updated = DB::table('trainer_tasks')->where('id', $task)->where('trainer_id', $user->id)->update(['status' => $data['status'], 'completed_at' => $data['status'] === 'completed' ? now() : null, 'updated_at' => now()]);
            abort_unless($updated, 404);

            return DB::table('trainer_tasks')->where('id', $task)->first();
        });
        Route::get('/workouts', function (Request $request) use ($trainer) {
            [$user] = $trainer($request);

            return DB::table('trainer_workout_plans as p')->join('users as m', 'm.id', '=', 'p.member_id')->where('p.trainer_id', $user->id)->select('p.*', 'm.name as member_name', 'm.member_code')->orderByDesc('p.updated_at')->paginate(30);
        });
        Route::post('/workouts', function (Request $request) use ($trainer, $assignedMember) {
            [$user, $profile] = $trainer($request);
            $data = $request->validate(['member_id' => ['required', 'integer'], 'title' => ['required', 'string', 'min:2', 'max:140'], 'description' => ['nullable', 'string', 'max:1500'], 'schedule' => ['required', 'array', 'min:1', 'max:7'], 'schedule.*' => ['required', 'string', 'max:20'], 'exercises' => ['required', 'array', 'min:1', 'max:50'], 'exercises.*.exercise_id' => ['required', 'integer', 'exists:trainer_exercises,id'], 'exercises.*.day' => ['nullable', 'string', 'max:20'], 'exercises.*.sets' => ['required', 'integer', 'min:1', 'max:20'], 'exercises.*.reps' => ['required', 'integer', 'min:1', 'max:200'], 'exercises.*.rest_seconds' => ['required', 'integer', 'min:0', 'max:900'], 'exercises.*.notes' => ['nullable', 'string', 'max:500']]);
            $client = $assignedMember($user->id, (int) $data['member_id'], $profile->branch_id);
            $exerciseIds = collect($data['exercises'])->pluck('exercise_id')->unique();
            abort_unless(DB::table('trainer_exercises')->whereIn('id', $exerciseIds)->where('is_published', true)->count() === $exerciseIds->count(), 422, 'A selected exercise is not published.');
            $id = DB::table('trainer_workout_plans')->insertGetId(['trainer_id' => $user->id, 'member_id' => $client->id, 'title' => $data['title'], 'description' => $data['description'] ?? null, 'status' => 'draft', 'version' => 1, 'schedule' => json_encode($data['schedule']), 'exercises' => json_encode($data['exercises']), 'created_at' => now(), 'updated_at' => now()]);

            return response()->json(DB::table('trainer_workout_plans')->where('id', $id)->first(), 201);
        });
        Route::post('/workouts/{plan}/assign', function (Request $request, int $plan) use ($trainer, $assignedMember) {
            [$user, $profile] = $trainer($request);
            $workout = DB::table('trainer_workout_plans')->where('id', $plan)->where('trainer_id', $user->id)->first();
            abort_unless($workout, 404);
            $assignedMember($user->id, $workout->member_id, $profile->branch_id);
            $assessment = DB::table('trainer_assessments')->where('trainer_id', $user->id)->where('member_id', $workout->member_id)->whereNotNull('safety_note')->where('safety_note', '<>', '')->latest('id')->first();
            abort_if($assessment, 422, 'A safety review is required before assigning a workout plan.');
            abort_unless($workout->status === 'draft', 422, 'Only a draft plan can be assigned.');
            DB::table('trainer_workout_plans')->where('id', $plan)->update(['status' => 'active', 'assigned_at' => now(), 'updated_at' => now()]);

            return DB::table('trainer_workout_plans')->where('id', $plan)->first();
        });
        Route::patch('/workouts/{plan}', function (Request $request, int $plan) use ($trainer, $assignedMember) {
            [$user, $profile] = $trainer($request);
            $workout = DB::table('trainer_workout_plans')->where('id', $plan)->where('trainer_id', $user->id)->first();
            abort_unless($workout, 404);
            abort_if($workout->status === 'active', 422, 'Assigned plans are locked. Create a new version to change it.');
            $data = $request->validate(['member_id' => ['required', 'integer'], 'title' => ['required', 'string', 'min:2', 'max:140'], 'description' => ['nullable', 'string', 'max:1500'], 'schedule' => ['required', 'array', 'min:1', 'max:7'], 'schedule.*' => ['required', 'string', 'max:20'], 'exercises' => ['required', 'array', 'min:1', 'max:50'], 'exercises.*.exercise_id' => ['required', 'integer', 'exists:trainer_exercises,id'], 'exercises.*.day' => ['nullable', 'string', 'max:20'], 'exercises.*.sets' => ['required', 'integer', 'min:1', 'max:20'], 'exercises.*.reps' => ['required', 'integer', 'min:1', 'max:200'], 'exercises.*.rest_seconds' => ['required', 'integer', 'min:0', 'max:900'], 'exercises.*.notes' => ['nullable', 'string', 'max:500']]);
            $client = $assignedMember($user->id, (int) $data['member_id'], $profile->branch_id);
            $exerciseIds = collect($data['exercises'])->pluck('exercise_id')->unique();
            abort_unless(DB::table('trainer_exercises')->whereIn('id', $exerciseIds)->where('is_published', true)->count() === $exerciseIds->count(), 422, 'A selected exercise is not published.');
            DB::table('trainer_workout_plans')->where('id', $plan)->update(['member_id' => $client->id, 'title' => $data['title'], 'description' => $data['description'] ?? null, 'schedule' => json_encode($data['schedule']), 'exercises' => json_encode($data['exercises']), 'version' => DB::raw('version + 1'), 'updated_at' => now()]);
            return DB::table('trainer_workout_plans')->where('id', $plan)->first();
        });
        Route::delete('/workouts/{plan}', function (Request $request, int $plan) use ($trainer) {
            [$user] = $trainer($request);
            $workout = DB::table('trainer_workout_plans')->where('id', $plan)->where('trainer_id', $user->id)->first();
            abort_unless($workout, 404);
            abort_if($workout->status === 'active', 422, 'Assigned plans cannot be deleted.');
            DB::table('trainer_workout_plans')->where('id', $plan)->delete();
            return response()->noContent();
        });
    });
});
