<?php

namespace App;

// Share the supported clinic account roles across storage and validation.
enum EmployeeRole: string
{
    case SuperAdmin = 'super_admin';
    case Dentist = 'dentist';
    case Receptionist = 'receptionist';

    public function label(): string
    {
        return match ($this) {
            self::SuperAdmin => 'Super Admin',
            self::Dentist => 'Dentist',
            self::Receptionist => 'Receptionist',
        };
    }
}
