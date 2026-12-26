<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Optional staff overrides leave existing role defaults unchanged.
    public function up(): void
    {
        Schema::create('clinic_staff_permissions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained('users');
            $table->string('module', 40);
            $table->boolean('can_read');
            $table->boolean('can_write');
            $table->timestamps();
            $table->unique(['user_id', 'module']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clinic_staff_permissions');
    }
};
