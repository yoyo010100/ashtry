<?php

use App\Domain\Auth\Enums\AuthGuard;
use App\Http\Middleware\EnsureAdminIsActive;
use App\Http\Middleware\EnsureAdminPasswordChanged;
use App\Http\Middleware\EnsureAdminPermission;
use App\Http\Middleware\EnsureAdminRole;
use App\Http\Middleware\EnsureVendorIsActive;
use App\Http\Middleware\EnsureVendorPasswordChanged;
use App\Http\Middleware\UseGuardSession;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(prepend: UseGuardSession::class);

        // Every vendor portal route except login and logout belongs in this group.
        $middleware->group('vendor', [
            'auth:vendor',
            EnsureVendorIsActive::class,
            EnsureVendorPasswordChanged::class,
        ]);

        // The same goes for every back office route. Add "admin.role:super" on /superadmin
        // routes, and "admin.permission:..." on the routes of each area.
        $middleware->group('admin', [
            'auth:admin',
            EnsureAdminIsActive::class,
            EnsureAdminPasswordChanged::class,
        ]);

        $middleware->alias([
            'admin.role' => EnsureAdminRole::class,
            'admin.permission' => EnsureAdminPermission::class,
        ]);

        // The exception renderer below picks the login page, because only the exception knows the guard.
        $middleware->redirectGuestsTo(null);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $wantsJson = fn (Request $request): bool => $request->is('api/*') || $request->expectsJson();

        $exceptions->shouldRenderJsonWhen($wantsJson);

        $exceptions->render(function (AuthenticationException $exception, Request $request) use ($wantsJson) {
            if ($wantsJson($request)) {
                return null; // Laravel's own renderer answers with a 401 JSON response.
            }

            return redirect()->guest(AuthGuard::forUnauthenticated($exception->guards(), $request)->loginPath());
        });
    })->create();
