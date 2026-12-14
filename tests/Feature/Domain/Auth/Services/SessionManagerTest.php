<?php

namespace Tests\Feature\Domain\Auth\Services;

use App\Domain\Auth\Services\SessionManager;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Support\InteractsWithPortals;
use Tests\TestCase;
use ValueError;

class SessionManagerTest extends TestCase
{
    use InteractsWithPortals;

    #[TestWith(['customer', 7])]
    #[TestWith(['vendor', null])]
    #[TestWith(['admin', null])]
    public function test_login_records_the_guard_and_account_on_the_session_row(string $guard, ?int $userId): void
    {
        $this->createAccount($guard, 7);

        $this->browse('POST', $this->loginPathFor($guard, 7));

        $this->assertDatabaseCount('sessions', 1);
        $this->assertDatabaseHas('sessions', [
            'user_id' => $userId,
            'guard_name' => $guard,
            'authenticatable_id' => 7,
            'impersonated_by_admin_id' => null,
        ]);
    }

    public function test_session_row_has_no_owner_before_login_and_after_logout(): void
    {
        $noOwner = ['user_id' => null, 'guard_name' => null, 'authenticatable_id' => null, 'impersonated_by_admin_id' => null];
        $this->createAccount('customer', 7);

        $this->browse('GET', '/');
        $this->assertDatabaseHas('sessions', $noOwner);
        $this->browse('POST', '/login/7');
        $this->assertDatabaseMissing('sessions', $noOwner);
        $this->browse('POST', '/logout');

        $this->assertDatabaseCount('sessions', 1);
        $this->assertDatabaseHas('sessions', $noOwner);
    }

    public function test_impersonation_is_recorded_until_the_next_real_login(): void
    {
        $this->createAccount('customer', 7);

        $this->browse('POST', '/impersonate/7/3');
        $this->assertDatabaseHas('sessions', ['guard_name' => 'customer', 'authenticatable_id' => 7, 'impersonated_by_admin_id' => 3]);

        $this->browse('POST', '/login/7');
        $this->assertDatabaseCount('sessions', 1);
        $this->assertDatabaseHas('sessions', ['guard_name' => 'customer', 'authenticatable_id' => 7, 'impersonated_by_admin_id' => null]);
    }

    public function test_second_login_in_one_session_replaces_the_first(): void
    {
        $this->createAccount('customer', 7);
        $this->createAccount('vendor', 8);
        Route::middleware('web')->post('/vendor-login-from-storefront', fn () => Auth::guard('vendor')->loginUsingId(8));
        $this->browse('POST', '/login/7');

        $this->browse('POST', '/vendor-login-from-storefront')->assertOk();

        $this->assertDatabaseHas('sessions', ['guard_name' => 'vendor', 'authenticatable_id' => 8]);
        $this->assertSignedOut('customer');
    }

    #[TestWith(['customer'])]
    #[TestWith(['vendor'])]
    #[TestWith(['admin'])]
    public function test_revoking_signs_the_account_out_on_its_next_request(string $guard): void
    {
        $this->createAccount($guard, 7);
        $this->browse('POST', $this->loginPathFor($guard, 7));
        $this->assertSignedIn($guard, 7);

        app(SessionManager::class)->revokeAllFor($guard, 7);

        $this->assertDatabaseMissing('sessions', ['guard_name' => $guard, 'authenticatable_id' => 7]);
        $this->assertSignedOut($guard);
    }

    public function test_revoking_rejects_the_accounts_api_tokens_immediately(): void
    {
        $customer = $this->createAccount('customer', 7);
        $phone = $customer->createToken('phone')->plainTextToken;
        $tablet = $customer->createToken('tablet')->plainTextToken;
        $this->callApi($phone)->assertOk();

        app(SessionManager::class)->revokeAllFor('customer', 7);

        $this->callApi($phone)->assertUnauthorized();
        $this->callApi($tablet)->assertUnauthorized();
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_revoking_leaves_every_other_account_signed_in(): void
    {
        $this->createAccount('customer', 7);
        $vendorToken = $this->createAccount('vendor', 7)->createToken('phone')->accessToken;
        $otherToken = $this->createAccount('customer', 8)->createToken('phone')->plainTextToken;
        $this->browse('POST', '/login/8');
        $this->browse('POST', '/vendor/login/7');
        $this->browse('POST', '/admin/login/'.$this->createAccount('admin', 7)->id);

        app(SessionManager::class)->revokeAllFor('customer', 7);

        $this->assertSignedIn('customer', 8);
        $this->assertSignedIn('vendor', 7);
        $this->assertSignedIn('admin', 7);
        $this->callApi($otherToken)->assertOk();
        $this->assertModelExists($vendorToken);
    }

    public function test_remember_me_cookie_does_not_sign_a_revoked_customer_back_in(): void
    {
        $this->createAccount('customer', 7);
        $this->browse('POST', '/login/7', ['remember' => true]);
        $this->withCookie('ashtry-session', 'expired');
        $this->assertSignedIn('customer', 7);

        app(SessionManager::class)->revokeAllFor('customer', 7);

        $this->assertSignedOut('customer');
    }

    public function test_request_in_progress_does_not_bring_its_revoked_session_back(): void
    {
        $this->createAccount('customer', 7);
        $this->browse('POST', '/login/7');

        $this->browse('POST', '/revoke-me')->assertOk();

        $this->assertDatabaseCount('sessions', 0);
        $this->assertSignedOut('customer');
    }

    public function test_revoking_an_admin_ends_the_sessions_they_are_impersonating(): void
    {
        $this->createAccount('customer', 7);
        $this->createAccount('admin', 3);
        $this->browse('POST', '/impersonate/7/3');
        $this->assertSignedIn('customer', 7);

        app(SessionManager::class)->revokeAllFor('admin', 3);

        $this->assertSignedOut('customer');
    }

    public function test_revoking_a_customer_keeps_sessions_impersonated_by_the_admin_with_the_same_id(): void
    {
        $this->createAccount('customer', 3);
        $this->createAccount('customer', 7);
        $this->browse('POST', '/impersonate/7/3');

        app(SessionManager::class)->revokeAllFor('customer', 3);

        $this->assertSignedIn('customer', 7);
    }

    public function test_revoking_reaches_a_soft_deleted_customer(): void
    {
        $customer = $this->createAccount('customer', 7);
        $this->browse('POST', '/login/7', ['remember' => true]);
        $customer->delete();

        app(SessionManager::class)->revokeAllFor('customer', 7);

        $this->assertDatabaseMissing('sessions', ['authenticatable_id' => 7]);
        $this->assertNull(User::withTrashed()->find(7)->remember_token);
    }

    #[TestWith(['sanctum'])]
    #[TestWith(['web'])]
    public function test_revoking_rejects_a_guard_that_has_no_sessions(string $guard): void
    {
        $this->expectException(ValueError::class);

        app(SessionManager::class)->revokeAllFor($guard, 7);
    }
}
