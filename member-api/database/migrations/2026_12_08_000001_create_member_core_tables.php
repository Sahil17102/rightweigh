<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('branches', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('code', 32)->unique();
            $table->string('timezone', 64)->default('Asia/Kolkata');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('branch_id')->nullable()->after('id')->constrained()->restrictOnDelete();
            $table->string('phone', 24)->nullable()->unique();
            $table->string('role', 32)->default('member')->index();
            $table->string('member_code', 32)->nullable()->unique();
            $table->string('emergency_contact_name')->nullable();
            $table->string('emergency_contact_phone', 24)->nullable();
            $table->timestamp('terms_accepted_at')->nullable();
            $table->timestamp('privacy_accepted_at')->nullable();
            $table->timestamp('health_consent_at')->nullable();
            $table->timestamp('ai_consent_at')->nullable();
            $table->timestamp('progress_photo_consent_at')->nullable();
        });

        Schema::create('membership_plans', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->text('description')->nullable();
            $table->unsignedInteger('validity_days');
            $table->unsignedInteger('visit_limit')->nullable();
            $table->unsignedInteger('personal_training_credits')->default(0);
            $table->unsignedInteger('price_paise');
            $table->string('currency', 3)->default('INR');
            $table->json('terms_snapshot')->nullable();
            $table->boolean('is_available')->default(false);
            $table->timestamps();
        });

        Schema::create('memberships', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('membership_plan_id')->nullable()->constrained('membership_plans')->nullOnDelete();
            $table->string('status', 32)->default('pending_payment')->index();
            $table->date('starts_on')->nullable();
            $table->date('expires_on')->nullable();
            $table->unsignedInteger('price_paise');
            $table->string('currency', 3)->default('INR');
            $table->json('terms_snapshot');
            $table->timestamps();
            $table->index(['member_id', 'branch_id', 'status']);
        });

        Schema::create('hydration_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->unsignedSmallInteger('millilitres');
            $table->timestamp('logged_at');
            $table->timestamps();
            $table->index(['member_id', 'logged_at']);
        });

        Schema::create('workout_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('plan_name');
            $table->timestamp('started_at');
            $table->timestamp('ended_at')->nullable();
            $table->string('status', 24)->default('in_progress');
            $table->json('performance_log')->nullable();
            $table->timestamps();
            $table->index(['member_id', 'started_at']);
        });

        Schema::create('attendance_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('result', 24)->default('checked_in');
            $table->timestamp('checked_in_at');
            $table->timestamp('checked_out_at')->nullable();
            $table->string('source', 24)->default('member_qr');
            $table->timestamps();
            $table->index(['member_id', 'checked_in_at']);
        });

    }

    public function down(): void
    {
        Schema::dropIfExists('attendance_records');
        Schema::dropIfExists('workout_sessions');
        Schema::dropIfExists('hydration_entries');
        Schema::dropIfExists('memberships');
        Schema::dropIfExists('membership_plans');
        Schema::table('users', function (Blueprint $table) {
            $table->dropConstrainedForeignId('branch_id');
            $table->dropUnique(['phone']);
            $table->dropUnique(['member_code']);
            $table->dropColumn(['phone', 'role', 'member_code', 'emergency_contact_name', 'emergency_contact_phone', 'terms_accepted_at', 'privacy_accepted_at', 'health_consent_at', 'ai_consent_at', 'progress_photo_consent_at']);
        });
        Schema::dropIfExists('branches');
    }
};
