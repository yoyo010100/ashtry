<?php

namespace App\Domain\Auth\Services;

use App\Models\AuthSetting;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Authenticates storefront customers for the web and the mobile API.
 *
 * Both entry points share the policy in auth_settings, the login_attempts
 * audit trail, the per-account lockout and the password_reset_tokens table.
 */
class CustomerAuthService
{
    public const GUARD = 'customer';

    public const RESET_TOKEN_TTL_MINUTES = 15;

    public const RESET_TOKEN_MAX_ATTEMPTS = 5;

    private const INVALID_CREDENTIALS = 'These credentials do not match our records.';

    private const RESET_TOKEN_INVALID = 'This password reset token is invalid or has expired.';

    /**
     * Create a customer account when signup is open and the password is long enough.
     *
     * @param  array{name: string, email: string, password: string, phone?: string|null}  $attributes
     *
     * @throws ValidationException
     */
    public function register(array $attributes): User
    {
        $settings = AuthSetting::current();

        if (! $settings->allow_signup) {
            throw ValidationException::withMessages([
                'email' => 'New account registration is currently disabled.',
            ]);
        }

        $this->ensurePasswordIsLongEnough($attributes['password'], $settings);

        $email = $this->normalizeEmail($attributes['email']);

        if (User::withTrashed()->where('email', $email)->exists()) {
            throw ValidationException::withMessages([
                'email' => 'The email address has already been taken.',
            ]);
        }

        return User::create([
            'name' => trim($attributes['name']),
            'email' => $email,
            'phone' => $attributes['phone'] ?? null,
            'password' => $attributes['password'],
        ]);
    }

    /**
     * Verify a customer's credentials and apply the lockout policy.
     *
     * Every attempt is written to login_attempts, including attempts for
     * addresses that do not belong to an account.
     *
     * @throws ValidationException
     */
    public function login(string $email, string $password, ?string $ipAddress = null, ?string $userAgent = null): User
    {
        $email = $this->normalizeEmail($email);
        $settings = AuthSetting::current();
        $user = User::withTrashed()->where('email', $email)->first();

        if ($user === null || $user->trashed() || ! $user->is_active) {
            $this->recordAttempt($email, $ipAddress, $userAgent, false);
            $this->fail();
        }

        if ($user->locked_until !== null && $user->locked_until->isFuture()) {
            $this->recordAttempt($email, $ipAddress, $userAgent, false);
            $this->fail();
        }

        if ($user->locked_until !== null) {
            $user->forceFill(['failed_login_attempts' => 0, 'locked_until' => null])->save();
        }

        if (! Hash::check($password, $user->password)) {
            $this->registerFailedAttempt($user, $settings);
            $this->recordAttempt($email, $ipAddress, $userAgent, false);
            $this->fail();
        }

        $user->forceFill(['failed_login_attempts' => 0, 'locked_until' => null])->save();
        $this->recordAttempt($email, $ipAddress, $userAgent, true);

        return $user;
    }

    /**
     * Store a hashed, 15-minute reset token without revealing whether the email exists.
     */
    public function sendPasswordResetLink(string $email): void
    {
        $email = $this->normalizeEmail($email);

        $user = User::query()
            ->where('email', $email)
            ->where('is_active', true)
            ->first();

        if ($user === null) {
            return;
        }

        $token = Str::random(64);

        DB::transaction(function () use ($email, $token): void {
            DB::table('password_reset_tokens')
                ->where('guard', self::GUARD)
                ->where('email', $email)
                ->whereNull('used_at')
                ->update(['used_at' => now()]);

            DB::table('password_reset_tokens')->insert([
                'guard' => self::GUARD,
                'email' => $email,
                'token_hash' => Hash::make($token),
                'attempts' => 0,
                'expires_at' => now()->addMinutes(self::RESET_TOKEN_TTL_MINUTES),
                'used_at' => null,
                'created_at' => now(),
            ]);
        });
    }

    /**
     * Replace a customer's password using a valid, unused reset token.
     *
     * @throws ValidationException
     */
    public function resetPassword(string $email, string $token, string $password): User
    {
        $email = $this->normalizeEmail($email);
        $settings = AuthSetting::current();

        $this->ensurePasswordIsLongEnough($password, $settings);

        $record = DB::table('password_reset_tokens')
            ->where('guard', self::GUARD)
            ->where('email', $email)
            ->whereNull('used_at')
            ->orderByDesc('id')
            ->first();

        if ($record === null || $record->attempts >= self::RESET_TOKEN_MAX_ATTEMPTS) {
            $this->failReset();
        }

        if (Carbon::parse($record->expires_at)->isPast()) {
            $this->failReset();
        }

        if (! Hash::check($token, $record->token_hash)) {
            DB::table('password_reset_tokens')
                ->where('id', $record->id)
                ->increment('attempts');

            $this->failReset();
        }

        $user = User::query()
            ->where('email', $email)
            ->where('is_active', true)
            ->first();

        if ($user === null) {
            $this->failReset();
        }

        DB::transaction(function () use ($user, $record, $email, $password): void {
            $user->forceFill([
                'password' => $password,
                'password_changed_at' => now(),
                'failed_login_attempts' => 0,
                'locked_until' => null,
            ])->save();

            DB::table('password_reset_tokens')
                ->where('id', $record->id)
                ->update(['used_at' => now()]);

            DB::table('password_reset_tokens')
                ->where('guard', self::GUARD)
                ->where('email', $email)
                ->where('id', '!=', $record->id)
                ->whereNull('used_at')
                ->update(['used_at' => now()]);
        });

        return $user;
    }

    /**
     * Count a wrong password and lock the account when the limit is reached.
     */
    private function registerFailedAttempt(User $user, AuthSetting $settings): void
    {
        $attempts = min(255, $user->failed_login_attempts + 1);
        $attributes = ['failed_login_attempts' => $attempts];

        if ($attempts >= max(1, $settings->max_login_attempts)) {
            $attributes['locked_until'] = now()->addMinutes(max(1, $settings->lockout_minutes));
        }

        $user->forceFill($attributes)->save();
    }

    /**
     * Append one row to the login_attempts audit table.
     */
    private function recordAttempt(string $email, ?string $ipAddress, ?string $userAgent, bool $wasSuccessful): void
    {
        DB::table('login_attempts')->insert([
            'guard' => self::GUARD,
            'email' => Str::limit($email, 191, ''),
            'ip_address' => $ipAddress ?: '0.0.0.0',
            'was_successful' => $wasSuccessful,
            'user_agent' => $userAgent === null ? null : Str::limit($userAgent, 255, ''),
        ]);
    }

    /**
     * @throws ValidationException
     */
    private function ensurePasswordIsLongEnough(string $password, AuthSetting $settings): void
    {
        $minimum = max(1, $settings->min_password_length);

        if (Str::length($password) < $minimum) {
            throw ValidationException::withMessages([
                'password' => "The password must be at least {$minimum} characters.",
            ]);
        }
    }

    private function normalizeEmail(string $email): string
    {
        return Str::lower(trim($email));
    }

    /**
     * @return never
     *
     * @throws ValidationException
     */
    private function fail(): void
    {
        throw ValidationException::withMessages([
            'email' => self::INVALID_CREDENTIALS,
        ]);
    }

    /**
     * @return never
     *
     * @throws ValidationException
     */
    private function failReset(): void
    {
        throw ValidationException::withMessages([
            'email' => self::RESET_TOKEN_INVALID,
        ]);
    }
}
