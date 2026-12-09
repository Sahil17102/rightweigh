<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
return new class extends Migration { public function up(): void { Schema::create('nutrition_items', function(Blueprint $table){ $table->id(); $table->foreignId('branch_id')->constrained()->cascadeOnDelete(); $table->string('name',140); $table->string('category',80); $table->unsignedInteger('calories')->default(0); $table->decimal('protein_g',6,2)->default(0); $table->decimal('carbs_g',6,2)->default(0); $table->decimal('fat_g',6,2)->default(0); $table->text('notes')->nullable(); $table->boolean('is_published')->default(true); $table->timestamps(); $table->index(['branch_id','category']); }); } public function down(): void { Schema::dropIfExists('nutrition_items'); } };
