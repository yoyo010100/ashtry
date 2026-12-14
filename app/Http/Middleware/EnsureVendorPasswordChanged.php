<?php

namespace App\Http\Middleware;

use App\Domain\Auth\Enums\AuthGuard;
use App\Models\VendorUser;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * Keeps a vendor user on the password page until they replace a temporary password.
 *
 * Must run after auth:vendor.
 */
class EnsureVendorPasswordChanged
{
    public const CHANGE_PASSWORD_PATH = '/vendor/password/change';

    private const MESSAGE = 'You must change your password before continuing.';

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        /** @var VendorUser $vendorUser */
        $vendorUser = Auth::guard(AuthGuard::Vendor->value)->user();

        if (! $vendorUser->must_change_password || $request->is(ltrim(self::CHANGE_PASSWORD_PATH, '/'))) {
            return $next($request);
        }

        if ($request->expectsJson()) {
            return response()->json(['message' => self::MESSAGE], 403);
        }

        return redirect(self::CHANGE_PASSWORD_PATH)->with('status', self::MESSAGE);
    }
}
