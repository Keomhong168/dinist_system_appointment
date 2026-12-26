<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // The unique generated slot also prevents concurrent creation of two super admins.
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->enum('role', ['super_admin', 'dentist', 'receptionist'])->default('receptionist');
            $table->string('khmer_name')->nullable();
            $table->string('phone', 30)->nullable();
            $table->date('joined_at')->nullable();
            $table->enum('status', ['active', 'inactive', 'archived'])->default('active');
            $table->tinyInteger('super_admin_slot')->nullable()->virtualAs("CASE WHEN role = 'super_admin' THEN 1 ELSE NULL END");
            $table->unique('super_admin_slot');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropUnique(['super_admin_slot']);
            $table->dropColumn(['super_admin_slot', 'role', 'khmer_name', 'phone', 'joined_at', 'status']);
        });
    }
};
