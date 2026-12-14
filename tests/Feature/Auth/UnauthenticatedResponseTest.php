<?php

namespace Tests\Feature\Auth;

use Illuminate\Support\Facades\Route;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class UnauthenticatedResponseTest extends TestCase
{
    /**
     * @return array<string, array{string, string, string}>
     */
    public static function protectedPages(): array
    {
        return [
            'storefront page' => ['/account', 'auth:customer', '/login'],
            'vendor page' => ['/vendor/dashboard', 'auth:vendor', '/vendor/login'],
            'admin page' => ['/admin/dashboard', 'auth:admin', '/admin/login'],
            'storefront page with the default guard' => ['/account', 'auth', '/login'],
            'vendor page with the default guard' => ['/vendor/dashboard', 'auth', '/vendor/login'],
            'admin page with the default guard' => ['/admin/dashboard', 'auth', '/admin/login'],
            'super admin page with the default guard' => ['/superadmin/settings', 'auth', '/admin/login'],
            'admin guard outside the admin prefix' => ['/reports', 'auth:admin', '/admin/login'],
            'storefront path that only starts like a prefix' => ['/vendors', 'auth', '/login'],
        ];
    }

    #[DataProvider('protectedPages')]
    public function test_web_request_redirects_to_the_login_page_of_the_portal(string $uri, string $middleware, string $loginPath): void
    {
        Route::middleware(['web', $middleware])->get($uri, fn () => 'secret');

        $this->get($uri)->assertRedirect($loginPath);
    }

    public function test_api_request_returns_401_json_without_an_accept_header(): void
    {
        Route::middleware(['api', 'auth:sanctum'])->get('/api/me', fn () => 'secret');

        $this->get('/api/me')
            ->assertUnauthorized()
            ->assertExactJson(['message' => 'Unauthenticated.']);
    }

    public function test_web_request_that_expects_json_returns_401(): void
    {
        Route::middleware(['web', 'auth:admin'])->get('/admin/dashboard', fn () => 'secret');

        $this->getJson('/admin/dashboard')
            ->assertUnauthorized()
            ->assertExactJson(['message' => 'Unauthenticated.']);
    }
}
