<?php

namespace App\Http\Resources;

use App\EmployeeRole;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;

class EmployeeResource extends JsonResource
{
    // Never expose password hashes or the internal singleton slot.
    public function toArray(Request $request): array
    {
        // Cache the role catalogue once per request, including list responses.
        if (! $request->attributes->has('clinic_role_permissions')) {
            $request->attributes->set('clinic_role_permissions', DB::table('clinic_role_permissions')->get()->groupBy('role'));
        }
        $rules = $request->attributes->get('clinic_role_permissions')->get($this->role->value, collect());
        // Merge individual overrides into the displayed effective account permissions.
        if (! $request->attributes->has('clinic_staff_permissions')) {
            $request->attributes->set('clinic_staff_permissions', DB::table('clinic_staff_permissions')->get()->groupBy('user_id'));
        }
        $overrides = $request->attributes->get('clinic_staff_permissions')->get($this->id, collect())->keyBy('module');
        $rules = $rules->map(fn ($rule) => $overrides->get($rule->module, $rule));
        $full = $this->role === EmployeeRole::SuperAdmin || ($rules->count() === 9 && $rules->every(fn ($row) => $row->can_read && $row->can_write));
        $permissions = $full ? ['*'] : $rules->flatMap(fn ($row) => array_merge($row->can_read ? [$row->module.':read'] : [], $row->can_write ? [$row->module.':write'] : []))->values()->all();

        return ['id' => $this->id, 'employee_id' => sprintf('EMP-%03d', $this->id), 'name' => $this->name, 'khmer_name' => $this->khmer_name, 'email' => $this->email, 'specialization' => $this->specialization, 'phone' => $this->phone, 'joined_at' => $this->joined_at?->toDateString(), 'role' => $this->role->value, 'role_label' => $this->role->label(), 'status' => $this->status, 'permissions' => $permissions];
    }
}
