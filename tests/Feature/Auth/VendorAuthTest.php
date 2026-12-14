<?php

namespace Tests\Feature\Auth;

use App\Models\Vendor;
use App\Models\VendorUser;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Support\InteractsWithPortals;
use Tests\TestCase;

class VendorAuthTest extends TestCase
{
    use InteractsWithPortals;

    private const EMAIL = 'owner@example.com';

    private const PASSWORD = 'correct horse';

    private const INVALID_CREDENTIALS = 'These credentials do not match our records.';

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables('vendors', 'auth_settings', 'login_attempts');

        Route::middleware(['web', 'vendor'])->get('/vendor/orders', fn () => 'orders');
    }

    /**
     * @return array<string, array{array<string, mixed>, array<string, mixed>}>
     */
    public static function blockedAccounts(): array
    {
        return [
            'inactive user' => [['is_active' => false], []],
            'pending vendor' => [[], ['status' => 'pending']],
            'suspended vendor' => [[], ['status' => 'suspended']],
            'deleted vendor' => [[], ['deleted_at' => '2026-01-01 00:00:00']],
        ];
    }

    public function test_login_signs_in_resets_failures_and_records_the_attempt(): void
    {
        $this->freezeSecond();
        $vendorUser = $this->createVendorUser(['failed_login_attempts' => 3]);
        $this->withHeader('User-Agent', 'VendorAuthTest/1.0');

        $this->postJson('/vendor/login', ['email' => ' Owner@Example.com', 'password' => self::PASSWORD])
            ->assertOk()
            ->assertExactJson([
                'message' => 'Signed in.',
                'user' => [
                    'id' => $vendorUser->id,
                    'vendor_id' => $vendorUser->vendor_id,
                    'name' => $vendorUser->name,
                    'email' => self::EMAIL,
                    'role' => 'owner',
                    'must_change_password' => false,
                ],
            ]);

        $this->assertAuthenticatedAs($vendorUser, 'vendor');
        $this->assertGuest('customer');
        $vendorUser->refresh();
        $this->assertSame(0, $vendorUser->failed_login_attempts);
        $this->assertTrue($vendorUser->last_login_at->equalTo(now()));
        $this->assertDatabaseCount('login_attempts', 1);
        $this->assertDatabaseHas('login_attempts', [
            'guard' => 'vendor',
            'email' => self::EMAIL,
            'ip_address' => '127.0.0.1',
            'was_successful' => 1,
            'user_agent' => 'VendorAuthTest/1.0',
        ]);
    }

    public function test_login_replaces_the_session_id(): void
    {
        $this->createVendorUser();
        $before = $this->browse('GET', '/vendor/orders')->getCookie('ashtry-session-vendor')->getValue();

        $after = $this->login()->assertRedirect('/vendor/orders')->getCookie('ashtry-session-vendor')->getValue();

        $this->assertNotSame($before, $after);
        $this->browse('GET', '/vendor/orders')->assertOk()->assertSeeText('orders');
    }

    public function test_login_is_rejected_when_the_policy_disables_it(): void
    {
        DB::table('auth_settings')->insert(['allow_vendor_login' => 0]);
        $this->createVendorUser();

        $this->postJson('/vendor/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => 'Vendor login is currently disabled.']);

        $this->assertGuest('vendor');
        $this->assertFailedAttempts(1);
    }

    /**
     * @param  array<string, mixed>  $userAttributes
     * @param  array<string, mixed>  $vendorAttributes
     */
    #[DataProvider('blockedAccounts')]
    public function test_login_is_rejected_for_a_blocked_account(array $userAttributes, array $vendorAttributes): void
    {
        $this->createVendorUser($userAttributes, $vendorAttributes);

        $this->postJson('/vendor/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => self::INVALID_CREDENTIALS]);

        $this->assertGuest('vendor');
        $this->assertFailedAttempts(1);
    }

    public function test_login_records_an_attempt_for_an_unknown_email(): void
    {
        $this->postJson('/vendor/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => self::INVALID_CREDENTIALS]);

        $this->assertFailedAttempts(1);
    }

    public function test_account_locks_at_the_limit_and_blocks_even_the_right_password(): void
    {
        DB::table('auth_settings')->insert(['max_login_attempts' => 3, 'lockout_minutes' => 15]);
        $vendorUser = $this->createVendorUser();

        foreach ([1, 2] as $attempt) {
            $this->postJson('/vendor/login', ['email' => self::EMAIL, 'password' => 'wrong'])->assertUnprocessable();
            $this->assertSame($attempt, $vendorUser->fresh()->failed_login_attempts);
            $this->assertNull($vendorUser->fresh()->locked_until);
        }

        $this->postJson('/vendor/login', ['email' => self::EMAIL, 'password' => 'wrong'])->assertUnprocessable();
        $this->assertTrue($vendorUser->fresh()->locked_until->isFuture());

        $this->postJson('/vendor/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email' => self::INVALID_CREDENTIALS]);

        $this->assertGuest('vendor');
        $this->assertFailedAttempts(4);
    }

    public function test_an_expired_lock_lets_the_right_password_in(): void
    {
        $vendorUser = $this->createVendorUser(['failed_login_attempts' => 5, 'locked_until' => now()->addMinutes(15)]);

        $this->travel(16)->minutes();
        $this->postJson('/vendor/login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->assertOk();

        $this->assertSame(0, $vendorUser->fresh()->failed_login_attempts);
        $this->assertNull($vendorUser->fresh()->locked_until);
    }

    public function test_an_expired_lock_restarts_the_count_of_wrong_passwords(): void
    {
        $vendorUser = $this->createVendorUser(['failed_login_attempts' => 5, 'locked_until' => now()->addMinutes(15)]);

        $this->travel(16)->minutes();
        $this->postJson('/vendor/login', ['email' => self::EMAIL, 'password' => 'wrong'])->assertUnprocessable();

        $this->assertSame(1, $vendorUser->fresh()->failed_login_attempts);
        $this->assertNull($vendorUser->fresh()->locked_until);
    }

    /**
     * @param  array<string, mixed>  $userAttributes
     * @param  array<string, mixed>  $vendorAttributes
     */
    #[DataProvider('blockedAccounts')]
    public function test_losing_access_mid_session_signs_the_user_out_on_every_device(array $userAttributes, array $vendorAttributes): void
    {
        $vendorUser = $this->createVendorUser();
        $this->login();
        $this->switchDevice();
        $this->login();
        $this->browse('GET', '/vendor/orders')->assertOk();
        $this->assertSame(2, $this->sessionCount($vendorUser));

        $this->block($vendorUser, $userAttributes, $vendorAttributes);

        $this->browse('GET', '/vendor/orders')
            ->assertRedirect('/vendor/login')
            ->assertSessionHasErrors(['email' => 'Your vendor account is not active.']);
        $this->assertSame(0, $this->sessionCount($vendorUser));
        $this->assertSignedOut('vendor');
    }

    public function test_losing_access_mid_session_returns_403_for_a_json_request(): void
    {
        $vendorUser = $this->createVendorUser();
        $this->login();
        $this->block($vendorUser, [], ['status' => 'suspended']);

        $this->withServerVariables(['HTTP_ACCEPT' => 'application/json'])
            ->browse('GET', '/vendor/orders')
            ->assertForbidden()
            ->assertExactJson(['message' => 'Your vendor account is not active.']);

        $this->assertSame(0, $this->sessionCount($vendorUser));
    }

    public function test_losing_access_mid_session_leaves_other_vendors_signed_in(): void
    {
        $otherVendorUser = $this->createVendorUser(['email' => 'other@example.com']);
        $this->login('other@example.com');
        $this->switchDevice();
        $suspended = $this->createVendorUser();
        $this->login();
        $this->block($suspended, [], ['status' => 'suspended']);

        $this->browse('GET', '/vendor/orders')->assertRedirect('/vendor/login');

        $this->assertSame(1, $this->sessionCount($otherVendorUser));
    }

    public function test_login_with_a_temporary_password_redirects_to_the_password_page(): void
    {
        $this->createVendorUser(['must_change_password' => true]);

        $this->login()->assertRedirect('/vendor/password/change');
    }

    public function test_a_temporary_password_opens_no_other_page(): void
    {
        $this->createVendorUser(['must_change_password' => true]);
        $this->login();

        $this->browse('GET', '/vendor/orders')->assertRedirect('/vendor/password/change');
        $this->withServerVariables(['HTTP_ACCEPT' => 'application/json'])
            ->browse('GET', '/vendor/orders')
            ->assertForbidden()
            ->assertExactJson(['message' => 'You must change your password before continuing.']);
    }

    public function test_the_password_page_itself_does_not_redirect(): void
    {
        Route::middleware(['web', 'vendor'])->get('/vendor/password/change', fn () => 'change password');
        $this->createVendorUser(['must_change_password' => true]);
        $this->login();

        $this->browse('GET', '/vendor/password/change')->assertOk()->assertSeeText('change password');
    }

    public function test_changing_a_temporary_password_opens_the_portal(): void
    {
        $vendorUser = $this->createVendorUser(['must_change_password' => true]);
        $this->login();

        $this->changePassword()->assertRedirect('/vendor/dashboard');

        $this->browse('GET', '/vendor/orders')->assertOk();
        $vendorUser->refresh();
        $this->assertFalse($vendorUser->must_change_password);
        $this->assertNotNull($vendorUser->password_changed_at);
        $this->assertTrue(Hash::check('brand new password', $vendorUser->password));
    }

    public function test_changing_the_password_signs_out_the_other_devices_only(): void
    {
        $vendorUser = $this->createVendorUser();
        $this->login();
        $this->switchDevice();
        $this->login();
        $this->assertSame(2, $this->sessionCount($vendorUser));

        $this->changePassword();

        $this->assertSame(1, $this->sessionCount($vendorUser));
        $this->browse('GET', '/vendor/orders')->assertOk();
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
        $vendorUser = $this->createVendorUser(['must_change_password' => true]);
        $this->login();

        $this->changePassword($input)->assertSessionHasErrors([$field => $message]);

        $vendorUser->refresh();
        $this->assertTrue($vendorUser->must_change_password);
        $this->assertTrue(Hash::check(self::PASSWORD, $vendorUser->password));
    }

    public function test_a_suspended_vendor_cannot_change_the_password(): void
    {
        $vendorUser = $this->createVendorUser(['must_change_password' => true]);
        $this->login();
        $this->block($vendorUser, [], ['status' => 'suspended']);

        $this->changePassword()->assertRedirect('/vendor/login');

        $this->assertTrue(Hash::check(self::PASSWORD, $vendorUser->fresh()->password));
    }

    public function test_changing_the_password_requires_a_login(): void
    {
        $this->postJson('/vendor/password/change')->assertUnauthorized();
    }

    public function test_logout_works_before_a_temporary_password_is_changed(): void
    {
        $vendorUser = $this->createVendorUser(['must_change_password' => true]);
        $this->login();

        $this->browse('POST', '/vendor/logout')->assertRedirect('/vendor/login');

        $this->assertSame(0, $this->sessionCount($vendorUser));
        $this->assertSignedOut('vendor');
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @param  array<string, mixed>  $vendorAttributes
     */
    private function createVendorUser(array $attributes = [], array $vendorAttributes = []): VendorUser
    {
        return VendorUser::factory()
            ->for(Vendor::factory()->state($vendorAttributes))
            ->create(['email' => self::EMAIL, 'password' => self::PASSWORD, ...$attributes]);
    }

    private function login(string $email = self::EMAIL): TestResponse
    {
        return $this->browse('POST', '/vendor/login', ['email' => $email, 'password' => self::PASSWORD]);
    }

    /**
     * Continue in a browser without cookies, leaving the sessions so far in place.
     */
    private function switchDevice(): void
    {
        $this->defaultCookies = [];
    }

    /**
     * @param  array<string, string>  $overrides
     */
    private function changePassword(array $overrides = []): TestResponse
    {
        return $this->browse('POST', '/vendor/password/change', [
            'current_password' => self::PASSWORD,
            'password' => 'brand new password',
            'password_confirmation' => 'brand new password',
            ...$overrides,
        ]);
    }

    /**
     * @param  array<string, mixed>  $userAttributes
     * @param  array<string, mixed>  $vendorAttributes
     */
    private function block(VendorUser $vendorUser, array $userAttributes, array $vendorAttributes): void
    {
        $vendorUser->forceFill($userAttributes)->save();
        $vendorUser->vendor->forceFill($vendorAttributes)->save();
    }

    private function sessionCount(VendorUser $vendorUser): int
    {
        return DB::table('sessions')
            ->where('guard_name', 'vendor')
            ->where('authenticatable_id', $vendorUser->id)
            ->count();
    }

    private function assertFailedAttempts(int $count): void
    {
        $this->assertDatabaseCount('login_attempts', $count);
        $this->assertSame($count, DB::table('login_attempts')
            ->where(['guard' => 'vendor', 'email' => self::EMAIL, 'was_successful' => 0])
            ->count());
    }
}
