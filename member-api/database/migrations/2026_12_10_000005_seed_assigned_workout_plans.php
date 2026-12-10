<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $library = DB::table('trainer_exercises')->whereIn('name', ['Goblet squat', 'Dumbbell floor press', 'Dumbbell row', 'Glute bridge', 'Bird dog'])->pluck('id', 'name');
        if ($library->count() < 5) return;

        $assignments = DB::table('trainer_client_assignments')->where('status', 'active')->get(['trainer_id', 'member_id', 'branch_id']);
        foreach ($assignments as $assignment) {
            $exists = DB::table('trainer_workout_plans')->where('trainer_id', $assignment->trainer_id)->where('member_id', $assignment->member_id)->whereIn('status', ['draft', 'active'])->exists();
            if ($exists) continue;
            $exercises = [
                ['exercise_id' => $library['Goblet squat'], 'day' => 'Monday', 'sets' => 3, 'reps' => 10, 'rest_seconds' => 75, 'notes' => 'Controlled tempo; keep the chest tall.'],
                ['exercise_id' => $library['Dumbbell floor press'], 'day' => 'Monday', 'sets' => 3, 'reps' => 10, 'rest_seconds' => 75, 'notes' => 'Pause lightly when the upper arms touch the floor.'],
                ['exercise_id' => $library['Dumbbell row'], 'day' => 'Wednesday', 'sets' => 3, 'reps' => 12, 'rest_seconds' => 60, 'notes' => 'Brace on the bench and pull toward the hip.'],
                ['exercise_id' => $library['Glute bridge'], 'day' => 'Wednesday', 'sets' => 3, 'reps' => 12, 'rest_seconds' => 45, 'notes' => 'Squeeze at the top without arching the back.'],
                ['exercise_id' => $library['Bird dog'], 'day' => 'Friday', 'sets' => 3, 'reps' => 8, 'rest_seconds' => 45, 'notes' => 'Move slowly and keep the hips square.'],
            ];
            DB::table('trainer_workout_plans')->insert([
                'trainer_id' => $assignment->trainer_id,
                'member_id' => $assignment->member_id,
                'title' => 'Foundations · 3 day strength plan',
                'description' => 'A steady Monday, Wednesday and Friday routine to build strength, confidence and consistency.',
                'status' => 'active',
                'version' => 1,
                'schedule' => json_encode(['Monday', 'Wednesday', 'Friday']),
                'exercises' => json_encode($exercises),
                'assigned_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        DB::table('trainer_workout_plans')->where('title', 'Foundations · 3 day strength plan')->delete();
    }
};
