<?php

namespace Tests\Feature\Auth;

use App\Models\AuthSetting;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\Support\CreatesLiveTables;
use Tests\TestCase;

class CustomerAuthTest extends TestCase
{
    use CreatesLiveTables;

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables(
            'users',
            'auth_settings',
            'login_attempts',
            'password_reset_tokens',
            'personal_access_tokens',
        );
    }

    public function test_signup_creates_a_customer_and_signs_them_in(): void
    {
        $response = $this->postJson('/signup', [
            'name' => 'Ada Lovelace',
            'email' => 'Ada@Example.com',
            'phone' => '+201000000000',
            'password' => 'correct horse',
        ]);

        $response->assertCreated()
            ->assertJsonPath('user.email', 'ada@example.com')
            ->assertJsonPath('user.name', 'Ada Lovelace');

        $this->assertAuthenticated('customer');
        $this->assertDatabaseHas('users', [
            'email' => 'ada@example.com',
            'phone' => '+201000000000',
        ]);
        $this->assertTrue(Hash::check('correct horse', User::sole()->password));
    }

    public function test_signup_is_rejected_when_the_policy_disables_it(): void
    {
        $this->storeSettings(['allow_signup' => 0]);

        $this->postJson('/signup', [
            'name' => 'Ada Lovelace',
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertDatabaseCount('users', 0);
        $this->assertGuest('customer');
    }

    public function test_signup_enforces_the_configured_minimum_password_length(): void
    {
        $this->storeSettings(['min_password_length' => 12]);

        $this->postJson('/signup', [
            'name' => 'Ada Lovelace',
            'email' => 'ada@example.com',
            'password' => 'short',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->assertDatabaseCount('users', 0);
    }

    public function test_signup_rejects_an_email_that_already_exists(): void
    {
        User::factory()->create(['email' => 'ada@example.com']);

        $this->postJson('/signup', [
            'name' => 'Ada Lovelace',
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertDatabaseCount('users', 1);
    }

    public function test_successful_login_resets_failures_and_records_the_attempt(): void
    {
        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
            'failed_login_attempts' => 3,
        ]);

        $this->withHeader('User-Agent', 'CustomerAuthTest/1.0');

        $this->postJson('/login', [
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ])->assertOk()->assertJsonPath('user.id', $user->id);

        $this->assertAuthenticated('customer');
        $this->assertSame(0, $user->fresh()->failed_login_attempts);
        $this->assertNull($user->fresh()->locked_until);

        $this->assertDatabaseHas('login_attempts', [
            'guard' => 'customer',
            'email' => 'ada@example.com',
            'ip_address' => '127.0.0.1',
            'was_successful' => 1,
            'user_agent' => 'CustomerAuthTest/1.0',
        ]);
    }

    public function test_failed_login_increments_attempts_and_records_it(): void
    {
        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        $this->postJson('/login', [
            'email' => 'ada@example.com',
            'password' => 'wrong password',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertGuest('customer');
        $this->assertSame(1, $user->fresh()->failed_login_attempts);
        $this->assertNull($user->fresh()->locked_until);

        $this->assertDatabaseHas('login_attempts', [
            'guard' => 'customer',
            'email' => 'ada@example.com',
            'was_successful' => 0,
        ]);
    }

    public function test_account_locks_at_the_limit_and_blocks_even_the_right_password(): void
    {
        $this->storeSettings(['max_login_attempts' => 3, 'lockout_minutes' => 15]);

        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        foreach (range(1, 3) as $attempt) {
            $this->postJson('/login', [
                'email' => 'ada@example.com',
                'password' => 'wrong password',
            ])->assertUnprocessable();
        }

        $user->refresh();
        $this->assertSame(3, $user->failed_login_attempts);
        $this->assertTrue($user->locked_until->isFuture());

        $this->postJson('/login', [
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ])->assertUnprocessable();

        $this->assertGuest('customer');
        $this->assertSame(3, $user->fresh()->failed_login_attempts);
        $this->assertDatabaseCount('login_attempts', 4);
    }

    public function test_the_lock_expires_after_the_configured_minutes(): void
    {
        $this->storeSettings(['max_login_attempts' => 2, 'lockout_minutes' => 15]);

        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        foreach (range(1, 2) as $attempt) {
            $this->postJson('/login', [
                'email' => 'ada@example.com',
                'password' => 'wrong password',
            ])->assertUnprocessable();
        }

        $this->assertTrue($user->fresh()->locked_until->isFuture());

        $this->travel(16)->minutes();

        $this->postJson('/login', [
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ])->assertOk();

        $this->assertSame(0, $user->fresh()->failed_login_attempts);
        $this->assertNull($user->fresh()->locked_until);
    }

    public function test_an_inactive_account_cannot_sign_in(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
            'is_active' => false,
        ]);

        $this->postJson('/login', [
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertGuest('customer');
        $this->assertDatabaseHas('login_attempts', [
            'email' => 'ada@example.com',
            'was_successful' => 0,
        ]);
    }

    public function test_a_soft_deleted_account_cannot_sign_in(): void
    {
        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);
        $user->delete();

        $this->postJson('/login', [
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertGuest('customer');
        $this->assertDatabaseHas('login_attempts', [
            'email' => 'ada@example.com',
            'was_successful' => 0,
        ]);
    }

    public function test_logout_ends_the_customer_session(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        $this->postJson('/login', [
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ])->assertOk();

        $this->postJson('/logout')->assertOk()->assertJsonPath('message', 'Signed out.');

        $this->assertGuest('customer');
    }

    public function test_forgot_password_is_generic_for_known_and_unknown_addresses(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        $unknown = $this->postJson('/forgot-password', ['email' => 'nobody@example.com']);
        $known = $this->postJson('/forgot-password', ['email' => 'ada@example.com']);

        $unknown->assertOk();
        $known->assertOk();
        $this->assertSame(
            $unknown->json('message'),
            $known->json('message'),
        );

        $record = DB::table('password_reset_tokens')->sole();
        $this->assertSame('customer', $record->guard);
        $this->assertSame('ada@example.com', $record->email);
        $this->assertSame(0, $record->attempts);
        $this->assertGreaterThan(40, strlen($record->token_hash));
        $this->assertStringNotContainsString('known', $record->token_hash);
        $this->assertTrue(Carbon::parse($record->expires_at)->between(now()->addMinutes(14), now()->addMinutes(16)));
    }

    public function test_requesting_a_second_reset_invalidates_the_first_token(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        $this->postJson('/forgot-password', ['email' => 'ada@example.com'])->assertOk();
        $this->postJson('/forgot-password', ['email' => 'ada@example.com'])->assertOk();

        $tokens = DB::table('password_reset_tokens')->orderBy('id')->get();
        $this->assertCount(2, $tokens);
        $this->assertNotNull($tokens[0]->used_at);
        $this->assertNull($tokens[1]->used_at);
    }

    public function test_password_can_be_reset_with_a_valid_token(): void
    {
        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'old password',
            'failed_login_attempts' => 4,
        ]);

        $this->storeResetToken('ada@example.com', 'known-plain-token');

        $this->postJson('/reset-password', [
            'email' => 'ada@example.com',
            'token' => 'known-plain-token',
            'password' => 'new password',
        ])->assertOk();

        $user->refresh();
        $this->assertTrue(Hash::check('new password', $user->password));
        $this->assertNotNull($user->password_changed_at);
        $this->assertSame(0, $user->failed_login_attempts);
        $this->assertNotNull(DB::table('password_reset_tokens')->sole()->used_at);

        $this->postJson('/login', [
            'email' => 'ada@example.com',
            'password' => 'new password',
        ])->assertOk();
    }

    public function test_password_reset_enforces_the_configured_minimum_length(): void
    {
        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'old password',
        ]);

        $this->storeSettings(['min_password_length' => 12]);
        $this->storeResetToken('ada@example.com', 'known-plain-token');

        $this->postJson('/reset-password', [
            'email' => 'ada@example.com',
            'token' => 'known-plain-token',
            'password' => 'short',
        ])->assertUnprocessable()->assertJsonValidationErrors('password');

        $this->assertTrue(Hash::check('old password', $user->fresh()->password));
        $this->assertNull(DB::table('password_reset_tokens')->sole()->used_at);
    }

    public function test_an_expired_reset_token_is_rejected(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'old password',
        ]);

        $this->storeResetToken('ada@example.com', 'known-plain-token', now()->subMinute());

        $this->postJson('/reset-password', [
            'email' => 'ada@example.com',
            'token' => 'known-plain-token',
            'password' => 'new password',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');
    }

    public function test_a_reset_token_allows_only_five_attempts(): void
    {
        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'old password',
        ]);

        $this->storeResetToken('ada@example.com', 'known-plain-token', now()->addMinutes(10), 4);

        $this->postJson('/reset-password', [
            'email' => 'ada@example.com',
            'token' => 'wrong token',
            'password' => 'new password',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertSame(5, DB::table('password_reset_tokens')->sole()->attempts);

        $this->postJson('/reset-password', [
            'email' => 'ada@example.com',
            'token' => 'known-plain-token',
            'password' => 'new password',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $this->assertTrue(Hash::check('old password', $user->fresh()->password));
    }

    public function test_api_registration_returns_a_working_sanctum_token(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Ada Lovelace',
            'email' => 'ada@example.com',
            'password' => 'correct horse',
            'device_name' => 'iPhone',
        ]);

        $response->assertCreated()
            ->assertJsonPath('user.email', 'ada@example.com')
            ->assertJsonPath('token_type', 'Bearer');

        $token = $response->json('token');
        $this->assertIsString($token);
        $this->assertDatabaseCount('personal_access_tokens', 1);
        $this->assertDatabaseHas('personal_access_tokens', ['name' => 'iPhone']);

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'ada@example.com');
    }

    public function test_api_login_rejects_bad_credentials_and_issues_a_token(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'ada@example.com',
            'password' => 'wrong password',
        ])->assertUnprocessable()->assertJsonValidationErrors('email');

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        $response->assertOk()->assertJsonStructure(['token', 'token_type', 'user']);

        $this->withToken($response->json('token'))
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'ada@example.com');
    }

    public function test_api_logout_revokes_the_current_token(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Ada Lovelace',
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        $token = $response->json('token');

        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
        Auth::forgetGuards();
        $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
    }

    public function test_api_forgot_password_is_generic_and_stores_a_token(): void
    {
        User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'correct horse',
        ]);

        $unknown = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nobody@example.com']);
        $known = $this->postJson('/api/v1/auth/forgot-password', ['email' => 'ada@example.com']);

        $unknown->assertOk();
        $known->assertOk();
        $this->assertSame($unknown->json('message'), $known->json('message'));
        $this->assertDatabaseCount('password_reset_tokens', 1);
    }

    public function test_api_password_reset_uses_the_same_policy_and_token_table(): void
    {
        $user = User::factory()->create([
            'email' => 'ada@example.com',
            'password' => 'old password',
        ]);

        $this->storeResetToken('ada@example.com', 'known-plain-token');

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'ada@example.com',
            'token' => 'known-plain-token',
            'password' => 'new password',
        ])->assertOk();

        $this->assertTrue(Hash::check('new password', $user->fresh()->password));
    }

    /**
     * @param  array<string, int>  $overrides
     */
    private function storeSettings(array $overrides): void
    {
        DB::table('auth_settings')->insert($overrides);

        $this->assertNotNull(AuthSetting::current());
    }

    private function storeResetToken(string $email, string $plainToken, ?Carbon $expiresAt = null, int $attempts = 0): void
    {
        DB::table('password_reset_tokens')->insert([
            'guard' => 'customer',
            'email' => $email,
            'token_hash' => Hash::make($plainToken),
            'attempts' => $attempts,
            'expires_at' => $expiresAt ?? now()->addMinutes(10),
            'used_at' => null,
            'created_at' => now(),
        ]);
    }
}
