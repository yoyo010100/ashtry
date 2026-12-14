<?php

namespace App\Http\Middleware;

use App\Domain\Auth\Enums\AuthGuard;
use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Limits a route to one role, as in "admin.role:super". Super admins pass every check.
 *
 * Must run after the "admin" middleware group.
 */
class EnsureAdminRole
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next, string $role): Response
    {
        /** @var Admin|null $admin */
        $admin = Auth::guard(AuthGuard::Admin->value)->user();

        abort_unless(
            $admin !== null && ($admin->isSuperAdmin() || $admin->role === $role),
            403,
            'You do not have access to this area.',
        );

        return $next($request);
    }
}
