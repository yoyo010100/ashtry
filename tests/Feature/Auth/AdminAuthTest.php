<?php

namespace Tests\Feature\Auth;

use App\Models\Admin;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Support\InteractsWithPortals;
use Tests\TestCase;

class AdminAuthTest extends TestCase
{
    use InteractsWithPortals;

    private const EMAIL = 'staff@example.com';

    private const PASSWORD = 'correct horse';

    private const INVALID_CREDENTIALS = 'These credentials do not match our records.';

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables('auth_settings', 'login_attempts');

        Route::middleware(['web', 'admin'])->get('/admin/orders', fn () => 'orders');
    }

    public function test_login_signs_in_resets_failures_and_records_the_attempt(): void
    {
        $this->freezeSecond();
        $admin = $this->createAdmin(['failed_login_attempts' => 3]);
        $this->withHeader('User-Agent', 'AdminAuthTest/1.0');

        $this->postJson('/admin/login', ['email' => ' Staff@Example.com', 'password' => self::PASSWORD])
            ->assertOk()
            ->assertExactJson([
                'message' => 'Signed in.',
                'user' => [
                    'id' => $admin->id,
                    'name' => $admin->name,
                    'email' => self::EMAIL,
                    'role' => 'admin',
                    'must_change_password' => false,
                ],
            ]);

        $this->assertAuthenticatedAs($admin, 'admin');
        $this->assertGuest('customer');
        $this->assertGuest('vendor');
        $admin->refresh();
        $this->assertSame(0, $admin->failed_login_attempts);
        $this->assertTrue($admin->last_login_at->equalTo(now()));
        $this->assertDatabaseCount('login_attempts', 1);
        $this->assertDatabaseHas('login_attempts', [
            'guard' => 'admin',
            'email' => self::EMAIL,
            'ip_address' => '127.0.0.1',
            'was_successful' => 1,
            'user_agent' => 'AdminAuthTest/1.0',
        ]);
    }

    public function test_login_replaces_the_session_id_and_returns_to_the_requested_page(): void
    {
        $this->createAdmin();
        $before = $this->browse('GET', '/admin/orders')->getCookie('ashtry-session-admin')->getValue();

        $after = $this->login()->assertRedirect('/admin/orders')->getCookie('ashtry-session-admin')->getValue();

        $this->assertNotSame($before, $after);
        $this->browse('GET', '/admin/orders')->assertOk()->assertSeeText('orders');
    }

    public function test_login_is_rejected_for_a_deactivated_admin(): void
    {
        $this->createAdmin(['is_active' => false]);

        $this->postJson('/admin/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => self::INVALID_CREDENTIALS]);

        $this->assertGuest('admin');
        $this->assertFailedAttempts(1);
    }

    public function test_login_records_an_attempt_for_an_unknown_email(): void
    {
        $this->postJson('/admin/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => self::INVALID_CREDENTIALS]);

        $this->assertFailedAttempts(1);
    }

    public function test_account_locks_at_the_limit_and_blocks_even_the_right_password(): void
    {
        DB::table('auth_settings')->insert(['max_login_attempts' => 3, 'lockout_minutes' => 15]);
        $admin = $this->createAdmin();

        foreach ([1, 2] as $attempt) {
            $this->postJson('/admin/login', ['email' => self::EMAIL, 'password' => 'wrong'])->assertUnprocessable();
            $this->assertSame($attempt, $admin->fresh()->failed_login_attempts);
            $this->assertNull($admin->fresh()->locked_until);
        }

        $this->postJson('/admin/login', ['email' => self::EMAIL, 'password' => 'wrong'])->assertUnprocessable();
        $this->assertTrue($admin->fresh()->locked_until->isFuture());

        $this->postJson('/admin/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => self::INVALID_CREDENTIALS]);

        $this->assertGuest('admin');
        $this->assertFailedAttempts(4);
    }

    public function test_an_expired_lock_lets_the_right_password_in(): void
    {
        $admin = $this->createAdmin(['failed_login_attempts' => 5, 'locked_until' => now()->addMinutes(15)]);

        $this->travel(16)->minutes();
        $this->postJson('/admin/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->assertOk();

        $this->assertSame(0, $admin->fresh()->failed_login_attempts);
        $this->assertNull($admin->fresh()->locked_until);
    }

    public function test_an_expired_lock_restarts_the_count_of_wrong_passwords(): void
    {
        $admin = $this->createAdmin(['failed_login_attempts' => 5, 'locked_until' => now()->addMinutes(15)]);

        $this->travel(16)->minutes();
        $this->postJson('/admin/login', ['email' => self::EMAIL, 'password' => 'wrong'])->assertUnprocessable();

        $this->assertSame(1, $admin->fresh()->failed_login_attempts);
        $this->assertNull($admin->fresh()->locked_until);
    }

    public function test_deactivation_mid_session_signs_the_admin_out_on_every_device(): void
    {
        $admin = $this->createAdmin();
        $this->login();
        $this->switchDevice();
        $this->login();
        $this->browse('GET', '/admin/orders')->assertOk();
        $this->assertSame(2, $this->sessionCount($admin));

        $admin->forceFill(['is_active' => false])->save();

        $this->browse('GET', '/admin/orders')
            ->assertRedirect('/admin/login')
            ->assertSessionHasErrors(['email' => 'Your admin account is not active.']);
        $this->assertSame(0, $this->sessionCount($admin));
        $this->assertSignedOut('admin');
    }

    public function test_deactivation_mid_session_returns_403_for_a_json_request(): void
    {
        $admin = $this->createAdmin();
        $this->login();
        $admin->forceFill(['is_active' => false])->save();

        $this->withServerVariables(['HTTP_ACCEPT' => 'application/json'])
            ->browse('GET', '/admin/orders')
            ->assertForbidden()
            ->assertExactJson(['message' => 'Your admin account is not active.']);

        $this->assertSame(0, $this->sessionCount($admin));
    }

    public function test_session_expires_after_the_configured_hours_despite_activity(): void
    {
        $this->freezeSecond();
        DB::table('auth_settings')->insert(['admin_session_hours' => 1]);
        $this->createAdmin();
        $this->login();

        $this->travel(59)->minutes();
        $this->browse('GET', '/admin/orders')->assertOk();

        $this->travel(1)->minutes();
        $this->browse('GET', '/admin/orders')
            ->assertRedirect('/admin/login')
            ->assertSessionHasErrors(['email' => 'Your session has expired. Please sign in again.']);
        $this->assertSignedOut('admin');
    }

    public function test_an_expired_session_ends_without_signing_out_other_devices(): void
    {
        $this->freezeSecond();
        DB::table('auth_settings')->insert(['admin_session_hours' => 1]);
        $admin = $this->createAdmin();
        $this->login();
        $oldDevice = $this->switchDevice();
        $this->travel(30)->minutes();
        $this->login();

        $this->travel(30)->minutes();
        $newDevice = $this->switchDevice($oldDevice);
        $this->browse('GET', '/admin/orders')->assertRedirect('/admin/login');

        $this->assertSame(1, $this->sessionCount($admin));
        $this->switchDevice($newDevice);
        $this->browse('GET', '/admin/orders')->assertOk();
    }

    public function test_an_expired_session_returns_401_for_a_json_request(): void
    {
        DB::table('auth_settings')->insert(['admin_session_hours' => 1]);
        $this->createAdmin();
        $this->login();

        $this->travel(61)->minutes();

        $this->withServerVariables(['HTTP_ACCEPT' => 'application/json'])
            ->browse('GET', '/admin/orders')
            ->assertUnauthorized()
            ->assertExactJson(['message' => 'Your session has expired. Please sign in again.']);
    }

    public function test_changing_the_password_does_not_extend_the_session(): void
    {
        DB::table('auth_settings')->insert(['admin_session_hours' => 1]);
        $this->createAdmin();
        $this->login();

        $this->travel(40)->minutes();
        $this->changePassword()->assertRedirect('/admin/dashboard');
        $this->travel(21)->minutes();

        $this->browse('GET', '/admin/orders')->assertRedirect('/admin/login');
    }

    public function test_a_session_without_a_sign_in_time_counts_as_expired(): void
    {
        Route::middleware('web')->post('/admin/other-login', fn () => Auth::guard('admin')->loginUsingId(7)->id);
        $this->createAdmin(['id' => 7]);
        $this->browse('POST', '/admin/other-login')->assertOk();

        $this->browse('GET', '/admin/orders')->assertRedirect('/admin/login');
    }

    public function test_a_temporary_password_opens_only_the_password_page(): void
    {
        Route::middleware(['web', 'admin'])->get('/admin/password/change', fn () => 'change password');
        $this->createAdmin(['must_change_password' => true]);

        $this->login()->assertRedirect('/admin/password/change');

        $this->browse('GET', '/admin/password/change')->assertOk()->assertSeeText('change password');
        $this->browse('GET', '/admin/orders')->assertRedirect('/admin/password/change');
        $this->withServerVariables(['HTTP_ACCEPT' => 'application/json'])
            ->browse('GET', '/admin/orders')
            ->assertForbidden()
            ->assertExactJson(['message' => 'You must change your password before continuing.']);
    }

    public function test_changing_a_temporary_password_opens_the_portal_and_signs_out_other_devices(): void
    {
        $admin = $this->createAdmin(['must_change_password' => true]);
        $this->login();
        $this->switchDevice();
        $this->login();
        $this->assertSame(2, $this->sessionCount($admin));

        $this->changePassword()->assertRedirect('/admin/dashboard');

        $this->assertSame(1, $this->sessionCount($admin));
        $this->browse('GET', '/admin/orders')->assertOk();
        $admin->refresh();
        $this->assertFalse($admin->must_change_password);
        $this->assertNotNull($admin->password_changed_at);
        $this->assertTrue(Hash::check('brand new password', $admin->password));
    }

    /**
     * @param  array<string, string>  $input
     */
    #[TestWith([['current_password' => 'wrong'], 'current_password', 'The current password is incorrect.'], 'wrong current password')]
    #[TestWith([['password' => 'short', 'password_confirmation' => 'short'], 'password', 'The password must be at least 12 characters.'], 'too short')]
    #[TestWith([['password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD], 'password', 'The new password must be different from the current password.'], 'unchanged')]
    #[TestWith([['password_confirmation' => 'something else'], 'password', 'The password field confirmation does not match.'], 'not confirmed')]
    public function test_an_invalid_password_change_is_rejected(array $input, string $field, string $message): void
    {
        DB::table('auth_settings')->insert(['min_password_length' => 12]);
        $admin = $this->createAdmin(['must_change_password' => true]);
        $this->login();

        $this->changePassword($input)->assertSessionHasErrors([$field => $message]);

        $admin->refresh();
        $this->assertTrue($admin->must_change_password);
        $this->assertTrue(Hash::check(self::PASSWORD, $admin->password));
    }

    public function test_changing_the_password_requires_a_login(): void
    {
        $this->postJson('/admin/password/change')->assertUnauthorized();
    }

    public function test_logout_works_before_a_temporary_password_is_changed(): void
    {
        $admin = $this->createAdmin(['must_change_password' => true]);
        $this->login();

        $this->browse('POST', '/admin/logout')->assertRedirect('/admin/login');

        $this->assertSame(0, $this->sessionCount($admin));
        $this->assertSignedOut('admin');
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function createAdmin(array $attributes = []): Admin
    {
        return Admin::factory()->create(['email' => self::EMAIL, 'password' => self::PASSWORD, ...$attributes]);
    }

    private function login(): TestResponse
    {
        return $this->browse('POST', '/admin/login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
    }

    /**
     * Continue in another browser, by default one without cookies.
     *
     * @param  array<string, string>  $cookies
     * @return array<string, string> The cookies of the browser that was left.
     */
    private function switchDevice(array $cookies = []): array
    {
        $previous = $this->defaultCookies;
        $this->defaultCookies = $cookies;

        return $previous;
    }

    /**
     * @param  array<string, string>  $overrides
     */
    private function changePassword(array $overrides = []): TestResponse
    {
        return $this->browse('POST', '/admin/password/change', [
            'current_password' => self::PASSWORD,
            'password' => 'brand new password',
            'password_confirmation' => 'brand new password',
            ...$overrides,
        ]);
    }

    private function sessionCount(Admin $admin): int
    {
        return DB::table('sessions')
            ->where('guard_name', 'admin')
            ->where('authenticatable_id', $admin->id)
            ->count();
    }

    private function assertFailedAttempts(int $count): void
    {
        $this->assertDatabaseCount('login_attempts', $count);
        $this->assertSame($count, DB::table('login_attempts')
            ->where(['guard' => 'admin', 'email' => self::EMAIL, 'was_successful' => 0])
            ->count());
    }
}
