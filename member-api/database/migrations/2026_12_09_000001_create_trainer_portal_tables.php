<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('trainer_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('job_title', 100)->default('Fitness coach');
            $table->string('specialization', 180)->nullable();
            $table->string('availability_status', 24)->default('available');
            $table->timestamps();
        });

        Schema::create('trainer_client_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trainer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('status', 24)->default('active')->index();
            $table->timestamp('started_at');
            $table->timestamp('ended_at')->nullable();
            $table->timestamps();
            $table->unique(['trainer_id', 'member_id', 'status']);
            $table->index(['trainer_id', 'branch_id', 'status']);
        });

        Schema::create('trainer_assessments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trainer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('users')->cascadeOnDelete();
            $table->string('status', 24)->default('draft')->index();
            $table->json('answers');
            $table->text('safety_note')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();
            $table->index(['trainer_id', 'member_id', 'created_at']);
        });

        Schema::create('trainer_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trainer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('member_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 180);
            $table->text('description')->nullable();
            $table->string('priority', 16)->default('normal');
            $table->string('status', 20)->default('open')->index();
            $table->date('due_on')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
            $table->index(['trainer_id', 'status', 'due_on']);
        });

        Schema::create('trainer_exercises', function (Blueprint $table) {
            $table->id();
            $table->string('name', 140)->unique();
            $table->string('muscle_group', 80);
            $table->string('equipment', 100)->default('Bodyweight');
            $table->string('difficulty', 24)->default('beginner');
            $table->text('instructions');
            $table->boolean('is_published')->default(true);
            $table->timestamps();
        });

        Schema::create('trainer_workout_plans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('trainer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('member_id')->constrained('users')->cascadeOnDelete();
            $table->string('title', 140);
            $table->text('description')->nullable();
            $table->string('status', 24)->default('draft')->index();
            $table->unsignedInteger('version')->default(1);
            $table->json('schedule');
            $table->json('exercises');
            $table->timestamp('assigned_at')->nullable();
            $table->timestamps();
            $table->index(['trainer_id', 'member_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trainer_workout_plans');
        Schema::dropIfExists('trainer_exercises');
        Schema::dropIfExists('trainer_tasks');
        Schema::dropIfExists('trainer_assessments');
        Schema::dropIfExists('trainer_client_assignments');
        Schema::dropIfExists('trainer_profiles');
    }
};
