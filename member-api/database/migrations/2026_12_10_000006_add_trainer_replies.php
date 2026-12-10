<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('branch_support_tickets', function (Blueprint $table) {
            $table->text('trainer_reply')->nullable()->after('description');
            $table->timestamp('trainer_replied_at')->nullable()->after('trainer_reply');
            $table->foreignId('trainer_reply_by')->nullable()->after('trainer_replied_at')->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('branch_support_tickets', function (Blueprint $table) {
            $table->dropForeign(['trainer_reply_by']);
            $table->dropColumn(['trainer_reply', 'trainer_replied_at', 'trainer_reply_by']);
        });
    }
};
