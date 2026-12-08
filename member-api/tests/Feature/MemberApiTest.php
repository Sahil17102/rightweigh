<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class MemberApiTest extends TestCase
{
    use RefreshDatabase;

    private function branch(): int
    {
        return (int) DB::table('branches')->insertGetId(['name' => 'Test Club', 'code' => 'TEST', 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
    }

    public function test_registration_requires_privacy_and_terms_but_keeps_wellness_consents_separate(): void
    {
        app()->detectEnvironment(fn () => 'local');
        $branch = $this->branch();
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Asha Member', 'email' => 'ASHA@example.test', 'phone' => '+91 90000 00000',
            'password' => 'SafePass!234', 'password_confirmation' => 'SafePass!234', 'branch_id' => $branch,
            'terms_accepted' => true, 'privacy_accepted' => true,
        ]);
        $response->assertCreated()->assertJsonStructure(['message', 'member_id', 'development_code']);
        $code = $response->json('development_code');
        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
        $resend = $this->postJson('/api/v1/auth/verification-code', ['email' => 'asha@example.test']);
        $resend->assertOk()->assertJsonStructure(['message', 'development_code']);
        $code = $resend->json('development_code');
        $this->assertMatchesRegularExpression('/^\d{6}$/', $code);
        $user = User::firstOrFail();
        $this->assertSame('asha@example.test', $user->email);
        $this->assertNull($user->health_consent_at);
        $this->assertNull($user->ai_consent_at);
        $this->assertNotNull($user->terms_accepted_at);
        $this->postJson('/api/v1/auth/verify-email', ['email' => 'asha@example.test', 'code' => $code])->assertOk();
        $this->assertNotNull($user->fresh()->email_verified_at);
    }

    public function test_development_otp_is_not_returned_outside_local_environment(): void
    {
        \Illuminate\Support\Facades\Mail::fake();
        $branch = $this->branch();
        app()->detectEnvironment(fn () => 'production');
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Prod Member', 'email' => 'prod@example.test', 'phone' => '+91 90000 00008',
            'password' => 'SafePass!234', 'password_confirmation' => 'SafePass!234', 'branch_id' => $branch,
            'terms_accepted' => true, 'privacy_accepted' => true,
        ]);
        $response->assertCreated()->assertJsonMissingPath('development_code');
    }

    public function test_member_dashboard_and_hydration_are_limited_to_the_authenticated_member(): void
    {
        $branch = $this->branch();
        $member = User::create(['branch_id' => $branch, 'name' => 'Member One', 'email' => 'one@example.test', 'phone' => '+919000000001', 'password' => 'SafePass!234', 'role' => 'member', 'member_code' => 'RW-TEST-001']);
        $other = User::create(['branch_id' => $branch, 'name' => 'Member Two', 'email' => 'two@example.test', 'phone' => '+919000000002', 'password' => 'SafePass!234', 'role' => 'member', 'member_code' => 'RW-TEST-002']);
        DB::table('hydration_entries')->insert(['member_id' => $other->id, 'branch_id' => $branch, 'millilitres' => 900, 'logged_at' => now(), 'created_at' => now(), 'updated_at' => now()]);
        $token = $member->createToken('test')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer '.$token)->getJson('/api/v1/member/dashboard')
            ->assertOk()->assertJsonPath('member.id', 'RW-TEST-001')->assertJsonPath('hydration_ml_today', 0);

        $this->withHeader('Authorization', 'Bearer '.$token)->postJson('/api/v1/member/hydration', ['millilitres' => 400])->assertCreated();
        $this->assertSame(900, DB::table('hydration_entries')->where('member_id', $other->id)->sum('millilitres'));
        $this->assertSame(400, DB::table('hydration_entries')->where('member_id', $member->id)->sum('millilitres'));
    }

    public function test_a_member_cannot_read_the_dashboard_without_a_sanctum_session(): void
    {
        $this->getJson('/api/v1/member/dashboard')->assertUnauthorized();
    }

    public function test_unauthenticated_api_requests_without_json_headers_still_return_401_not_a_missing_login_route_error(): void
    {
        $this->get('/api/v1/me')->assertUnauthorized()->assertJson(['message' => 'Unauthenticated.']);
    }

    public function test_membership_and_attendance_lists_are_scoped_to_the_signed_in_member_and_branch(): void
    {
        $branch = $this->branch();
        $otherBranch = (int) DB::table('branches')->insertGetId(['name' => 'Other Club', 'code' => 'OTHER', 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $member = User::create(['branch_id' => $branch, 'name' => 'Member One', 'email' => 'one@example.test', 'phone' => '+919000000001', 'password' => 'SafePass!234', 'role' => 'member', 'member_code' => 'RW-TEST-001']);
        $other = User::create(['branch_id' => $otherBranch, 'name' => 'Member Two', 'email' => 'two@example.test', 'phone' => '+919000000002', 'password' => 'SafePass!234', 'role' => 'member', 'member_code' => 'RW-TEST-002']);
        $plan = DB::table('membership_plans')->insertGetId(['name' => 'Test plan', 'validity_days' => 30, 'price_paise' => 10000, 'currency' => 'INR', 'terms_snapshot' => '{}', 'created_at' => now(), 'updated_at' => now()]);
        foreach ([[$member, $branch], [$other, $otherBranch]] as [$owner, $ownerBranch]) {
            DB::table('memberships')->insert(['member_id' => $owner->id, 'branch_id' => $ownerBranch, 'membership_plan_id' => $plan, 'status' => 'active', 'starts_on' => today(), 'expires_on' => today()->addDays(30), 'price_paise' => 10000, 'currency' => 'INR', 'terms_snapshot' => '{}', 'created_at' => now(), 'updated_at' => now()]);
            DB::table('attendance_records')->insert(['member_id' => $owner->id, 'branch_id' => $ownerBranch, 'result' => 'checked_in', 'checked_in_at' => now(), 'source' => 'member_qr', 'created_at' => now(), 'updated_at' => now()]);
        }
        $token = $member->createToken('test')->plainTextToken;
        $this->withHeader('Authorization', 'Bearer '.$token)->getJson('/api/v1/member/memberships')->assertOk()->assertJsonCount(1)->assertJsonPath('0.plan_name', 'Test plan');
        $this->withHeader('Authorization', 'Bearer '.$token)->getJson('/api/v1/member/attendance')->assertOk()->assertJsonCount(1);
    }

    public function test_verified_member_can_sign_in_through_a_first_party_session_without_a_bearer_token(): void
    {
        $branch = $this->branch();
        User::create(['branch_id' => $branch, 'name' => 'Verified Member', 'email' => 'verified@example.test', 'phone' => '+919000000003', 'password' => 'SafePass!234', 'role' => 'member', 'member_code' => 'RW-TEST-003', 'email_verified_at' => now()]);
        $origin = $this->withHeader('Origin', 'http://localhost:5173')->withHeader('Referer', 'http://localhost:5173/member');
        $origin->postJson('/api/v1/auth/login', ['login' => 'verified@example.test', 'password' => 'SafePass!234'])
            ->assertOk()->assertJsonPath('member.id', 'RW-TEST-003')->assertJsonMissingPath('token');
        $this->withHeader('Origin', 'http://localhost:5173')->withHeader('Referer', 'http://localhost:5173/member')
            ->getJson('/api/v1/me')->assertOk()->assertJsonPath('id', 'RW-TEST-003');
    }
}
