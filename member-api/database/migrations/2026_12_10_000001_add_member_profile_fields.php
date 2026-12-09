<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration {
 public function up(): void { Schema::table('users', function(Blueprint $table){ $table->string('blood_group', 8)->nullable()->after('phone'); $table->string('profile_photo_path', 255)->nullable()->after('blood_group'); }); }
 public function down(): void { Schema::table('users', function(Blueprint $table){ $table->dropColumn(['blood_group','profile_photo_path']); }); }
};
