<?php

namespace App\Http\Controllers\Web;

use App\Domain\Auth\Services\AdminAuthService;
use App\Http\Controllers\Controller;
use App\Http\Middleware\EnsureAdminPasswordChanged;
use App\Models\Admin;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Sign-in, sign-out and password rotation for admins and super admins.
 */
class AdminAuthController extends Controller
{
    private const HOME_PATH = '/admin/dashboard';

    public function __construct(private AdminAuthService $auth) {}

    public function login(Request $request): JsonResponse|RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email', 'max:191'],
            'password' => ['required', 'string'],
        ]);

        $admin = $this->auth->login(
            $credentials['email'],
            $credentials['password'],
            $request->ip(),
            $request->userAgent(),
        );

        Auth::guard('admin')->login($admin);
        $request->session()->regenerate();
        $this->auth->markSignedIn($request->session());

        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'Signed in.',
                'user' => $this->userPayload($admin),
            ]);
        }

        if ($admin->must_change_password) {
            return redirect(EnsureAdminPasswordChanged::CHANGE_PASSWORD_PATH);
        }

        return redirect()->intended(self::HOME_PATH)->with('status', 'Signed in.');
    }

    public function logout(Request $request): JsonResponse|RedirectResponse
    {
        Auth::guard('admin')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->expectsJson()) {
            return response()->json(['message' => 'Signed out.']);
        }

        return redirect('/admin/login')->with('status', 'Signed out.');
    }

    public function changePassword(Request $request): JsonResponse|RedirectResponse
    {
        $attributes = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed'],
        ]);

        $this->auth->changePassword(
            Auth::guard('admin')->user(),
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
     * @return array{id: int, name: string, email: string, role: string, must_change_password: bool}
     */
    private function userPayload(Admin $admin): array
    {
        return [
            'id' => $admin->id,
            'name' => $admin->name,
            'email' => $admin->email,
            'role' => $admin->role,
            'must_change_password' => $admin->must_change_password,
        ];
    }
}
