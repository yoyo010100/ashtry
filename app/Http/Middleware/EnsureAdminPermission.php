<?php

namespace App\Http\Middleware;

use App\Domain\Auth\Enums\AuthGuard;
use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Limits a route to admins with a permission, as in "admin.permission:orders".
 *
 * With several, as in "admin.permission:staff,staff_salaries", all are required.
 * Must run after the "admin" middleware group.
 */
class EnsureAdminPermission
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string $permission, string ...$morePermissions): Response
    {
        /** @var Admin|null $admin */
        $admin = Auth::guard(AuthGuard::Admin->value)->user();

        foreach ([$permission, ...$morePermissions] as $required) {
            abort_unless($admin?->hasPermission($required) === true, 403, 'You do not have permission to do this.');
        }

        return $next($request);
    }
}
