<?php

namespace App\Http\Middleware;

use App\Domain\Auth\Enums\AuthGuard;
use Closure;
use Illuminate\Contracts\Auth\Factory as AuthFactory;
use Illuminate\Http\Request;
use Illuminate\Session\SessionManager;
use Symfony\Component\HttpFoundation\Response;

/**
 * Gives the storefront, /vendor and /admin their own session cookie and default guard.
 * /superadmin shares those of /admin.
 *
 * Each sessions row can name one account only, so a browser that is signed in to
 * several portals needs one session per portal. Must run before StartSession.
 */
class UseGuardSession
{
    public function __construct(private SessionManager $sessions, private AuthFactory $auth) {}

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $guard = AuthGuard::fromRequest($request);

        $this->sessions->driver()->setName($guard->sessionCookie());
        $this->auth->shouldUse($guard->value);

        return $next($request);
    }
}
