<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        $exercises = [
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
            DB::table('trainer_exercises')->updateOrInsert(
                ['name' => $exercise['name']],
                [...$exercise, 'is_published' => true, 'updated_at' => now(), 'created_at' => now()],
            );
        }
    }

    public function down(): void
    {
        DB::table('trainer_exercises')->whereIn('name', ['Romanian deadlift', 'Reverse lunge', 'Step up', 'Push-up', 'Lat pulldown', 'Cable face pull', 'Plank', 'Dead bug', 'Standing calf raise', 'Assisted split squat'])->delete();
    }
};
