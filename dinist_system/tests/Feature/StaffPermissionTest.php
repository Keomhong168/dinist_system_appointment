<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class StaffPermissionTest extends TestCase
{
    use LazilyRefreshDatabase;

    // Test effective staff access through the same endpoints used by the dashboard.
    #[TestWith(['dentist'])]
    #[TestWith(['receptionist'])]
    public function test_super_admin_can_grant_individual_access_without_changing_the_whole_role(string $role): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $staff = User::factory()->create(['role' => $role]);
        $peer = User::factory()->create(['role' => $role]);
        DB::table('clinic_role_permissions')->where('role', $role)->where('module', 'finance')->update(['can_read' => false, 'can_write' => false]);
        $this->actingAs($admin)->postJson('/admin/clinic/modules/staff-permissions', ['user_id' => $staff->id, 'module' => 'finance', 'can_read' => 1, 'can_write' => 1])->assertCreated();
        $this->actingAs($staff)->getJson('/admin/clinic/modules/payments')->assertOk();
        $this->getJson('/admin/clinic/bootstrap')->assertOk()->assertJsonPath('permissions.finance.write', true);
        $this->actingAs($peer)->getJson('/admin/clinic/modules/payments')->assertForbidden();
        $this->assertDatabaseHas('clinic_role_permissions', ['role' => $role, 'module' => 'finance', 'can_write' => false]);
    }

    public function test_read_only_override_blocks_writes_and_is_reflected_in_staff_details(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $staff = User::factory()->create(['role' => 'dentist']);
        $record = $this->actingAs($admin)->postJson('/admin/clinic/modules/staff-permissions', ['user_id' => $staff->id, 'module' => 'finance', 'can_read' => 1, 'can_write' => 0])->assertCreated()->json('data.id');
        $response = $this->getJson('/admin/employees/'.$staff->id)->assertOk();
        $this->assertContains('finance:read', $response->json('data.permissions'));
        $this->assertNotContains('finance:write', $response->json('data.permissions'));
        $this->actingAs($staff)->getJson('/admin/clinic/modules/payments')->assertOk();
        $this->postJson('/admin/clinic/modules/payments', [])->assertForbidden();
        $this->actingAs($admin)->putJson('/admin/clinic/modules/staff-permissions/'.$record, ['user_id' => $staff->id, 'module' => 'finance', 'can_read' => 1, 'can_write' => 1])->assertOk();
        $this->actingAs($staff)->postJson('/admin/clinic/modules/payments', [])->assertUnprocessable();
    }

    public function test_resetting_an_override_restores_role_defaults_and_is_audited(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $staff = User::factory()->create(['role' => 'receptionist']);
        $id = $this->actingAs($admin)->postJson('/admin/clinic/modules/staff-permissions', ['user_id' => $staff->id, 'module' => 'inventory', 'can_read' => 0, 'can_write' => 0])->assertCreated()->json('data.id');
        $this->actingAs($staff)->getJson('/admin/clinic/modules/material-stock')->assertForbidden();
        $this->actingAs($admin)->postJson('/admin/clinic/modules/staff-permissions/'.$id.'/actions', ['action' => 'inherit'])->assertOk()->assertJsonPath('data.inherited', true);
        $this->actingAs($staff)->getJson('/admin/clinic/modules/material-stock')->assertOk();
        $this->assertDatabaseHas('clinic_audit_logs', ['module' => 'staff-permissions', 'action' => 'INHERIT', 'record_id' => (string) $id]);
    }

    public function test_regular_staff_cannot_read_or_change_account_permissions(): void
    {
        $staff = User::factory()->create(['role' => 'dentist']);
        $this->actingAs($staff);
        $this->getJson('/admin/clinic/modules/staff-permissions')->assertForbidden();
        $this->postJson('/admin/clinic/modules/staff-permissions', ['user_id' => $staff->id, 'module' => 'finance', 'can_read' => 1, 'can_write' => 1])->assertForbidden();
        $this->putJson('/admin/clinic/modules/staff-permissions/1', [])->assertForbidden();
        $this->postJson('/admin/clinic/modules/staff-permissions/1/actions', ['action' => 'inherit'])->assertForbidden();
    }

    public function test_duplicate_overrides_write_without_read_and_super_admin_targets_are_rejected(): void
    {
        $admin = User::factory()->create(['role' => 'super_admin']);
        $staff = User::factory()->create(['role' => 'dentist']);
        $this->actingAs($admin);
        $this->postJson('/admin/clinic/modules/staff-permissions', ['user_id' => $admin->id, 'module' => 'staff', 'can_read' => 0, 'can_write' => 0])->assertUnprocessable()->assertJsonValidationErrors('user_id');
        $this->postJson('/admin/clinic/modules/staff-permissions', ['user_id' => $staff->id, 'module' => 'finance', 'can_read' => 0, 'can_write' => 1])->assertUnprocessable()->assertJsonValidationErrors('can_write');
        $payload = ['user_id' => $staff->id, 'module' => 'finance', 'can_read' => 1, 'can_write' => 1];
        $this->postJson('/admin/clinic/modules/staff-permissions', $payload)->assertCreated();
        $this->postJson('/admin/clinic/modules/staff-permissions',$payload)->assertUnprocessable()->assertJsonValidationErrors('module');
    }
}
