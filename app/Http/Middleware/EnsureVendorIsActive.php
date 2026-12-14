<?php

namespace App\Http\Middleware;

use App\Domain\Auth\Enums\AuthGuard;
use App\Domain\Auth\Services\SessionManager;
use App\Models\VendorUser;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Signs a vendor user out everywhere once they or their vendor lose portal access.
 *
 * Must run after auth:vendor. The account and the vendor are read from the
 * database on every request, so a suspension applies from the next one.
 */
class EnsureVendorIsActive
{
    private const MESSAGE = 'Your vendor account is not active.';

    public function __construct(private SessionManager $sessions) {}

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        /** @var VendorUser $vendorUser */
        $vendorUser = Auth::guard(AuthGuard::Vendor->value)->user();

        if ($vendorUser->canAccessPortal()) {
            return $next($request);
        }

        $this->sessions->revokeAllFor(AuthGuard::Vendor->value, $vendorUser->id);
        Auth::guard(AuthGuard::Vendor->value)->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->expectsJson()) {
            return response()->json(['message' => self::MESSAGE], 403);
        }

        return redirect(AuthGuard::Vendor->loginPath())->withErrors(['email' => self::MESSAGE]);
    }
}
