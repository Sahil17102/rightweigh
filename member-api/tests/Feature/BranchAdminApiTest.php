<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class BranchAdminApiTest extends TestCase
{
    use RefreshDatabase;

    private int $branchA;

    private int $branchB;

    private User $adminA;

    private User $adminB;

    protected function setUp(): void
    {
        parent::setUp();
        $this->branchA = DB::table('branches')->insertGetId(['name' => 'Central Test', 'code' => 'TEST-CENTRAL', 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $this->branchB = DB::table('branches')->insertGetId(['name' => 'North Test', 'code' => 'TEST-NORTH', 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $this->adminA = $this->makeAdmin('central.test@rightweigh.local', $this->branchA);
        $this->adminB = $this->makeAdmin('north.test@rightweigh.local', $this->branchB);
    }

    private function makeAdmin(string $email, int $branchId): User
    {
        $user = User::create(['name' => 'Test Branch Manager', 'email' => $email, 'password' => 'RightweighTest!2026', 'role' => 'branch_admin', 'branch_id' => $branchId, 'member_code' => strtoupper('RW-'.substr(md5($email), 0, 10))]);
        DB::table('branch_admin_accesses')->insert(['user_id' => $user->id, 'branch_id' => $branchId, 'subrole' => 'branch_manager', 'permissions' => json_encode(['dashboard.read', 'leads.read', 'leads.write', 'trials.read', 'trials.write', 'members.read', 'plans.read', 'plans.write', 'attendance.read', 'attendance.override', 'trainer_assignments.read', 'trainer_assignments.write', 'tasks.read', 'tasks.write', 'inventory.read', 'inventory.write', 'finance.read', 'finance.expenses.write', 'equipment.read', 'equipment.write', 'communications.read', 'communications.write', 'support.read', 'support.write', 'audit.read', 'reports.read']), 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);

        return $user;
    }

    public function test_login_only_accepts_provisioned_branch_admin_credentials(): void
    {
        $browser = ['Origin' => 'http://localhost:5173', 'Referer' => 'http://localhost:5173/admin/login'];
        $this->withHeaders($browser)->postJson('/api/v1/admin/auth/login', ['login' => $this->adminA->email, 'password' => 'WrongPassword'])->assertUnprocessable();
        $login = $this->withHeaders($browser)->postJson('/api/v1/admin/auth/login', ['login' => $this->adminA->email, 'password' => 'RightweighTest!2026'])->assertOk()->assertJsonPath('admin.name', 'Test Branch Manager')->assertJsonStructure(['token']);
        $this->withToken($login->json('token'))->getJson('/api/v1/admin/me')->assertOk()->assertJsonPath('active_branch_id', $this->branchA);
    }

    public function test_branch_admin_cannot_switch_to_an_unassigned_branch(): void
    {
        $this->actingAs($this->adminA)->getJson('/api/v1/admin/dashboard', ['X-Branch-ID' => (string) $this->branchB])->assertForbidden();
    }

    public function test_non_admin_cannot_enter_branch_admin_api(): void
    {
        $member = User::create(['name' => 'Test Member', 'email' => 'member.test@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'member', 'branch_id' => $this->branchA, 'member_code' => 'RW-TEST-MEMBER']);
        $this->actingAs($member)->getJson('/api/v1/admin/dashboard')->assertForbidden();
    }

    public function test_branch_admin_permissions_are_explicit_and_never_wildcarded(): void
    {
        DB::table('branch_admin_accesses')->where('user_id', $this->adminA->id)->update([
            'subrole' => 'reception',
            'permissions' => json_encode(['dashboard.read', 'attendance.read', 'members.read']),
        ]);

        $this->assertDatabaseHas('branch_admin_accesses', ['user_id' => $this->adminA->id, 'subrole' => 'reception']);
        $this->actingAs($this->adminA)->getJson('/api/v1/admin/me')->assertOk()->assertJsonFragment(['permissions' => ['dashboard.read', 'attendance.read', 'members.read']]);

        DB::table('crm_leads')->insert(['branch_id' => $this->branchA, 'name' => 'Private CRM record', 'source' => 'website', 'stage' => 'new', 'created_at' => now(), 'updated_at' => now()]);
        $this->getJson('/api/v1/admin/attendance')->assertOk();
        $this->getJson('/api/v1/admin/dashboard')->assertOk()->assertJsonPath('recent_leads', [])->assertJsonPath('low_stock_items', [])->assertJsonPath('stats.new_leads', null)->assertJsonPath('stats.low_stock', null);
        $this->getJson('/api/v1/admin/reports/finance')->assertForbidden();

        DB::table('branch_admin_accesses')->where('user_id', $this->adminA->id)->update([
            'subrole' => 'finance',
            'permissions' => json_encode(['dashboard.read', 'members.read', 'finance.read']),
        ]);
        $this->getJson('/api/v1/admin/reports/finance')->assertOk();
        $this->getJson('/api/v1/admin/attendance')->assertForbidden();
    }

    public function test_lead_duplicate_detection_and_activity_are_branch_scoped(): void
    {
        $payload = ['name' => 'Isha Test', 'email' => 'isha.test@example.com', 'phone' => '+919800000101', 'source' => 'website'];
        $created = $this->actingAs($this->adminA)->postJson('/api/v1/admin/leads', $payload)->assertCreated()->assertJsonPath('stage', 'new');
        $leadId = $created->json('id');
        $this->postJson('/api/v1/admin/leads', $payload)->assertStatus(409);
        $this->patchJson("/api/v1/admin/leads/{$leadId}", ['stage' => 'contacted', 'activity_note' => 'Follow-up call completed.'])->assertOk()->assertJsonPath('stage', 'contacted');
        $this->getJson("/api/v1/admin/leads/{$leadId}/activities")->assertOk()->assertJsonCount(3);
        $this->actingAs($this->adminB)->getJson("/api/v1/admin/leads/{$leadId}/activities", ['X-Branch-ID' => (string) $this->branchB])->assertNotFound();
    }

    public function test_stock_receipt_is_branch_scoped_and_cannot_create_negative_stock(): void
    {
        $product = DB::table('branch_products')->insertGetId(['branch_id' => $this->branchA, 'sku' => 'TEST-BOTTLE', 'name' => 'Test bottle', 'category' => 'Accessories', 'unit_price' => 5, 'reorder_level' => 1, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
        $this->actingAs($this->adminA)->postJson('/api/v1/admin/stock-movements', ['product_id' => $product, 'quantity_delta' => 4, 'movement_type' => 'receipt'])->assertCreated();
        $this->postJson('/api/v1/admin/stock-movements', ['product_id' => $product, 'quantity_delta' => -5, 'movement_type' => 'adjustment'])->assertUnprocessable();
        $this->actingAs($this->adminB)->postJson('/api/v1/admin/stock-movements', ['product_id' => $product, 'quantity_delta' => 1, 'movement_type' => 'receipt'], ['X-Branch-ID' => (string) $this->branchB])->assertNotFound();
        $this->assertDatabaseCount('inventory_movements', 1);
    }

    public function test_dashboard_counts_use_branch_records(): void
    {
        $this->actingAs($this->adminA)->getJson('/api/v1/admin/dashboard')->assertOk()->assertJsonPath('stats.members', 0)->assertJsonPath('stats.new_leads', 0);
    }

    public function test_admin_trainer_assignment_flows_into_the_existing_trainer_portal(): void
    {
        $trainer = User::create(['name' => 'Branch Coach', 'email' => 'coach.test@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'trainer', 'branch_id' => $this->branchA, 'member_code' => 'RW-TEST-COACH']);
        DB::table('trainer_profiles')->insert(['user_id' => $trainer->id, 'branch_id' => $this->branchA, 'job_title' => 'Strength coach', 'availability_status' => 'available', 'created_at' => now(), 'updated_at' => now()]);
        $member = User::create(['name' => 'Assigned Member', 'email' => 'assigned.test@rightweigh.local', 'password' => 'RightweighTest!2026', 'role' => 'member', 'branch_id' => $this->branchA, 'member_code' => 'RW-TEST-ASSIGNED']);
        $created = $this->actingAs($this->adminA)->postJson('/api/v1/admin/trainer-assignments', ['trainer_id' => $trainer->id, 'member_id' => $member->id])->assertCreated();
        $assignmentId = $created->json('id');
        $this->actingAs($trainer)->getJson('/api/v1/trainer/clients')->assertOk()->assertJsonFragment(['member_code' => 'RW-TEST-ASSIGNED']);
        $this->actingAs($this->adminA)->patchJson("/api/v1/admin/trainer-assignments/{$assignmentId}", ['status' => 'revoked'])->assertOk()->assertJsonPath('status', 'revoked');
        $this->actingAs($trainer)->getJson('/api/v1/trainer/clients')->assertOk()->assertJsonMissing(['member_code' => 'RW-TEST-ASSIGNED']);
    }
}
