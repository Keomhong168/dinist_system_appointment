<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    // Persist approval state and delivery evidence independently.
    public function up(): void
    {
        Schema::create('clinic_appointments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('doctor_id')->constrained('users');
            $table->string('patient_name');
            $table->string('telegram_chat_id', 30)->nullable();
            $table->string('service');
            $table->date('appointment_date');
            $table->time('start_time');
            $table->time('end_time');
            $table->string('source', 20)->default('clinic');
            $table->string('status', 30)->default('pending');
            $table->string('request_type', 20)->nullable();
            $table->date('requested_date')->nullable();
            $table->time('requested_start_time')->nullable();
            $table->time('requested_end_time')->nullable();
            $table->unsignedInteger('revision')->default(0);
            $table->timestamps();
            $table->index(['doctor_id', 'appointment_date', 'status'], 'clinic_doctor_slot');
        });
        Schema::create('clinic_notification_logs', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('appointment_id')->constrained('clinic_appointments');
            $table->string('event', 40);
            $table->string('recipient', 30)->nullable();
            $table->string('status', 20)->default('pending');
            $table->string('event_key')->unique();
            $table->text('message');
            $table->string('telegram_message_id')->nullable();
            $table->text('error')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clinic_notification_logs');
        Schema::dropIfExists('clinic_appointments');
    }
};
