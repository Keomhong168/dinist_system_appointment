<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Preserve live roles. Only initialize an empty install or the isolated local seed database.
        $demo = app()->environment('local') && DB::connection()->getDatabaseName() === storage_path('app/private/clinic-local-demo.sqlite')
            && DB::table('users')->count() === 3 && DB::table('users')->whereIn('email', ['admin@clinic-demo.test', 'dentist@clinic-demo.test', 'receptionist@clinic-demo.test'])->count() === 3
            && ! DB::table('clinic_staff_permissions')->exists();
        if (($demo || ! DB::table('users')->exists()) && DB::table('clinic_role_permissions')->where('can_read', true)->where('can_write', true)->count() === 16) {
            DB::table('clinic_role_permissions')->whereIn('module', ['settings', 'staff'])->update(['can_read' => false, 'can_write' => false]);
            DB::table('clinic_role_permissions')->whereIn('module', ['inventory', 'services', 'dashboard'])->update(['can_write' => false]);
            DB::table('clinic_role_permissions')->where(['role' => 'dentist', 'module' => 'finance'])->update(['can_read' => false, 'can_write' => false]);
        }
        foreach (['dentist', 'receptionist'] as $role) {
            DB::table('clinic_role_permissions')->insert(['role' => $role, 'module' => 'financial-reports', 'can_read' => false, 'can_write' => false, 'created_at' => now(), 'updated_at' => now()]);
        }
        Schema::table('clinic_notification_templates', fn (Blueprint $t) => $t->text('message_km')->nullable());
        Schema::table('users', fn (Blueprint $t) => $t->string('specialization')->nullable());
        Schema::table('clinic_services', fn (Blueprint $t) => $t->text('description')->nullable());
        Schema::create('clinic_service_dentists', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('service_id')->constrained('clinic_services');
            $t->foreignId('doctor_id')->constrained('users');
            $t->string('status', 20)->default('active');
            $t->unique(['service_id', 'doctor_id']);
            $t->timestamps();
        });
        Schema::create('clinic_closures', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('doctor_id')->nullable()->constrained('users');
            $t->date('closed_on')->index();
            $t->time('start_time');
            $t->time('end_time');
            $t->string('reason');
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::table('clinic_appointments', fn (Blueprint $t) => $t->timestamp('started_at')->nullable());
        Schema::table('clinic_treatments', function (Blueprint $t): void {
            $t->text('examination')->nullable();
            $t->text('diagnosis')->nullable();
            $t->text('performed')->nullable();
            $t->date('follow_up')->nullable();
        });
        Schema::table('clinic_invoices', function (Blueprint $t): void {
            $t->unsignedInteger('quantity')->default(1);
            $t->unsignedBigInteger('unit_price_cents')->nullable();
        });
    }

    public function down(): void
    {
        DB::table('clinic_staff_permissions')->where('module', 'financial-reports')->delete();
        DB::table('clinic_role_permissions')->where('module', 'financial-reports')->delete();
        Schema::table('clinic_invoices', fn (Blueprint $t) => $t->dropColumn(['quantity', 'unit_price_cents']));
        Schema::table('clinic_treatments', fn (Blueprint $t) => $t->dropColumn(['examination', 'diagnosis', 'performed', 'follow_up']));
        Schema::table('clinic_appointments', fn (Blueprint $t) => $t->dropColumn('started_at'));
        Schema::table('clinic_notification_templates', fn (Blueprint $t) => $t->dropColumn('message_km'));
        Schema::dropIfExists('clinic_closures');
        Schema::dropIfExists('clinic_service_dentists');
        Schema::table('clinic_services', fn (Blueprint $t) => $t->dropColumn('description'));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('specialization'));
    }
};
