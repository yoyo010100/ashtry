<?php

namespace Tests\Feature\Auth;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Support\InteractsWithPortals;
use Tests\TestCase;

class GuardIsolationTest extends TestCase
{
    use InteractsWithPortals;

    /**
     * @return array<string, array{string, list<string>}>
     */
    public static function guards(): array
    {
        return [
            'customer' => ['customer', ['vendor', 'admin']],
            'vendor' => ['vendor', ['customer', 'admin']],
            'admin' => ['admin', ['customer', 'vendor']],
        ];
    }

    /**
     * @param  list<string>  $otherGuards
     */
    #[DataProvider('guards')]
    public function test_login_opens_only_the_portal_of_its_own_guard(string $guard, array $otherGuards): void
    {
        foreach ([$guard, ...$otherGuards] as $name) {
            $this->createAccount($name, 7);
        }

        $this->browse('POST', $this->loginPathFor($guard, 7))->assertOk();

        $this->assertSignedIn($guard, 7);
        $this->assertSignedOut($otherGuards[0]);
        $this->assertSignedOut($otherGuards[1]);
    }

    public function test_one_browser_can_stay_signed_in_to_every_portal_as_different_accounts(): void
    {
        $this->createAccount('customer', 1);
        $this->createAccount('vendor', 2);
        $this->createAccount('admin', 3);

        $this->browse('POST', '/login/1');
        $this->browse('POST', '/vendor/login/2');
        $this->browse('POST', '/admin/login/3');

        $this->assertSignedIn('customer', 1);
        $this->assertSignedIn('vendor', 2);
        $this->assertSignedIn('admin', 3);
        $this->browse('POST', '/vendor/logout');
        $this->assertSignedOut('vendor');
        $this->assertSignedIn('customer', 1);
        $this->assertSignedIn('admin', 3);
    }

    #[TestWith(['vendor'])]
    #[TestWith(['admin'])]
    public function test_customer_session_id_replayed_as_another_portals_cookie_is_signed_out(string $guard): void
    {
        $this->createAccount('customer', 7);
        $this->createAccount($guard, 7);
        $sessionId = $this->browse('POST', '/login/7')->getCookie('ashtry-session')->getValue();

        $this->withCookie("ashtry-session-{$guard}", $sessionId);

        $this->assertSignedOut($guard);
    }

    public function test_credentials_are_accepted_only_by_the_guard_they_belong_to(): void
    {
        $customer = $this->createAccount('customer', 7);
        $credentials = ['email' => $customer->email, 'password' => 'password'];

        $this->assertTrue(Auth::guard('customer')->validate($credentials));
        $this->assertFalse(Auth::guard('vendor')->validate($credentials));
        $this->assertFalse(Auth::guard('admin')->validate($credentials));
    }

    public function test_api_accepts_a_customer_token(): void
    {
        $token = $this->createAccount('customer', 7)->createToken('phone')->plainTextToken;

        $this->callApi($token)->assertOk()->assertExactJson(['id' => 7]);
    }

    #[TestWith(['vendor'])]
    #[TestWith(['admin'])]
    public function test_api_returns_401_for_a_token_of_another_account_type(string $guard): void
    {
        $this->createAccount('customer', 7);
        $token = $this->createAccount($guard, 7)->createToken('phone')->plainTextToken;

        $this->callApi($token)->assertUnauthorized();
    }

    public function test_api_returns_401_for_a_browser_session_without_a_token(): void
    {
        Route::middleware(['web', 'auth:sanctum'])->get('/api/with-session', fn () => 'secret');
        $this->createAccount('customer', 7);
        $this->browse('POST', '/login/7');
        $this->assertSignedIn('customer', 7);

        $this->browse('GET', '/api/with-session')->assertUnauthorized();
    }

    #[TestWith(['customer'])]
    #[TestWith(['vendor'])]
    #[TestWith(['admin'])]
    public function test_route_with_the_default_guard_accepts_the_account_of_its_portal(string $guard): void
    {
        $uri = ['customer' => '/whoami', 'vendor' => '/vendor/whoami', 'admin' => '/admin/whoami'][$guard];
        Route::middleware(['web', 'auth'])->get($uri, fn (Request $request) => $request->user()::class);
        $account = $this->createAccount($guard, 7);
        $this->browse('POST', $this->loginPathFor($guard, 7));

        $this->browse('GET', $uri)->assertOk()->assertSeeText($account::class);
    }

    #[TestWith(['vendor'])]
    #[TestWith(['admin'])]
    public function test_login_with_remember_works_for_accounts_without_a_remember_token(string $guard): void
    {
        $this->createAccount($guard, 7);

        $this->browse('POST', $this->loginPathFor($guard, 7), ['remember' => true])->assertOk();

        $this->assertSignedIn($guard, 7);
    }
}
