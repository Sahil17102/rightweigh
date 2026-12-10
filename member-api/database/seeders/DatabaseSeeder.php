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

        $superAdminEmail = mb_strtolower(trim((string) config('super-admin.development_email')));
        $superAdminPassword = (string) config('super-admin.development_password');
        if ($superAdminEmail !== '' && strlen($superAdminPassword) >= 12) {
            User::updateOrCreate(
                ['email' => $superAdminEmail],
                ['name' => 'Rightweigh Super Admin (Local Demo)', 'phone' => null, 'password' => $superAdminPassword, 'role' => 'super_admin', 'branch_id' => null, 'member_code' => null, 'email_verified_at' => now(), 'is_active' => true],
            );
        }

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

        $centralId = $branchIds['RW-CENTRAL-LOCAL'];
        $trainer = User::updateOrCreate(
            ['email' => 'priya.coach@rightweigh.local'],
            ['branch_id' => $centralId, 'name' => 'Priya Shah', 'phone' => '+919900000201', 'password' => 'RightweighDemo!2026', 'role' => 'trainer', 'member_code' => 'RW-COACH-PRIYA', 'email_verified_at' => now()],
        );
        DB::table('trainer_profiles')->updateOrInsert(
            ['user_id' => $trainer->id],
            ['branch_id' => $centralId, 'job_title' => 'Strength & movement coach', 'specialization' => 'Strength training · Movement basics', 'availability_status' => 'available', 'updated_at' => now(), 'created_at' => now()],
        );
        $maya = User::where('email', 'maya.demo@rightweigh.local')->firstOrFail();
        $arjun = User::where('email', 'arjun.demo@rightweigh.local')->firstOrFail();
        DB::table('trainer_client_assignments')->updateOrInsert(
            ['trainer_id' => $trainer->id, 'member_id' => $maya->id, 'status' => 'active'],
            ['branch_id' => $centralId, 'started_at' => now()->subDays(20), 'ended_at' => null, 'updated_at' => now(), 'created_at' => now()],
        );
        $northId = $branchIds['RW-NORTH-LOCAL'];
        $secondTrainer = User::updateOrCreate(
            ['email' => 'dev.coach@rightweigh.local'],
            ['branch_id' => $northId, 'name' => 'Dev Mehta', 'phone' => '+919900000202', 'password' => 'RightweighDemo!2026', 'role' => 'trainer', 'member_code' => 'RW-COACH-DEV', 'email_verified_at' => now()],
        );
        DB::table('trainer_profiles')->updateOrInsert(
            ['user_id' => $secondTrainer->id],
            ['branch_id' => $northId, 'job_title' => 'Movement coach', 'specialization' => 'Movement basics · Conditioning', 'availability_status' => 'available', 'updated_at' => now(), 'created_at' => now()],
        );
        DB::table('trainer_client_assignments')->updateOrInsert(
            ['trainer_id' => $secondTrainer->id, 'member_id' => $arjun->id, 'status' => 'active'],
            ['branch_id' => $northId, 'started_at' => now()->subDays(12), 'ended_at' => null, 'updated_at' => now(), 'created_at' => now()],
        );
        User::updateOrCreate(
            ['email' => 'nisha.demo@rightweigh.local'],
            ['branch_id' => $centralId, 'name' => 'Nisha Demo', 'phone' => '+919900000103', 'password' => 'RightweighDemo!2026', 'role' => 'member', 'member_code' => 'RW-DEMO-NISHA', 'email_verified_at' => now(), 'terms_accepted_at' => now(), 'privacy_accepted_at' => now()],
        );

        $adminPermissions = [
            'dashboard.read', 'leads.read', 'leads.write', 'trials.read', 'trials.write',
            'members.read', 'plans.read', 'plans.write', 'attendance.read', 'attendance.override',
            'trainer_assignments.read', 'trainer_assignments.write', 'tasks.read', 'tasks.write',
            'inventory.read', 'inventory.write', 'finance.read', 'finance.expenses.write',
            'equipment.read', 'equipment.write', 'communications.read', 'communications.write',
            'support.read', 'support.write', 'audit.read', 'reports.read',
        ];
        foreach ([
            ['email' => 'central.admin@rightweigh.local', 'name' => 'Aarav Mehta', 'phone' => '+919900000301', 'branch_id' => $centralId, 'member_code' => 'RW-ADMIN-CENTRAL'],
            ['email' => 'north.admin@rightweigh.local', 'name' => 'Kavya Rao', 'phone' => '+919900000302', 'branch_id' => $northId, 'member_code' => 'RW-ADMIN-NORTH'],
        ] as $adminData) {
            $admin = User::updateOrCreate(['email' => $adminData['email']], [...$adminData, 'password' => 'RightweighDemo!2026', 'role' => 'branch_admin', 'email_verified_at' => now()]);
            DB::table('branch_admin_accesses')->updateOrInsert(
                ['user_id' => $admin->id, 'branch_id' => $adminData['branch_id']],
                ['subrole' => 'branch_manager', 'permissions' => json_encode($adminPermissions), 'is_active' => true, 'created_at' => now(), 'updated_at' => now()],
            );
        }

        $branchRoles = [
            [
                'email' => 'central.reception@rightweigh.local', 'name' => 'Anaya Reception Demo',
                'phone' => '+919900000303', 'branch_id' => $centralId, 'member_code' => 'RW-ADMIN-RECEPTION',
                'subrole' => 'reception',
                'permissions' => [
                    'dashboard.read', 'leads.read', 'leads.write', 'trials.read', 'trials.write',
                    'members.read', 'plans.read', 'attendance.read', 'attendance.override',
                    'trainer_assignments.read', 'tasks.read', 'tasks.write', 'communications.read',
                    'communications.write', 'support.read', 'support.write', 'audit.read', 'reports.read',
                ],
            ],
            [
                'email' => 'central.finance@rightweigh.local', 'name' => 'Dev Finance Demo',
                'phone' => '+919900000304', 'branch_id' => $centralId, 'member_code' => 'RW-ADMIN-FINANCE',
                'subrole' => 'finance',
                'permissions' => ['dashboard.read', 'members.read', 'plans.read', 'finance.read', 'finance.expenses.write', 'audit.read'],
            ],
        ];
        foreach ($branchRoles as $roleData) {
            $userData = $roleData;
            unset($userData['subrole'], $userData['permissions']);
            $roleUser = User::updateOrCreate(
                ['email' => $userData['email']],
                [...$userData, 'password' => 'RightweighDemo!2026', 'role' => 'branch_admin', 'email_verified_at' => now()],
            );
            DB::table('branch_admin_accesses')->updateOrInsert(
                ['user_id' => $roleUser->id, 'branch_id' => $userData['branch_id']],
                ['subrole' => $roleData['subrole'], 'permissions' => json_encode($roleData['permissions']), 'is_active' => true, 'created_at' => now(), 'updated_at' => now()],
            );
        }

        $centralAdmin = User::where('email', 'central.admin@rightweigh.local')->firstOrFail();
        $demoLeadId = DB::table('crm_leads')->where('branch_id', $centralId)->where('email', 'isha.trial@rightweigh.local')->value('id');
        if (! $demoLeadId) {
            $demoLeadId = DB::table('crm_leads')->insertGetId(['branch_id' => $centralId, 'created_by' => $centralAdmin->id, 'name' => 'Isha Verma', 'email' => 'isha.trial@rightweigh.local', 'phone' => '+919900000401', 'source' => 'website', 'stage' => 'contacted', 'notes' => 'Development fixture. Interested in a beginner strength plan.', 'follow_up_at' => now()->addDay(), 'created_at' => now()->subDay(), 'updated_at' => now()]);
            DB::table('crm_lead_activities')->insert(['branch_id' => $centralId, 'lead_id' => $demoLeadId, 'actor_id' => $centralAdmin->id, 'activity_type' => 'created', 'body' => 'Development fixture lead added from the website.', 'created_at' => now()->subDay(), 'updated_at' => now()->subDay()]);
        }
        DB::table('trial_bookings')->updateOrInsert(['branch_id' => $centralId, 'guest_email' => 'isha.trial@rightweigh.local', 'starts_at' => today()->addDays(2)->setTime(17, 30)], ['lead_id' => $demoLeadId, 'created_by' => $centralAdmin->id, 'guest_name' => 'Isha Verma', 'guest_phone' => '+919900000401', 'status' => 'booked', 'notes' => 'Development fixture. Introductory club visit.', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('branch_admin_tasks')->updateOrInsert(['branch_id' => $centralId, 'title' => 'Call Isha about her club visit'], ['assignee_id' => $centralAdmin->id, 'created_by' => $centralAdmin->id, 'lead_id' => $demoLeadId, 'description' => 'Development fixture follow-up.', 'priority' => 'normal', 'status' => 'open', 'due_on' => today()->addDay(), 'created_at' => now(), 'updated_at' => now()]);
        $productId = DB::table('branch_products')->where('branch_id', $centralId)->where('sku', 'RW-DEMO-BOTTLE')->value('id');
        if (! $productId) {
            $productId = DB::table('branch_products')->insertGetId(['branch_id' => $centralId, 'sku' => 'RW-DEMO-BOTTLE', 'name' => 'Rightweigh training bottle (demo)', 'category' => 'Accessories', 'unit_price' => 399, 'reorder_level' => 5, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()]);
            DB::table('inventory_movements')->insert(['branch_id' => $centralId, 'product_id' => $productId, 'actor_id' => $centralAdmin->id, 'quantity_delta' => 18, 'movement_type' => 'receipt', 'reference' => 'DEMO-OPENING-STOCK', 'notes' => 'Development fixture opening balance.', 'created_at' => now(), 'updated_at' => now()]);
        }
        DB::table('branch_expenses')->updateOrInsert(['branch_id' => $centralId, 'reference' => 'DEMO-UTIL-001'], ['created_by' => $centralAdmin->id, 'category' => 'Utilities', 'description' => 'Sample monthly utilities submission', 'amount' => 8400, 'currency' => 'INR', 'spent_on' => today()->subDays(3), 'status' => 'submitted', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('branch_equipment')->updateOrInsert(['branch_id' => $centralId, 'asset_tag' => 'RW-DEMO-TM-01'], ['name' => 'Treadmill 01 (demo)', 'location' => 'Cardio floor', 'purchased_on' => today()->subYears(2), 'warranty_until' => today()->addMonths(8), 'status' => 'available', 'created_at' => now(), 'updated_at' => now()]);
        DB::table('branch_announcements')->updateOrInsert(['branch_id' => $centralId, 'title' => 'December class schedule (demo)'], ['created_by' => $centralAdmin->id, 'body' => 'Development fixture announcement. Check the current class timetable with the front desk.', 'audience' => 'members', 'published_at' => now()->subDay(), 'created_at' => now(), 'updated_at' => now()]);
        DB::table('branch_support_tickets')->updateOrInsert(['branch_id' => $centralId, 'subject' => 'Demo: update my contact details'], ['requester_id' => $maya->id, 'priority' => 'normal', 'status' => 'open', 'description' => 'Synthetic development ticket for the admin inbox.', 'created_at' => now()->subHours(4), 'updated_at' => now()->subHours(4)]);

        $exercises = [
            ['name' => 'Goblet squat', 'muscle_group' => 'Legs', 'equipment' => 'Dumbbell', 'difficulty' => 'beginner', 'instructions' => 'Hold one dumbbell close to your chest. Sit between your hips with a steady torso, then stand tall.'],
            ['name' => 'Dumbbell floor press', 'muscle_group' => 'Chest', 'equipment' => 'Dumbbells', 'difficulty' => 'beginner', 'instructions' => 'Lie on your back with knees bent. Lower the dumbbells with control until upper arms touch the floor, then press up.'],
            ['name' => 'Bird dog', 'muscle_group' => 'Core', 'equipment' => 'Bodyweight', 'difficulty' => 'beginner', 'instructions' => 'From hands and knees, extend opposite arm and leg while keeping hips steady. Return slowly and change sides.'],
            ['name' => 'Dumbbell row', 'muscle_group' => 'Back', 'equipment' => 'Dumbbell', 'difficulty' => 'intermediate', 'instructions' => 'Brace one hand on a bench, keep your back long and draw the dumbbell toward your hip without twisting.'],
            ['name' => 'Glute bridge', 'muscle_group' => 'Glutes', 'equipment' => 'Bodyweight', 'difficulty' => 'beginner', 'instructions' => 'Lie on your back with knees bent. Press through your feet, lift your hips comfortably, pause and lower with control.'],
            ['name' => 'Romanian deadlift', 'muscle_group' => 'Hamstrings', 'equipment' => 'Dumbbells', 'difficulty' => 'beginner', 'instructions' => 'Hinge at the hips with a long spine and lower the weights along your legs.'],
            ['name' => 'Reverse lunge', 'muscle_group' => 'Legs', 'equipment' => 'Bodyweight', 'difficulty' => 'beginner', 'instructions' => 'Step back softly, lower under control, then drive through the front foot.'],
            ['name' => 'Step up', 'muscle_group' => 'Legs', 'equipment' => 'Bench', 'difficulty' => 'beginner', 'instructions' => 'Place one foot on a stable platform and stand tall without pushing from the trailing leg.'],
            ['name' => 'Push-up', 'muscle_group' => 'Chest', 'equipment' => 'Bodyweight', 'difficulty' => 'beginner', 'instructions' => 'Keep a straight line from shoulders to heels and lower your chest with control.'],
            ['name' => 'Lat pulldown', 'muscle_group' => 'Back', 'equipment' => 'Cable machine', 'difficulty' => 'beginner', 'instructions' => 'Pull the bar toward your upper chest while keeping ribs down and shoulders relaxed.'],
            ['name' => 'Cable face pull', 'muscle_group' => 'Shoulders', 'equipment' => 'Cable machine', 'difficulty' => 'intermediate', 'instructions' => 'Pull the rope toward your face and rotate thumbs back to train upper back control.'],
            ['name' => 'Plank', 'muscle_group' => 'Core', 'equipment' => 'Bodyweight', 'difficulty' => 'beginner', 'instructions' => 'Brace your trunk and breathe steadily while keeping hips level.'],
            ['name' => 'Dead bug', 'muscle_group' => 'Core', 'equipment' => 'Bodyweight', 'difficulty' => 'beginner', 'instructions' => 'Move opposite arm and leg away from the body without arching your lower back.'],
            ['name' => 'Standing calf raise', 'muscle_group' => 'Calves', 'equipment' => 'Bodyweight', 'difficulty' => 'beginner', 'instructions' => 'Rise onto the balls of your feet, pause at the top, then lower slowly.'],
            ['name' => 'Assisted split squat', 'muscle_group' => 'Legs', 'equipment' => 'Rack support', 'difficulty' => 'intermediate', 'instructions' => 'Use light support as you lower straight down and stand through the front leg.'],
        ];
        foreach ($exercises as $exercise) {
            DB::table('trainer_exercises')->updateOrInsert(['name' => $exercise['name']], [...$exercise, 'is_published' => true, 'created_at' => now(), 'updated_at' => now()]);
        }
        DB::table('trainer_tasks')->updateOrInsert(
            ['trainer_id' => $trainer->id, 'member_id' => $maya->id, 'title' => 'Review Maya’s training goals'],
            ['description' => 'Confirm a comfortable weekly routine at the next check-in.', 'priority' => 'normal', 'status' => 'open', 'due_on' => today()->addDays(2), 'completed_at' => null, 'created_at' => now(), 'updated_at' => now()],
        );
    }
}
