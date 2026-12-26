<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Keep clinical, financial and stock records separate with database references.
    public function up(): void
    {
        Schema::create('clinic_patients', function (Blueprint $t): void {
            $t->id();
            $t->string('first_name');
            $t->string('last_name');
            $t->string('khmer_name')->nullable();
            $t->string('gender', 10);
            $t->date('date_of_birth')->nullable();
            $t->string('phone', 30);
            $t->string('email')->nullable();
            $t->text('address')->nullable();
            $t->date('registered_on');
            $t->string('emergency_name')->nullable();
            $t->string('emergency_phone', 30)->nullable();
            $t->longText('photo_data')->nullable();
            $t->string('telegram_user_id', 30)->nullable()->unique();
            $t->string('status', 20)->default('active');
            $t->timestamps();
            $t->index('phone');
        });
        Schema::create('clinic_service_categories', function (Blueprint $t): void {
            $t->id();
            $t->string('name')->unique();
            $t->text('description')->nullable();
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::create('clinic_services', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('category_id')->constrained('clinic_service_categories');
            $t->string('name')->unique();
            $t->unsignedBigInteger('price_cents');
            $t->unsignedInteger('duration_minutes');
            $t->unsignedInteger('commission_bps')->default(0);
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::create('clinic_working_hours', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('doctor_id')->constrained('users');
            $t->unsignedTinyInteger('weekday');
            $t->time('start_time');
            $t->time('end_time');
            $t->string('status', 20)->default('active');
            $t->timestamps();
            $t->index(['doctor_id', 'weekday']);
        });
        Schema::table('clinic_appointments', function (Blueprint $t): void {
            $t->foreignId('patient_id')->nullable()->constrained('clinic_patients');
            $t->foreignId('service_id')->nullable()->constrained('clinic_services');
        });
        Schema::create('clinic_medical_history', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('patient_id')->constrained('clinic_patients');
            $t->string('blood_group', 10)->default('Unknown');
            $t->text('allergies')->nullable();
            $t->text('conditions')->nullable();
            $t->text('medications')->nullable();
            $t->text('notes')->nullable();
            $t->date('recorded_on');
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::create('clinic_treatments', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('patient_id')->constrained('clinic_patients');
            $t->foreignId('doctor_id')->constrained('users');
            $t->foreignId('service_id')->constrained('clinic_services');
            $t->foreignId('appointment_id')->nullable()->unique()->constrained('clinic_appointments');
            $t->text('notes')->nullable();
            $t->date('performed_on');
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::create('clinic_invoices', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('patient_id')->constrained('clinic_patients');
            $t->foreignId('doctor_id')->constrained('users');
            $t->foreignId('service_id')->constrained('clinic_services');
            $t->foreignId('appointment_id')->nullable()->unique()->constrained('clinic_appointments');
            $t->string('description');
            $t->unsignedBigInteger('amount_cents');
            $t->unsignedBigInteger('discount_cents')->default(0);
            $t->unsignedInteger('commission_bps')->default(0);
            $t->date('issued_on');
            $t->date('due_on');
            $t->string('currency', 3)->default('USD');
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::create('clinic_payments', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('invoice_id')->constrained('clinic_invoices');
            $t->unsignedBigInteger('amount_cents');
            $t->string('method', 30);
            $t->string('reference')->nullable()->unique();
            $t->date('paid_on');
            $t->string('status', 20)->default('posted');
            $t->text('reversal_reason')->nullable();
            $t->foreignId('created_by')->constrained('users');
            $t->timestamps();
            $t->index(['status', 'paid_on']);
        });
        Schema::create('clinic_materials', function (Blueprint $t): void {
            $t->id();
            $t->string('name')->unique();
            $t->string('category');
            $t->string('unit', 30);
            $t->decimal('quantity', 14, 3)->default(0);
            $t->decimal('minimum_stock', 14, 3)->default(0);
            $t->unsignedBigInteger('unit_cost_cents')->default(0);
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::create('clinic_material_movements', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('material_id')->constrained('clinic_materials');
            $t->foreignId('appointment_id')->nullable()->constrained('clinic_appointments');
            $t->string('type', 20);
            $t->decimal('quantity', 14, 3);
            $t->unsignedBigInteger('unit_cost_cents');
            $t->unsignedBigInteger('cost_cents');
            $t->date('occurred_on');
            $t->text('notes')->nullable();
            $t->string('status', 20)->default('posted');
            $t->foreignId('created_by')->constrained('users');
            $t->timestamps();
            $t->index(['status', 'type', 'occurred_on']);
        });
        Schema::create('clinic_expenses', function (Blueprint $t): void {
            $t->id();
            $t->string('description');
            $t->string('category');
            $t->unsignedBigInteger('amount_cents');
            $t->date('spent_on');
            $t->string('status', 20)->default('posted');
            $t->text('reversal_reason')->nullable();
            $t->foreignId('created_by')->constrained('users');
            $t->timestamps();
            $t->index(['status', 'spent_on']);
        });
        Schema::create('clinic_access_codes', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('patient_id')->constrained('clinic_patients');
            $t->string('code_hash', 64)->unique();
            $t->timestamp('expires_at');
            $t->timestamp('used_at')->nullable();
            $t->timestamp('revoked_at')->nullable();
            $t->foreignId('created_by')->constrained('users');
            $t->timestamps();
        });
        Schema::create('clinic_settings', function (Blueprint $t): void {
            $t->id();
            $t->string('section')->unique();
            $t->longText('value');
            $t->timestamps();
        });
        Schema::create('clinic_notification_templates', function (Blueprint $t): void {
            $t->id();
            $t->string('event', 40)->unique();
            $t->text('message');
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::create('clinic_notification_rules', function (Blueprint $t): void {
            $t->id();
            $t->string('event', 40)->unique();
            $t->unsignedInteger('reminder_hours')->default(24);
            $t->string('status', 20)->default('active');
            $t->timestamps();
        });
        Schema::create('clinic_role_permissions', function (Blueprint $t): void {
            $t->id();
            $t->string('role', 30);
            $t->string('module', 40);
            $t->boolean('can_read')->default(true);
            $t->boolean('can_write')->default(true);
            $t->timestamps();
            $t->unique(['role', 'module']);
        });
        Schema::create('clinic_notification_attempts', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('notification_id')->constrained('clinic_notification_logs');
            $t->string('status', 20);
            $t->string('telegram_message_id')->nullable();
            $t->text('error')->nullable();
            $t->timestamp('sent_at')->nullable();
            $t->timestamps();
        });
        Schema::create('clinic_audit_logs', function (Blueprint $t): void {
            $t->id();
            $t->foreignId('user_id')->nullable()->constrained('users');
            $t->string('action', 20);
            $t->string('module');
            $t->string('record_id')->nullable();
            $t->string('ip_address', 45)->nullable();
            $t->timestamp('created_at');
            $t->index('created_at');
        });
        // Seed configuration only; patient and accounting records always start empty.
        $now = now();
        foreach (['clinic-settings' => ['clinic_name' => 'Dinist system', 'address' => '', 'phone' => '', 'timezone' => 'Asia/Phnom_Penh', 'currency' => 'USD'], 'booking-rules' => ['advance_days' => 90, 'minimum_notice_hours' => 0, 'cancellation_notice_hours' => 0, 'require_working_hours' => false], 'telegram-bot' => ['bot_username' => '', 'mini_app_url' => '', 'admin_chat_ids' => '', 'enabled' => true, 'bot_token' => null]] as $section => $value) {
            DB::table('clinic_settings')->insert(['section' => $section, 'value' => json_encode($value), 'created_at' => $now, 'updated_at' => $now]);
        }
        foreach (['booking_received' => 'Your booking request has been received. Pending clinic approval.', 'approved' => 'Your appointment is confirmed.', 'declined' => 'Your booking request was declined.', 'rescheduled' => 'Your appointment has been rescheduled and confirmed.', 'cancelled' => 'Your appointment has been cancelled.', 'request_declined' => 'Your change request was declined. Your original appointment remains confirmed.', 'reminder' => 'Appointment reminder.', 'admin_booking' => 'New booking request: {patient}.'] as $event => $message) {
            DB::table('clinic_notification_templates')->insert(['event' => $event, 'message' => $message.'\n{service} — {date} {time} ({timezone}).', 'status' => 'active', 'created_at' => $now, 'updated_at' => $now]);
            DB::table('clinic_notification_rules')->insert(['event' => $event, 'reminder_hours' => 24, 'status' => 'active', 'created_at' => $now, 'updated_at' => $now]);
        }
        foreach (['dentist', 'receptionist'] as $role) {
            foreach (['dashboard', 'appointments', 'patients', 'staff', 'services', 'finance', 'inventory', 'settings'] as $module) {
                DB::table('clinic_role_permissions')->insert(['role' => $role, 'module' => $module, 'can_read' => true, 'can_write' => true, 'created_at' => $now, 'updated_at' => $now]);
            }
        }
    }

    public function down(): void
    {
        foreach (['clinic_notification_attempts', 'clinic_audit_logs', 'clinic_role_permissions', 'clinic_notification_rules', 'clinic_notification_templates', 'clinic_settings', 'clinic_access_codes', 'clinic_expenses', 'clinic_material_movements', 'clinic_materials', 'clinic_payments', 'clinic_invoices', 'clinic_treatments', 'clinic_medical_history'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('clinic_appointments', function (Blueprint $t): void {
            $t->dropConstrainedForeignId('patient_id');
            $t->dropConstrainedForeignId('service_id');
        });
        foreach (['clinic_working_hours', 'clinic_services', 'clinic_service_categories', 'clinic_patients'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
