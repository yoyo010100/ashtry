<?php

namespace App\Http\Controllers\Api\V1;

use App\Domain\Auth\Services\CustomerAuthService;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * Customer authentication for the mobile app, using Sanctum bearer tokens.
 */
class AuthController extends Controller
{
    private const FORGOT_PASSWORD_MESSAGE = 'If that email address is in our system, we have sent a password reset link.';

    public function __construct(private CustomerAuthService $auth) {}

    public function register(Request $request): JsonResponse
    {
        $attributes = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'string', 'email', 'max:191'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $this->auth->register($attributes);

        return response()->json([
            'message' => 'Account created.',
            'user' => $this->userPayload($user),
            ...$this->tokenPayload($user, $request),
        ], 201);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email', 'max:191'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:255'],
        ]);

        $user = $this->auth->login(
            $credentials['email'],
            $credentials['password'],
            $request->ip(),
            $request->userAgent(),
        );

        return response()->json([
            'message' => 'Signed in.',
            'user' => $this->userPayload($user),
            ...$this->tokenPayload($user, $request),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $token = $user instanceof User ? $user->currentAccessToken() : null;

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json(['message' => 'Signed out.']);
    }

    public function me(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        return response()->json([
            'user' => $this->userPayload($user),
        ]);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        $email = $request->input('email');
        $this->auth->sendPasswordResetLink(is_string($email) ? $email : '');

        return response()->json(['message' => self::FORGOT_PASSWORD_MESSAGE]);
    }

    public function resetPassword(Request $request): JsonResponse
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

        return response()->json(['message' => 'Your password has been reset.']);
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

    /**
     * @return array{token: string, token_type: string}
     */
    private function tokenPayload(User $user, Request $request): array
    {
        $deviceName = $request->string('device_name')->trim()->toString();

        return [
            'token' => $user->createToken($deviceName !== '' ? $deviceName : 'mobile')->plainTextToken,
            'token_type' => 'Bearer',
        ];
    }
}
