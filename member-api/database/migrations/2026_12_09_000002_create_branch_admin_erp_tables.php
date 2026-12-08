<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('branch_admin_accesses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('subrole', 40)->default('branch_manager');
            $table->json('permissions');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['user_id', 'branch_id']);
            $table->index(['branch_id', 'is_active']);
        });

        Schema::create('crm_leads', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('converted_member_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name', 120);
            $table->string('email', 190)->nullable()->index();
            $table->string('phone', 24)->nullable()->index();
            $table->string('source', 40)->default('walk_in');
            $table->string('stage', 32)->default('new')->index();
            $table->text('notes')->nullable();
            $table->timestamp('follow_up_at')->nullable()->index();
            $table->timestamp('converted_at')->nullable();
            $table->timestamp('lost_at')->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'stage', 'created_at']);
        });

        Schema::create('crm_lead_activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('lead_id')->constrained('crm_leads')->cascadeOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('activity_type', 40);
            $table->text('body')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'lead_id', 'created_at']);
        });

        Schema::create('trial_bookings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('lead_id')->nullable()->constrained('crm_leads')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('guest_name', 120);
            $table->string('guest_email', 190)->nullable();
            $table->string('guest_phone', 24)->nullable();
            $table->string('status', 24)->default('booked')->index();
            $table->timestamp('starts_at')->index();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'starts_at', 'status']);
        });

        Schema::create('branch_admin_tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('assignee_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('lead_id')->nullable()->constrained('crm_leads')->nullOnDelete();
            $table->string('title', 180);
            $table->text('description')->nullable();
            $table->string('priority', 16)->default('normal');
            $table->string('status', 20)->default('open')->index();
            $table->date('due_on')->nullable()->index();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'status', 'due_on']);
        });

        Schema::create('branch_products', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('sku', 48);
            $table->string('name', 140);
            $table->string('category', 80)->nullable();
            $table->decimal('unit_price', 12, 2)->default(0);
            $table->unsignedInteger('reorder_level')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['branch_id', 'sku']);
            $table->index(['branch_id', 'is_active', 'name']);
        });

        Schema::create('inventory_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('product_id')->constrained('branch_products')->restrictOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->integer('quantity_delta');
            $table->string('movement_type', 24);
            $table->string('reference', 100)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'product_id', 'created_at']);
        });

        Schema::create('branch_expenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('category', 80);
            $table->string('description', 180);
            $table->decimal('amount', 12, 2);
            $table->string('currency', 3)->default('INR');
            $table->date('spent_on')->index();
            $table->string('status', 20)->default('submitted')->index();
            $table->string('reference', 100)->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'spent_on', 'status']);
        });

        Schema::create('branch_equipment', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('asset_tag', 48);
            $table->string('name', 140);
            $table->string('location', 100)->nullable();
            $table->date('purchased_on')->nullable();
            $table->date('warranty_until')->nullable();
            $table->string('status', 24)->default('available')->index();
            $table->timestamps();
            $table->unique(['branch_id', 'asset_tag']);
        });

        Schema::create('equipment_maintenance_tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('equipment_id')->constrained('branch_equipment')->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 160);
            $table->text('description')->nullable();
            $table->string('priority', 16)->default('normal');
            $table->string('status', 20)->default('open')->index();
            $table->date('scheduled_for')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'status', 'scheduled_for']);
        });

        Schema::create('branch_announcements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('title', 160);
            $table->text('body');
            $table->string('audience', 24)->default('members');
            $table->timestamp('published_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'published_at']);
        });

        Schema::create('branch_support_tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('requester_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('assigned_to')->nullable()->constrained('users')->nullOnDelete();
            $table->string('subject', 180);
            $table->text('description')->nullable();
            $table->string('priority', 16)->default('normal');
            $table->string('status', 20)->default('open')->index();
            $table->timestamps();
            $table->index(['branch_id', 'status', 'created_at']);
        });

        Schema::create('branch_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 100);
            $table->string('entity_type', 80);
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->json('metadata')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'created_at']);
        });

        Schema::create('membership_freeze_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('membership_id')->constrained('memberships')->restrictOnDelete();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->date('starts_on');
            $table->date('ends_on');
            $table->text('reason')->nullable();
            $table->string('status', 20)->default('pending')->index();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();
            $table->index(['branch_id', 'status', 'starts_on']);
        });

        Schema::table('membership_plans', function (Blueprint $table) {
            $table->foreignId('branch_id')->nullable()->after('id')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('membership_plans', fn (Blueprint $table) => $table->dropConstrainedForeignId('branch_id'));
        foreach ([
            'membership_freeze_requests', 'branch_audit_logs', 'branch_support_tickets', 'branch_announcements',
            'equipment_maintenance_tickets', 'branch_equipment', 'branch_expenses', 'inventory_movements',
            'branch_products', 'branch_admin_tasks', 'trial_bookings', 'crm_lead_activities', 'crm_leads', 'branch_admin_accesses',
        ] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
