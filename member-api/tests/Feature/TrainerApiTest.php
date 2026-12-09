<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class TrainerApiTest extends TestCase
{
    use RefreshDatabase;

    private function setupCoach(): array
    {
        $branch = DB::table('branches')->insertGetId(['name' => 'Central Test Club', 'code' => 'CENTRAL-TEST', 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $trainer = User::create(['branch_id' => $branch, 'name' => 'Priya Coach', 'email' => 'priya@example.test', 'phone' => '+919900000001', 'password' => 'SafePass!234', 'role' => 'trainer']);
        $member = User::create(['branch_id' => $branch, 'name' => 'Maya Member', 'email' => 'maya@example.test', 'phone' => '+919900000002', 'password' => 'SafePass!234', 'role' => 'member', 'member_code' => 'RW-MAYA-TEST']);
        $other = User::create(['branch_id' => $branch, 'name' => 'Unaffiliated Member', 'email' => 'other@example.test', 'phone' => '+919900000003', 'password' => 'SafePass!234', 'role' => 'member', 'member_code' => 'RW-OTHER-TEST']);
        DB::table('trainer_profiles')->insert(['user_id' => $trainer->id, 'branch_id' => $branch, 'job_title' => 'Coach', 'availability_status' => 'available', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('trainer_client_assignments')->insert(['trainer_id' => $trainer->id, 'member_id' => $member->id, 'branch_id' => $branch, 'status' => 'active', 'started_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        $exercise = DB::table('trainer_exercises')->insertGetId(['name' => 'Goblet squat', 'muscle_group' => 'Legs', 'equipment' => 'Dumbbell', 'difficulty' => 'beginner', 'instructions' => 'Move with control.', 'is_published' => true, 'created_at' => now(), 'updated_at' => now()]);

        return [$trainer, $member, $other, $exercise];
    }

    public function test_trainer_login_rejects_member_accounts_and_accepts_authorized_trainer(): void
    {
        [$trainer, $member] = $this->setupCoach();
        $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/v1/trainer/auth/login', ['login' => $member->email, 'password' => 'SafePass!234'])->assertUnprocessable();
        $login = $this->withHeader('Origin', 'http://localhost:5173')->postJson('/api/v1/trainer/auth/login', ['login' => $trainer->email, 'password' => 'SafePass!234'])->assertOk()->assertJsonPath('trainer.name', 'Priya Coach')->assertJsonStructure(['token']);
        $this->withToken($login->json('token'))->getJson('/api/v1/trainer/me')->assertOk()->assertJsonPath('name', 'Priya Coach');
    }

    public function test_clients_and_workout_operations_are_restricted_to_active_assignments(): void
    {
        [$trainer, $member, $other, $exercise] = $this->setupCoach();
        $this->actingAs($trainer)->getJson('/api/v1/trainer/dashboard')->assertOk()->assertJsonPath('stats.active_clients', 1);
        $this->actingAs($trainer)->postJson("/api/v1/trainer/clients/{$other->id}/assessments", ['status' => 'submitted', 'answers' => ['goal' => 'Move more']])->assertNotFound();
        $response = $this->actingAs($trainer)->postJson('/api/v1/trainer/workouts', ['member_id' => $member->id, 'title' => 'Getting started', 'schedule' => ['Monday'], 'exercises' => [['exercise_id' => $exercise, 'sets' => 3, 'reps' => 10, 'rest_seconds' => 60]]]);
        $response->assertCreated()->assertJsonPath('status', 'draft');
        $this->postJson('/api/v1/trainer/workouts/'.$response->json('id').'/assign')->assertOk()->assertJsonPath('status', 'active');
        $this->actingAs($member)->getJson('/api/v1/trainer/dashboard')->assertForbidden();
        $this->actingAs($member)->getJson('/api/v1/member/dashboard')->assertOk()->assertJsonPath('active_workout_plan.title', 'Getting started');
        $session = $this->postJson('/api/v1/member/workouts', ['plan_name' => 'Getting started'])->assertCreated()->json('id');
        $this->patchJson('/api/v1/member/workouts/'.$session, ['performance_log' => [['exercise' => 'Goblet squat', 'sets' => [['reps' => 10]]]]])->assertOk()->assertJsonPath('status', 'completed');
        $this->actingAs($other)->getJson('/api/v1/member/dashboard')->assertOk()->assertJsonPath('active_workout_plan', null);
    }

    public function test_member_cannot_record_private_limitation_without_consent(): void
    {
        [$trainer, $member] = $this->setupCoach();
        $this->actingAs($trainer)->postJson("/api/v1/trainer/clients/{$member->id}/assessments", ['status' => 'submitted', 'answers' => ['goal' => 'Move well', 'limitations' => 'Knee pain']])->assertUnprocessable();
    }
}
