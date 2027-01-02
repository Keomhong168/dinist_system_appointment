<?php

namespace Tests\Feature;

use App\EmployeeRole;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class EmployeeAccountTest extends TestCase
{
    use LazilyRefreshDatabase;

    // Cover real account behavior independently of the prototype patient modules.
    private function staffManager(string $role = 'receptionist'): User
    {
        $actor = User::factory()->create(['role' => $role]);
        if ($role !== 'super_admin') {
            DB::table('clinic_staff_permissions')->insert(['user_id' => $actor->id, 'module' => 'staff', 'can_read' => true, 'can_write' => true]);
        }

        return $actor;
    }

    private function payload(array $overrides = []): array
    {
        return array_replace(['name' => 'Clinic Employee', 'email' => 'employee@example.test', 'role' => 'dentist', 'status' => 'active', 'password' => 'ValidPassword123!', 'password_confirmation' => 'ValidPassword123!'], $overrides);
    }

    public function test_guest_admin_request_redirects_to_login(): void
    {
        $this->get('/admin')->assertRedirect('/login');
    }

    // Check both accidental entry points for every staff role.
    #[TestWith(['super_admin'])]
    #[TestWith(['dentist'])]
    #[TestWith(['receptionist'])]
    public function test_staff_return_to_admin_from_public_pages(string $role): void
    {
        $this->actingAs(User::factory()->create(['role' => $role]));
        $this->get('/')->assertRedirect('/admin');
        $this->get('/mini-app')->assertRedirect('/admin');
        $this->get('/clinic/mini-app?lang=km')->assertRedirect('/admin');
    }

    #[TestWith(['super_admin'])]
    #[TestWith(['dentist'])]
    #[TestWith(['receptionist'])]
    public function test_each_role_can_open_the_admin_modules(string $role): void
    {
        $employee = User::factory()->create(['role' => $role]);
        $this->actingAs($employee)->get('/admin?page=patients')->assertOk()->assertSee('data-csrf=', false)->assertSee($employee->email);
    }

    public function test_missing_fields_are_rejected_without_creating_an_account(): void
    {
        $actor = $this->staffManager();
        $this->actingAs($actor)->postJson('/admin/employees', [])->assertUnprocessable()->assertJsonValidationErrors(['name', 'email', 'role', 'status', 'password']);
        $this->assertDatabaseCount('users', 1);
    }

    public function test_guest_employee_api_returns_401(): void
    {
        $this->getJson('/admin/employees')->assertUnauthorized();
    }

    public function test_staff_language_is_remembered_without_a_session(): void
    {
        $this->get('/login?lang=en')->assertPlainCookie('staff_language', 'en');
        $this->flushSession();
        $this->withUnencryptedCookie('staff_language', 'en')->get('/login')
            ->assertSee('Loading…')->assertSee('flags_language/khmer.png')->assertSee('flags_language/uk.svg');
        $this->get('/login?lang=km')->assertPlainCookie('staff_language', 'km')->assertSee('កំពុងផ្ទុក…');
        $this->withUnencryptedCookie('staff_language', 'invalid')->get('/login')->assertSee('កំពុងផ្ទុក…');
    }

    #[TestWith(['en', 'Sign in'])]
    #[TestWith(['km', 'ចូលប្រើប្រាស់'])]
    public function test_login_page_supports_both_languages(string $language, string $label): void
    {
        $this->get('/login?lang='.$language)->assertOk()->assertSee($label)->assertSee('name="csrf-token"', false);
    }

    #[TestWith(['super_admin'])]
    #[TestWith(['dentist'])]
    #[TestWith(['receptionist'])]
    public function test_each_active_role_can_sign_in(string $role): void
    {
        $employee = User::factory()->create(['role' => $role]);

        $this->postJson('/login', ['email' => $employee->email, 'password' => 'password'])->assertOk()->assertJsonStructure(['csrf_token', 'redirect']);

        $this->assertAuthenticatedAs($employee);
    }

    #[TestWith(['inactive'])]
    #[TestWith(['archived'])]
    public function test_inactive_or_archived_account_cannot_sign_in(string $status): void
    {
        $employee = User::factory()->create(['status' => $status]);

        $this->postJson('/login', ['email' => $employee->email, 'password' => 'password'])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertGuest();
    }

    public function test_wrong_password_is_rejected(): void
    {
        $employee = User::factory()->create();

        $this->postJson('/login', ['email' => $employee->email, 'password' => 'wrong'])->assertUnprocessable()->assertJsonPath('errors.email.0', 'The email or password is incorrect.');

        $this->assertGuest();
    }

    public function test_login_attempts_are_rate_limited(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/login', ['email' => 'rate-limit@example.test', 'password' => 'wrong'])->assertUnprocessable();
        }
        $this->postJson('/login', ['email' => 'rate-limit@example.test', 'password' => 'wrong'])->assertUnprocessable()->assertJsonPath('errors.email.0', 'Too many login attempts. Please try again later.');
    }

    public function test_deactivated_session_is_rejected(): void
    {
        $employee = User::factory()->create(['status' => 'inactive']);

        $this->actingAs($employee)->getJson('/admin/employees')->assertUnauthorized();

        $this->assertGuest();
    }

    public function test_logout_ends_the_session(): void
    {
        $employee = User::factory()->create();

        $this->actingAs($employee)->postJson('/logout')->assertNoContent();

        $this->assertGuest();
    }

    #[TestWith(['super_admin'])]
    #[TestWith(['dentist'])]
    #[TestWith(['receptionist'])]
    public function test_delegated_manager_can_create_a_dentist_with_limited_access(string $role): void
    {
        $actor = $this->staffManager($role);

        $response = $this->actingAs($actor)->postJson('/admin/employees', $this->payload())->assertCreated()->assertJsonPath('data.role', 'dentist')->assertJsonMissing(['permissions' => ['*']])->assertJsonPath('data.permissions', fn ($rules) => in_array('appointments:read', $rules, true) && ! in_array('staff:write', $rules, true))->assertJsonMissingPath('data.password');

        $employee = User::findOrFail($response->json('data.id'));
        $this->assertTrue(Hash::check('ValidPassword123!', $employee->password));
        $this->assertDatabaseHas('users', ['id' => $employee->id, 'email' => 'employee@example.test', 'role' => 'dentist']);
    }

    #[TestWith(['dentist'])]
    #[TestWith(['receptionist'])]
    public function test_both_regular_roles_can_update_other_accounts(string $role): void
    {
        $actor = $this->staffManager($role);
        $employee = User::factory()->create();
        $oldHash = $employee->password;

        $this->actingAs($actor)->putJson('/admin/employees/'.$employee->id, $this->payload(['password' => '', 'password_confirmation' => '', 'role' => 'receptionist']))->assertOk()->assertJsonPath('data.role', 'receptionist');

        $this->assertSame($oldHash, $employee->fresh()->password);
        $this->assertDatabaseHas('users', ['id' => $employee->id, 'name' => 'Clinic Employee']);
    }

    public function test_password_updates_are_hashed(): void
    {
        $actor = $this->staffManager();
        $employee = User::factory()->create();

        $this->actingAs($actor)->putJson('/admin/employees/'.$employee->id, $this->payload())->assertOk();

        $this->assertTrue(Hash::check('ValidPassword123!', $employee->fresh()->password));
    }

    #[TestWith(['dentist'])]
    #[TestWith(['receptionist'])]
    public function test_regular_roles_can_archive_and_restore_another_account(string $role): void
    {
        $actor = $this->staffManager($role);
        $employee = User::factory()->create();
        $this->actingAs($actor)->deleteJson('/admin/employees/'.$employee->id)->assertNoContent();
        $this->assertDatabaseHas('users', ['id' => $employee->id, 'status' => 'archived']);

        $this->putJson('/admin/employees/'.$employee->id, $this->payload(['status' => 'active']))->assertOk();
        $this->assertDatabaseHas('users', ['id' => $employee->id, 'status' => 'active']);
    }

    public function test_singleton_super_admin_cannot_be_archived(): void
    {
        $actor = $this->staffManager();
        $superAdmin = User::factory()->create(['role' => EmployeeRole::SuperAdmin]);

        $this->actingAs($actor)->deleteJson('/admin/employees/'.$superAdmin->id)->assertUnprocessable()->assertJsonPath('errors.role.0', 'The Super Admin account cannot be archived.');

        $this->assertDatabaseHas('users', ['id' => $superAdmin->id, 'role' => 'super_admin', 'status' => 'active']);
    }

    #[TestWith(['dentist', 'active'])]
    #[TestWith(['super_admin', 'inactive'])]
    #[TestWith(['super_admin', 'archived'])]
    public function test_super_admin_cannot_be_demoted_or_disabled(string $role, string $status): void
    {
        $superAdmin = User::factory()->create(['role' => EmployeeRole::SuperAdmin]);

        $this->actingAs($superAdmin)->putJson('/admin/employees/'.$superAdmin->id, $this->payload(['role' => $role, 'status' => $status]))->assertUnprocessable()->assertJsonValidationErrors('role');

        $this->assertDatabaseHas('users', ['id' => $superAdmin->id, 'role' => 'super_admin', 'status' => 'active']);
    }

    public function test_no_second_super_admin_can_be_created_through_the_api(): void
    {
        $actor = User::factory()->create(['role' => EmployeeRole::SuperAdmin]);

        $this->actingAs($actor)->postJson('/admin/employees', $this->payload(['role' => 'super_admin']))->assertUnprocessable()->assertJsonValidationErrors('role');

        $this->assertSame(1, User::where('role', EmployeeRole::SuperAdmin)->count());
    }

    public function test_regular_employee_cannot_be_promoted_to_super_admin(): void
    {
        $actor = User::factory()->create(['role' => EmployeeRole::SuperAdmin]);
        $employee = User::factory()->create();

        $this->actingAs($actor)->putJson('/admin/employees/'.$employee->id, $this->payload(['role' => 'super_admin']))->assertUnprocessable()->assertJsonValidationErrors('role');

        $this->assertDatabaseHas('users', ['id' => $employee->id, 'role' => 'receptionist']);
    }

    public function test_database_constraint_rejects_a_second_super_admin(): void
    {
        User::factory()->create(['role' => EmployeeRole::SuperAdmin]);
        $this->expectException(UniqueConstraintViolationException::class);
        User::factory()->create(['role' => EmployeeRole::SuperAdmin]);
    }

    public function test_setup_command_creates_only_one_super_admin(): void
    {
        $this->artisan('employees:create-super-admin', ['--email' => 'owner@example.test'])->assertSuccessful();
        $this->artisan('employees:create-super-admin', ['--email' => 'other@example.test'])->assertFailed();
        $this->assertSame(1, User::where('role', EmployeeRole::SuperAdmin)->count());
    }

    #[TestWith(['role', 'teacher'])]
    #[TestWith(['status', 'unknown'])]
    #[TestWith(['email', 'invalid'])]
    #[TestWith(['password', 'short'])]
    #[TestWith(['password_confirmation', 'mismatch'])]
    public function test_invalid_account_fields_return_422(string $field, string $value): void
    {
        $actor = $this->staffManager();
        $errorField = $field === 'password_confirmation' ? 'password' : $field;

        $this->actingAs($actor)->postJson('/admin/employees', $this->payload([$field => $value]))->assertUnprocessable()->assertJsonValidationErrors($errorField);

        $this->assertDatabaseCount('users', 1);
    }

    public function test_duplicate_email_is_rejected(): void
    {
        $actor = $this->staffManager();
        $actor->update(['email' => 'employee@example.test']);

        $this->actingAs($actor)->postJson('/admin/employees', $this->payload())->assertUnprocessable()->assertJsonPath('errors.email.0', 'This value is already in use.');
    }

    public function test_account_list_never_exposes_password_hashes(): void
    {
        $actor = $this->staffManager();

        $this->actingAs($actor)->getJson('/admin/employees')->assertOk()->assertJsonMissingPath('data.0.password')->assertJsonMissingPath('data.0.remember_token')->assertJsonMissingPath('data.0.super_admin_slot');
    }
}
