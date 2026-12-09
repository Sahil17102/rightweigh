<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class SuperAdminApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_password_and_email_code_are_both_required_before_super_admin_dashboard_access(): void
    {
        $superAdmin = User::create(['name' => 'Test Super Admin', 'email' => 'super.test@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'super_admin', 'is_active' => true]);
        $browser = ['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/super-admin/login'];

        $this->withHeaders($browser)->postJson('/api/v1/super-admin/auth/login', ['login' => $superAdmin->email, 'password' => 'RightweighTest!2026'])
            ->assertOk()->assertJsonPath('challenge', true)->assertJsonPath('verification_email', $superAdmin->email);
        $this->getJson('/api/v1/super-admin/dashboard')->assertUnauthorized();

        $challenge = DB::table('super_admin_login_challenges')->where('user_id', $superAdmin->id)->first();
        $this->withHeaders($browser)->postJson('/api/v1/super-admin/auth/verify', ['login' => $superAdmin->email, 'code' => '000000'])->assertUnprocessable();
        $this->assertDatabaseHas('super_admin_login_challenges', ['id' => $challenge->id, 'attempts' => 1]);
        $developmentCode = $this->withHeaders($browser)->postJson('/api/v1/super-admin/auth/login', ['login' => $superAdmin->email, 'password' => 'RightweighTest!2026'])->json('development_code');
        $login = $this->withHeaders($browser)->postJson('/api/v1/super-admin/auth/verify', ['login' => $superAdmin->email, 'code' => $developmentCode])
            ->assertOk()->assertJsonPath('admin.id', $superAdmin->id)->assertJsonStructure(['token']);
        $this->withToken($login->json('token'))->getJson('/api/v1/super-admin/dashboard')->assertOk();
        $this->assertDatabaseHas('super_admin_audit_logs', ['actor_id' => $superAdmin->id, 'action' => 'super_admin.login']);
    }

    public function test_non_super_admin_cannot_read_organization_dashboard(): void
    {
        $member = User::create(['name' => 'Test Member', 'email' => 'member.test@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'member', 'is_active' => true]);

        $this->actingAs($member)->getJson('/api/v1/super-admin/dashboard')->assertForbidden();
    }

    public function test_dashboard_uses_shared_branch_membership_attendance_and_crm_records(): void
    {
        $superAdmin = User::create(['name' => 'Test Super Admin', 'email' => 'dashboard.admin@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'super_admin', 'is_active' => true]);
        $branch = DB::table('branches')->insertGetId(['name' => 'Central Test', 'code' => 'DASH-CENTRAL', 'timezone' => 'Asia/Kolkata', 'capacity' => 100, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $member = User::create(['name' => 'Active Member', 'email' => 'active.member@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'member', 'branch_id' => $branch, 'is_active' => true]);
        DB::table('memberships')->insert(['member_id' => $member->id, 'branch_id' => $branch, 'status' => 'active', 'starts_on' => today()->subDay(), 'expires_on' => today()->addDays(15), 'price_paise' => 0, 'currency' => 'INR', 'terms_snapshot' => '{}', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('attendance_records')->insert(['member_id' => $member->id, 'branch_id' => $branch, 'result' => 'checked_in', 'checked_in_at' => now(), 'source' => 'member_qr', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('crm_leads')->insert(['branch_id' => $branch, 'name' => 'Test lead', 'source' => 'website', 'stage' => 'new', 'created_at' => now(), 'updated_at' => now()]);

        $this->actingAs($superAdmin)->getJson('/api/v1/super-admin/dashboard')->assertOk()
            ->assertJsonPath('stats.branches', 1)->assertJsonPath('stats.active_members', 1)
            ->assertJsonPath('stats.check_ins_today', 1)->assertJsonPath('stats.leads', 1)
            ->assertJsonPath('stats.current_occupancy.capacity', 100)
            ->assertJsonPath('stats.finance_available', false)->assertJsonPath('stats.revenue_paise', null);
    }

    public function test_branch_creation_persists_settings_and_appends_audit_record(): void
    {
        $superAdmin = User::create(['name' => 'Test Super Admin', 'email' => 'branch.admin@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'super_admin', 'is_active' => true]);

        $response = $this->actingAs($superAdmin)->postJson('/api/v1/super-admin/branches', [
            'name' => 'Riverside Club', 'code' => 'RIVER-SIDE', 'timezone' => 'Asia/Kolkata',
            'contact_email' => 'riverside@rightweigh.local', 'capacity' => 180,
        ]);

        $response->assertCreated()->assertJsonPath('name', 'Riverside Club')->assertJsonPath('capacity', 180);
        $this->assertDatabaseHas('branches', ['code' => 'RIVER-SIDE', 'is_active' => true, 'capacity' => 180]);
        $this->assertDatabaseHas('super_admin_audit_logs', ['actor_id' => $superAdmin->id, 'action' => 'branch.created', 'subject_type' => 'branch']);
    }

    public function test_super_admin_can_provision_branch_scoped_reception_access(): void
    {
        $superAdmin = User::create(['name' => 'Test Super Admin', 'email' => 'provision.admin@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'super_admin', 'is_active' => true]);
        $branch = DB::table('branches')->insertGetId(['name' => 'Central Test', 'code' => 'PROVISION-CENTRAL', 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);

        $response = $this->actingAs($superAdmin)->postJson('/api/v1/super-admin/admins', [
            'name' => 'Reception Demo', 'email' => 'reception.test@rightweigh.local', 'password' => 'ReceptionTest!2026',
            'branch_id' => $branch, 'subrole' => 'reception',
        ]);

        $response->assertCreated()->assertJsonPath('subrole', 'reception')->assertJsonFragment(['dashboard.read']);
        $createdUser = User::where('email', 'reception.test@rightweigh.local')->firstOrFail();
        $this->assertDatabaseHas('branch_admin_accesses', ['user_id' => $createdUser->id, 'branch_id' => $branch, 'subrole' => 'reception', 'is_active' => true]);
        $this->assertDatabaseHas('super_admin_audit_logs', ['actor_id' => $superAdmin->id, 'action' => 'branch_admin.created', 'subject_id' => $createdUser->id]);
    }

    public function test_organization_profile_updates_shared_settings_and_records_audit(): void
    {
        $superAdmin = User::create(['name' => 'Test Super Admin', 'email' => 'org.admin@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'super_admin', 'is_active' => true]);

        $response = $this->actingAs($superAdmin)->patchJson('/api/v1/super-admin/organization', [
            'name' => 'Rightweigh Movement Club', 'legal_name' => 'Rightweigh Movement Club Private Limited',
            'currency' => 'INR', 'timezone' => 'Asia/Kolkata', 'language' => 'en-IN',
            'financial_year_start' => '04-01', 'invoice_prefix' => 'RW',
        ]);

        $response->assertOk()->assertJsonPath('name', 'Rightweigh Movement Club');
        $this->assertDatabaseHas('organization_profiles', ['profile_key' => 'default', 'name' => 'Rightweigh Movement Club', 'currency' => 'INR']);
        $this->assertDatabaseHas('super_admin_audit_logs', ['actor_id' => $superAdmin->id, 'action' => 'organization.updated']);
    }

    public function test_branch_deactivation_records_impact_and_preserves_membership_history(): void
    {
        $superAdmin = User::create(['name' => 'Test Super Admin', 'email' => 'deactivate.admin@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'super_admin', 'is_active' => true]);
        $branch = DB::table('branches')->insertGetId(['name' => 'North Test', 'code' => 'NORTH-TEST', 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $member = User::create(['name' => 'Current Member', 'email' => 'current.member@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'member', 'branch_id' => $branch, 'is_active' => true]);
        $membership = DB::table('memberships')->insertGetId(['member_id' => $member->id, 'branch_id' => $branch, 'status' => 'active', 'starts_on' => today(), 'expires_on' => today()->addDays(30), 'price_paise' => 0, 'currency' => 'INR', 'terms_snapshot' => '{}', 'created_at' => now(), 'updated_at' => now()]);

        $response = $this->actingAs($superAdmin)->patchJson("/api/v1/super-admin/branches/{$branch}/status", ['is_active' => false, 'reason' => 'Temporary closure for repairs.', 'confirm_impact' => true]);

        $response->assertOk()->assertJsonPath('impact.active_memberships', 1)->assertJsonPath('historical_records_preserved', true);
        $this->assertDatabaseHas('branches', ['id' => $branch, 'is_active' => false]);
        $this->assertDatabaseHas('memberships', ['id' => $membership, 'status' => 'active']);
        $this->assertDatabaseHas('super_admin_audit_logs', ['actor_id' => $superAdmin->id, 'action' => 'branch.deactivated', 'branch_id' => $branch]);
    }

    public function test_user_suspension_revokes_sessions_and_prevents_further_protected_access(): void
    {
        $superAdmin = User::create(['name' => 'Test Super Admin', 'email' => 'suspend.admin@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'super_admin', 'is_active' => true]);
        $branch = DB::table('branches')->insertGetId(['name' => 'Central Test', 'code' => 'SUSPEND-CENTRAL', 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $member = User::create(['name' => 'Suspended Member', 'email' => 'suspended.member@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'member', 'branch_id' => $branch, 'is_active' => true]);
        $token = $member->createToken('test-device');
        DB::table('sessions')->insert(['id' => 'suspended-member-session', 'user_id' => $member->id, 'ip_address' => '127.0.0.1', 'user_agent' => 'test', 'payload' => '', 'last_activity' => now()->timestamp]);

        $this->actingAs($superAdmin)->patchJson("/api/v1/super-admin/users/{$member->id}/status", ['is_active' => false, 'reason' => 'Account review requested.'])->assertOk()->assertJsonPath('is_active', false);

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token->accessToken->id]);
        $this->assertDatabaseMissing('sessions', ['id' => 'suspended-member-session']);
        $this->assertDatabaseHas('users', ['id' => $member->id, 'is_active' => false]);
        $member->refresh();
        $this->actingAs($member)->getJson('/api/v1/member/dashboard')->assertForbidden();
    }

    public function test_last_active_super_admin_cannot_be_suspended(): void
    {
        $superAdmin = User::create(['name' => 'Last Super Admin', 'email' => 'last.admin@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'super_admin', 'is_active' => true]);

        $this->actingAs($superAdmin)->patchJson("/api/v1/super-admin/users/{$superAdmin->id}/status", ['is_active' => false, 'reason' => 'Routine access review.'])->assertConflict();
        $this->assertDatabaseHas('users', ['id' => $superAdmin->id, 'is_active' => true]);
    }
}
