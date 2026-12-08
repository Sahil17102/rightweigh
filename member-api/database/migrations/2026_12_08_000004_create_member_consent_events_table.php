<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('member_consent_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('member_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('consent_type', 32);
            $table->boolean('granted');
            $table->string('policy_version', 32);
            $table->timestamp('effective_at');
            $table->timestamps();
            $table->index(['member_id', 'consent_type', 'effective_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('member_consent_events');
    }
};
