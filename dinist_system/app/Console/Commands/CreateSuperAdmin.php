<?php

namespace App\Console\Commands;

use App\EmployeeRole;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class CreateSuperAdmin extends Command
{
    protected $signature = 'employees:create-super-admin {--name=Super Admin} {--email=}';

    protected $description = 'Create the single Super Admin with a generated initial password';

    // Bootstrap only through the CLI; never offer public super-admin registration.
    public function handle(): int
    {
        if (User::where('role', EmployeeRole::SuperAdmin)->exists()) {
            $this->error('A Super Admin already exists. No account was changed.');

            return self::FAILURE;
        }
        $data = ['name' => $this->option('name'), 'email' => $this->option('email')];
        $validator = Validator::make($data, ['name' => ['required', 'string', 'max:255'], 'email' => ['required', 'email', 'max:255', 'unique:users,email']]);
        if ($validator->fails()) {
            $this->error($validator->errors()->first());

            return self::FAILURE;
        }
        $password = Str::password(20);
        try {
            User::create([...$data, 'password' => $password, 'role' => EmployeeRole::SuperAdmin, 'status' => 'active']);
        } catch (UniqueConstraintViolationException) {
            $this->error('A Super Admin or this email already exists. No account was changed.');

            return self::FAILURE;
        }
        $this->info('Super Admin created. Save these initial credentials securely.');
        $this->line('Email: '.$data['email']);
        $this->line('Password: '.$password);

        return self::SUCCESS;
    }
}
