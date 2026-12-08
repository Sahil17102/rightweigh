<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        if (! app()->environment('local')) {
            return;
        }

        $branches = [
            ['code' => 'RW-CENTRAL-LOCAL', 'name' => 'Central Club (Local)'],
            ['code' => 'RW-NORTH-LOCAL', 'name' => 'North Club (Local)'],
        ];
        foreach ($branches as $branch) {
            DB::table('branches')->updateOrInsert(
                ['code' => $branch['code']],
                ['name' => $branch['name'], 'timezone' => 'Asia/Kolkata', 'is_active' => true, 'updated_at' => now(), 'created_at' => now()],
            );
        }
        $branchIds = DB::table('branches')->whereIn('code', array_column($branches, 'code'))->pluck('id', 'code');

        $plans = [
            ['name' => 'Move More · Local demo', 'description' => 'Development fixture. One club, flexible access.', 'validity_days' => 30, 'visit_limit' => 16, 'personal_training_credits' => 0, 'price_paise' => 149900],
            ['name' => 'Train Together · Local demo', 'description' => 'Development fixture. Club access with two coaching credits.', 'validity_days' => 90, 'visit_limit' => null, 'personal_training_credits' => 2, 'price_paise' => 499900],
        ];
        foreach ($plans as $plan) {
            DB::table('membership_plans')->updateOrInsert(
                ['name' => $plan['name']],
                [...$plan, 'currency' => 'INR', 'terms_snapshot' => json_encode(['development_fixture' => true]), 'is_available' => true, 'updated_at' => now(), 'created_at' => now()],
            );
        }
        $planId = DB::table('membership_plans')->where('name', 'Train Together · Local demo')->value('id');

        $members = [
            ['email' => 'maya.demo@rightweigh.local', 'name' => 'Maya Demo', 'phone' => '+919900000101', 'branch_code' => 'RW-CENTRAL-LOCAL', 'member_code' => 'RW-DEMO-MAYA'],
            ['email' => 'arjun.demo@rightweigh.local', 'name' => 'Arjun Demo', 'phone' => '+919900000102', 'branch_code' => 'RW-NORTH-LOCAL', 'member_code' => 'RW-DEMO-ARJUN'],
        ];
        foreach ($members as $data) {
            $user = User::updateOrCreate(
                ['email' => $data['email']],
                ['branch_id' => $branchIds[$data['branch_code']], 'name' => $data['name'], 'phone' => $data['phone'], 'password' => 'RightweighDemo!2026', 'role' => 'member', 'member_code' => $data['member_code'], 'email_verified_at' => now(), 'terms_accepted_at' => now(), 'privacy_accepted_at' => now()],
            );
            DB::table('memberships')->updateOrInsert(
                ['member_id' => $user->id, 'membership_plan_id' => $planId],
                ['branch_id' => $user->branch_id, 'status' => 'active', 'starts_on' => today()->subDays(14), 'expires_on' => today()->addDays(76), 'price_paise' => 499900, 'currency' => 'INR', 'terms_snapshot' => json_encode(['development_fixture' => true, 'plan' => 'Train Together · Local demo']), 'updated_at' => now(), 'created_at' => now()],
            );
        }
    }
}
