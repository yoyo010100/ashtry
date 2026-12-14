<?php

namespace Tests\Feature\Auth;

use App\Models\Admin;
use Database\Factories\AdminFactory;
use Illuminate\Support\Facades\Route;
use LogicException;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Support\InteractsWithPortals;
use Tests\TestCase;

class AdminAuthorizationTest extends TestCase
{
    use InteractsWithPortals;

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables('admin_permissions', 'auth_settings', 'login_attempts');

        Route::middleware(['web', 'admin'])->group(function (): void {
            Route::get('/superadmin/settings', fn () => 'opened')->middleware('admin.role:super');
            Route::get('/admin/back-office', fn () => 'opened')->middleware('admin.role:admin');
            Route::get('/admin/orders', fn () => 'opened')->middleware('admin.permission:orders');
            Route::get('/admin/salaries', fn () => 'opened')->middleware('admin.permission:staff,staff_salaries');
        });
    }

    public function test_admin_has_only_the_permissions_granted_to_them(): void
    {
        Admin::factory()->withPermissions('finances')->create();
        $admin = Admin::factory()->withPermissions('orders', 'staff')->create();

        $this->assertFalse($admin->isSuperAdmin());
        $this->assertTrue($admin->hasPermission('orders'));
        $this->assertTrue($admin->hasPermission('staff'));
        $this->assertFalse($admin->hasPermission('staff_salaries'));
        $this->assertFalse($admin->hasPermission('finances'));
    }

    #[TestWith(['orders'])]
    #[TestWith(['finances'])]
    #[TestWith(['staff_salaries'])]
    public function test_super_admin_has_every_permission_without_a_grant(string $permission): void
    {
        $superAdmin = Admin::factory()->superAdmin()->create();

        $this->assertTrue($superAdmin->isSuperAdmin());
        $this->assertTrue($superAdmin->hasPermission($permission));
        $this->assertDatabaseCount('admin_permissions', 0);
    }

    public function test_one_permission_model_cannot_be_deleted_on_its_own(): void
    {
        $admin = Admin::factory()->withPermissions('orders', 'staff')->create();

        try {
            $admin->permissions->first()->delete();
            $this->fail('The deletion was expected to be refused.');
        } catch (LogicException) {
            $this->assertDatabaseCount('admin_permissions', 2);
        }
    }

    #[TestWith(['/superadmin/settings'])]
    #[TestWith(['/admin/back-office'])]
    #[TestWith(['/admin/orders'])]
    #[TestWith(['/admin/salaries'])]
    public function test_super_admin_opens_every_route(string $uri): void
    {
        $this->signInAs(Admin::factory()->superAdmin());

        $this->browse('GET', $uri)->assertOk()->assertSeeText('opened');
    }

    public function test_admin_opens_the_routes_of_their_role_and_permissions(): void
    {
        $this->signInAs(Admin::factory()->withPermissions('orders', 'staff', 'staff_salaries'));

        $this->browse('GET', '/admin/back-office')->assertOk();
        $this->browse('GET', '/admin/orders')->assertOk();
        $this->browse('GET', '/admin/salaries')->assertOk();
    }

    #[TestWith(['/superadmin/settings', 'You do not have access to this area.'], 'role')]
    #[TestWith(['/admin/orders', 'You do not have permission to do this.'], 'permission not granted')]
    #[TestWith(['/admin/salaries', 'You do not have permission to do this.'], 'only one of two permissions granted')]
    public function test_admin_gets_403_without_the_role_or_permission(string $uri, string $message): void
    {
        $this->signInAs(Admin::factory()->withPermissions('staff'));

        $this->browse('GET', $uri)->assertForbidden();
        $this->withServerVariables(['HTTP_ACCEPT' => 'application/json'])
            ->browse('GET', $uri)
            ->assertForbidden()
            ->assertJsonPath('message', $message);
    }

    public function test_revoked_permission_applies_from_the_next_request(): void
    {
        $admin = $this->signInAs(Admin::factory()->withPermissions('orders'));
        $this->browse('GET', '/admin/orders')->assertOk();

        $admin->permissions()->where('permission', 'orders')->delete();

        $this->browse('GET', '/admin/orders')->assertForbidden();
    }

    #[TestWith(['admin.role:super'])]
    #[TestWith(['admin.permission:orders'])]
    public function test_role_and_permission_checks_refuse_a_guest_on_their_own(string $middleware): void
    {
        Route::middleware(['web', $middleware])->get('/admin/unprotected', fn () => 'opened');

        $this->browse('GET', '/admin/unprotected')->assertForbidden();
    }

    public function test_superadmin_route_sends_a_guest_to_the_admin_login(): void
    {
        $this->browse('GET', '/superadmin/settings')->assertRedirect('/admin/login');
    }

    private function signInAs(AdminFactory $factory): Admin
    {
        $admin = $factory->create();

        $this->browse('POST', '/admin/login', ['email' => $admin->email, 'password' => 'password'])
            ->assertRedirect('/admin/dashboard');

        return $admin;
    }
}
