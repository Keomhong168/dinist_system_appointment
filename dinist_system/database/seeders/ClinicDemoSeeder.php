<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class ClinicDemoSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            throw new RuntimeException('ClinicDemoSeeder is for local and testing environments only.');
        }

        DB::transaction(function (): void {
            if (! User::query()->where('role', 'super_admin')->exists()) {
                $this->staff('super_admin', 'Demo Super Admin', 'admin');
            }

            $dentist = $this->staff('dentist', 'Demo Dentist', 'dentist');
            $this->staff('receptionist', 'Demo Receptionist', 'receptionist');

            // Preserve customized profiles only in the single-patient preview database.
            $identity = DB::getDefaultConnection() === 'clinic_demo'
                ? ['id' => 1]
                : ['email' => 'patient@clinic-demo.test'];
            $patientId = $this->demoRecord('clinic_patients', $identity, [
                'email' => 'patient@clinic-demo.test',
                'first_name' => 'Demo',
                'last_name' => 'Patient',
                'gender' => 'Other',
                'phone' => '000000000',
                'registered_on' => today()->toDateString(),
            ]);

            $categoryId = $this->demoRecord('clinic_service_categories', ['name' => 'Demo Preventive Care']);
            $serviceId = $this->demoRecord('clinic_services', ['name' => 'Demo Dental Exam'], [
                'category_id' => $categoryId,
                'price_cents' => 2500,
                'duration_minutes' => 30,
            ]);
            $this->demoRecord('clinic_services', ['name' => 'Demo Dental Cleaning'], [
                'category_id' => $categoryId,
                'price_cents' => 4500,
                'duration_minutes' => 45,
            ]);

            foreach (range(1, 5) as $weekday) {
                $this->demoRecord('clinic_working_hours', [
                    'doctor_id' => $dentist->id,
                    'weekday' => $weekday,
                    'start_time' => '09:00:00',
                    'end_time' => '17:00:00',
                ]);
            }

            $this->demoRecord('clinic_invoices', [
                'patient_id' => $patientId,
                'description' => 'Demo Dental Exam Invoice',
            ], [
                'doctor_id' => $dentist->id,
                'service_id' => $serviceId,
                'amount_cents' => 2500,
                'issued_on' => today()->toDateString(),
                'due_on' => today()->addDays(14)->toDateString(),
            ]);
        });
    }

    private function staff(string $role, string $name, string $account): User
    {
        $user = User::query()->firstOrCreate(['email' => $account.'@clinic-demo.test'], [
            'name' => $name,
            'role' => $role,
            'password' => Hash::make('ClinicDemoLocal-2026'),
        ]);

        if ($user->role->value !== $role) {
            throw new RuntimeException('An existing demo email belongs to a different staff role.');
        }

        return $user;
    }

    private function demoRecord(string $table, array $identity, array $values = []): int
    {
        $query = DB::table($table);
        $id = (clone $query)->where($identity)->value('id');

        return $id ?? $query->insertGetId($identity + $values + [
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }
}
