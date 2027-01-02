<?php

namespace App\Http\Controllers;

use App\EmployeeRole;
use App\Http\Requests\EmployeeRequest;
use App\Http\Resources\EmployeeResource;
use App\Models\User;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;
use Illuminate\Validation\ValidationException;

class EmployeeController extends Controller
{
    // ClinicAccess checks employee list and management grants.
    public function index(): AnonymousResourceCollection
    {
        return EmployeeResource::collection(User::query()->orderByDesc('id')->get());
    }

    public function store(EmployeeRequest $request): EmployeeResource
    {
        $data = $request->validated();
        if ($data['role'] === EmployeeRole::SuperAdmin->value) {
            throw ValidationException::withMessages(['role' => 'Only one Super Admin is allowed. Use the setup command for the initial account.']);
        }

        return new EmployeeResource(User::create($data));
    }

    public function show(User $employee): EmployeeResource
    {
        return new EmployeeResource($employee);
    }

    public function update(EmployeeRequest $request, User $employee): EmployeeResource
    {
        $data = $request->validated();
        abort_if($employee->role === EmployeeRole::SuperAdmin && $request->user()->id !== $employee->id, 403);
        // Preserve the single active super admin without limiting other role permissions.
        if ($employee->role === EmployeeRole::SuperAdmin && ($data['role'] !== EmployeeRole::SuperAdmin->value || $data['status'] !== 'active')) {
            throw ValidationException::withMessages(['role' => 'The Super Admin must remain active and keep this role.']);
        }
        if ($employee->role !== EmployeeRole::SuperAdmin && $data['role'] === EmployeeRole::SuperAdmin->value) {
            throw ValidationException::withMessages(['role' => 'Only one Super Admin is allowed.']);
        }
        if (empty($data['password'])) {
            unset($data['password']);
        }
        $employee->update($data);

        return new EmployeeResource($employee->refresh());
    }

    // Delete archives the account so the existing admin workflow stays reversible.
    public function destroy(User $employee): Response
    {
        if ($employee->role === EmployeeRole::SuperAdmin) {
            throw ValidationException::withMessages(['role' => 'The Super Admin account cannot be archived.']);
        }
        $employee->update(['status' => 'archived']);

        return response()->noContent();
    }
}
