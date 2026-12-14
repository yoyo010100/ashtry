<?php

namespace App\Http\Middleware;

use App\Domain\Auth\Enums\AuthGuard;
use App\Domain\Auth\Services\AdminAuthService;
use App\Domain\Auth\Services\SessionManager;
use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ends the session of a deactivated admin, or one that has lasted too long.
 *
 * Must run after auth:admin. A deactivated admin is signed out everywhere. An
 * expired session ends alone, because each device has its own sign-in time.
 */
class EnsureAdminIsActive
{
    private const INACTIVE_MESSAGE = 'Your admin account is not active.';

    private const EXPIRED_MESSAGE = 'Your session has expired. Please sign in again.';

    public function __construct(private SessionManager $sessions, private AdminAuthService $auth) {}

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        /** @var Admin $admin */
        $admin = Auth::guard(AuthGuard::Admin->value)->user();

        if (! $admin->is_active) {
            $this->sessions->revokeAllFor(AuthGuard::Admin->value, $admin->id);

            return $this->signOut($request, self::INACTIVE_MESSAGE, 403);
        }

        if ($this->auth->sessionHasExpired($request->session())) {
            return $this->signOut($request, self::EXPIRED_MESSAGE, 401);
        }

        return $next($request);
    }

    private function signOut(Request $request, string $message, int $jsonStatus): Response
    {
        Auth::guard(AuthGuard::Admin->value)->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->expectsJson()) {
            return response()->json(['message' => $message], $jsonStatus);
        }

        return redirect()->guest(AuthGuard::Admin->loginPath())->withErrors(['email' => $message]);
    }
}
