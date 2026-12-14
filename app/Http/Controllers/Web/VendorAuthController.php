<?php

namespace App\Http\Controllers\Web;

use App\Domain\Auth\Services\VendorAuthService;
use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureVendorPasswordChanged;
use App\Models\VendorUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Sign-in, sign-out and password rotation for the vendor portal.
 */
class VendorAuthController extends Controller
{
    private const HOME_PATH = '/vendor/dashboard';

    public function __construct(private VendorAuthService $auth) {}

    public function login(Request $request): JsonResponse|RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email', 'max:191'],
            'password' => ['required', 'string'],
        ]);

        $vendorUser = $this->auth->login(
            $credentials['email'],
            $credentials['password'],
            $request->ip(),
            $request->userAgent(),
        );

        Auth::guard('vendor')->login($vendorUser);
        $request->session()->regenerate();

        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'Signed in.',
                'user' => $this->userPayload($vendorUser),
            ]);
        }

        if ($vendorUser->must_change_password) {
            return redirect(EnsureVendorPasswordChanged::CHANGE_PASSWORD_PATH);
        }

        return redirect()->intended(self::HOME_PATH)->with('status', 'Signed in.');
    }

    public function logout(Request $request): JsonResponse|RedirectResponse
    {
        Auth::guard('vendor')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->expectsJson()) {
            return response()->json(['message' => 'Signed out.']);
        }

        return redirect('/vendor/login')->with('status', 'Signed out.');
    }

    public function changePassword(Request $request): JsonResponse|RedirectResponse
    {
        $attributes = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed'],
        ]);

        $this->auth->changePassword(
            Auth::guard('vendor')->user(),
            $attributes['current_password'],
            $attributes['password'],
        );

        $request->session()->regenerate();

        if ($request->expectsJson()) {
            return response()->json(['message' => 'Your password has been changed.']);
        }

        return redirect()->intended(self::HOME_PATH)->with('status', 'Your password has been changed.');
    }

    /**
     * @return array{id: int, vendor_id: int, name: string, email: string, role: string, must_change_password: bool}
     */
    private function userPayload(VendorUser $vendorUser): array
    {
        return [
            'id' => $vendorUser->id,
            'vendor_id' => $vendorUser->vendor_id,
            'name' => $vendorUser->name,
            'email' => $vendorUser->email,
            'role' => $vendorUser->role,
            'must_change_password' => $vendorUser->must_change_password,
        ];
    }
}
