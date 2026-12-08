<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('branches', function (Blueprint $table) {
            $table->text('address')->nullable();
            $table->string('contact_phone', 24)->nullable();
            $table->string('contact_email')->nullable();
            $table->unsignedInteger('capacity')->nullable();
            $table->date('opens_on')->nullable();
            $table->json('working_hours')->nullable();
            $table->json('holiday_schedule')->nullable();
            $table->json('settings')->nullable();
        });

        Schema::table('users', function (Blueprint $table) {
            $table->boolean('is_active')->default(true)->index();
        });

        Schema::create('super_admin_login_challenges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('code_hash');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('expires_at')->index();
            $table->timestamp('verified_at')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'verified_at']);
        });

        Schema::create('super_admin_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained()->nullOnDelete();
            $table->string('action', 100)->index();
            $table->string('subject_type', 100);
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->string('summary', 500);
            $table->json('metadata')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
            $table->index(['subject_type', 'subject_id']);
            $table->index(['created_at', 'action']);
        });

        Schema::create('organization_profiles', function (Blueprint $table) {
            $table->id();
            $table->string('profile_key', 32)->unique()->default('default');
            $table->string('name')->default('Rightweigh');
            $table->string('legal_name')->nullable();
            $table->string('contact_email')->nullable();
            $table->string('contact_phone', 24)->nullable();
            $table->string('website')->nullable();
            $table->text('address')->nullable();
            $table->string('tax_registration_number', 64)->nullable();
            $table->string('currency', 3)->default('INR');
            $table->string('timezone', 64)->default('Asia/Kolkata');
            $table->string('language', 12)->default('en-IN');
            $table->string('financial_year_start', 5)->default('04-01');
            $table->string('invoice_prefix', 24)->default('RW');
            $table->string('logo_path')->nullable();
            $table->json('branding')->nullable();
            $table->text('privacy_policy')->nullable();
            $table->text('terms_and_conditions')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('organization_profiles');
        Schema::dropIfExists('super_admin_audit_logs');
        Schema::dropIfExists('super_admin_login_challenges');
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['is_active']);
            $table->dropColumn('is_active');
        });
        Schema::table('branches', function (Blueprint $table) {
            $table->dropColumn(['address', 'contact_phone', 'contact_email', 'capacity', 'opens_on', 'working_hours', 'holiday_schedule', 'settings']);
        });
    }
};
