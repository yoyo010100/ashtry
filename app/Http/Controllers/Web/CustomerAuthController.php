<?php

namespace App\Http\Controllers\Web;

use App\Domain\Auth\Services\CustomerAuthService;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * Customer sign-in, signup, sign-out and password reset for the storefront.
 */
class CustomerAuthController extends Controller
{
    private const FORGOT_PASSWORD_MESSAGE = 'If that email address is in our system, we have sent a password reset link.';

    public function __construct(private CustomerAuthService $auth) {}

    public function login(Request $request): JsonResponse|RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email', 'max:191'],
            'password' => ['required', 'string'],
        ]);

        $user = $this->auth->login(
            $credentials['email'],
            $credentials['password'],
            $request->ip(),
            $request->userAgent(),
        );

        Auth::guard('customer')->login($user, $request->boolean('remember'));
        $request->session()->regenerate();

        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'Signed in.',
                'user' => $this->userPayload($user),
            ]);
        }

        return redirect()->intended('/')->with('status', 'Signed in.');
    }

    public function signup(Request $request): JsonResponse|RedirectResponse
    {
        $attributes = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:191'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string'],
        ]);

        $user = $this->auth->register($attributes);

        Auth::guard('customer')->login($user);
        $request->session()->regenerate();

        if ($request->expectsJson()) {
            return response()->json([
                'message' => 'Account created.',
                'user' => $this->userPayload($user),
            ], 201);
        }

        return redirect('/')->with('status', 'Account created.');
    }

    public function logout(Request $request): JsonResponse|RedirectResponse
    {
        Auth::guard('customer')->logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        if ($request->expectsJson()) {
            return response()->json(['message' => 'Signed out.']);
        }

        return redirect('/')->with('status', 'Signed out.');
    }

    public function forgotPassword(Request $request): JsonResponse|RedirectResponse
    {
        $email = $request->input('email');
        $this->auth->sendPasswordResetLink(is_string($email) ? $email : '');

        if ($request->expectsJson()) {
            return response()->json(['message' => self::FORGOT_PASSWORD_MESSAGE]);
        }

        return redirect('/login')->with('status', self::FORGOT_PASSWORD_MESSAGE);
    }

    public function resetPassword(Request $request): JsonResponse|RedirectResponse
    {
        $attributes = $request->validate([
            'email' => ['required', 'string', 'max:191'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $this->auth->resetPassword(
            $attributes['email'],
            $attributes['token'],
            $attributes['password'],
        );

        if ($request->expectsJson()) {
            return response()->json(['message' => 'Your password has been reset.']);
        }

        return redirect('/login')->with('status', 'Your password has been reset.');
    }

    /**
     * @return array{id: int, name: string, email: string, phone: string|null}
     */
    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
        ];
    }
}
