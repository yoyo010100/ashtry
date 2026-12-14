<?php

namespace Tests\Support;

use App\Domain\Auth\Services\SessionManager;
use App\Models\Admin;
use App\Models\User;
use App\Models\VendorUser;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Illuminate\Testing\TestResponse;

/**
 * Drives the three portals the way a real browser does: through the session
 * cookies and the sessions table, never through actingAs().
 */
trait InteractsWithPortals
{
    use CreatesLiveTables;

    /**
     * The page of each guard that only its own accounts can open.
     */
    private const PORTAL_PAGES = [
        'customer' => '/account',
        'vendor' => '/vendor/dashboard',
        'admin' => '/admin/dashboard',
    ];

    protected function setUpInteractsWithPortals(): void
    {
        config(['session.driver' => 'database', 'session.cookie' => 'ashtry-session', 'session.lottery' => [0, 100]]);

        $this->createLiveTables('users', 'vendor_users', 'admins', 'sessions', 'personal_access_tokens');

        Route::middleware('web')->group(function (): void {
            foreach (['customer' => '', 'vendor' => '/vendor', 'admin' => '/admin'] as $guard => $prefix) {
                Route::post("{$prefix}/login/{id}", function (Request $request, int $id) use ($guard) {
                    Auth::guard($guard)->loginUsingId($id, $request->boolean('remember'));
                });
                Route::get(self::PORTAL_PAGES[$guard], fn () => "{$guard}:".Auth::guard($guard)->id())
                    ->middleware("auth:{$guard}");
            }

            // The customer and vendor portals have a real logout route.
            Route::post('/admin/logout', fn () => Auth::guard('admin')->logout());
            Route::get('/', fn () => 'home');
            Route::post('/impersonate/{customerId}/{adminId}', function (SessionManager $sessions, int $customerId, int $adminId) {
                Auth::guard('customer')->loginUsingId($customerId);
                $sessions->markImpersonatedBy($adminId);
            });
            Route::post('/revoke-me', fn (SessionManager $sessions) => $sessions->revokeAllFor('customer', Auth::id()))
                ->middleware('auth:customer');
        });

        Route::middleware(['api', 'auth:sanctum'])->get('/api/me', fn (Request $request) => ['id' => $request->user()->id]);
    }

    /**
     * Send a request in a fresh application state, keeping cookies like a browser would.
     *
     * @param  array<string, mixed>  $data
     */
    protected function browse(string $method, string $uri, array $data = []): TestResponse
    {
        $this->forgetRequestState();

        $response = $this->call($method, $uri, $data, $this->prepareCookiesForRequest());

        foreach ($response->headers->getCookies() as $cookie) {
            $this->withCookie($cookie->getName(), (string) $response->getCookie($cookie->getName())->getValue());
        }

        return $response;
    }

    protected function callApi(string $token): TestResponse
    {
        $this->forgetRequestState();

        return $this->get('/api/me', ['Authorization' => "Bearer {$token}"]);
    }

    protected function assertSignedIn(string $guard, int $id): void
    {
        $this->browse('GET', self::PORTAL_PAGES[$guard])->assertOk()->assertSeeText("{$guard}:{$id}");
    }

    protected function assertSignedOut(string $guard): void
    {
        $loginPath = ['customer' => '/login', 'vendor' => '/vendor/login', 'admin' => '/admin/login'][$guard];

        $this->browse('GET', self::PORTAL_PAGES[$guard])->assertRedirect($loginPath);
    }

    protected function loginPathFor(string $guard, int $id): string
    {
        return ['customer' => '', 'vendor' => '/vendor', 'admin' => '/admin'][$guard]."/login/{$id}";
    }

    protected function createAccount(string $guard, int $id): User|VendorUser|Admin
    {
        return match ($guard) {
            'customer' => User::factory()->create(['id' => $id]),
            'vendor' => VendorUser::factory()->create(['id' => $id, 'vendor_id' => 1]),
            'admin' => Admin::factory()->create(['id' => $id]),
        };
    }

    /**
     * Drop the guards, session store and the redirector that holds on to the store,
     * which PHP would discard between real requests.
     */
    private function forgetRequestState(): void
    {
        Auth::forgetGuards();
        $this->app->make('session')->forgetDrivers();
        $this->app->forgetInstance('session.store');
        $this->app->forgetInstance('redirect');
    }
}
