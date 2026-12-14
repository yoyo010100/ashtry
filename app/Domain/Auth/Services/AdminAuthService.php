<?php

namespace App\Domain\Auth\Services;

use App\Domain\Auth\Enums\AuthGuard;
use App\Models\Admin;
use App\Models\AuthSetting;
use Illuminate\Contracts\Session\Session;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Authenticates admins and super admins for the back office.
 *
 * Applies the policy in auth_settings, the login_attempts audit trail, the
 * per-account lockout and the maximum length of an admin session.
 */
class AdminAuthService
{
    /**
     * The session key holding the Unix time at which the admin signed in.
     */
    public const SIGNED_IN_AT_KEY = 'admin_signed_in_at';

    private const INVALID_CREDENTIALS = 'These credentials do not match our records.';

    public function __construct(private SessionManager $sessions) {}

    /**
     * Verify an admin's credentials and apply the lockout policy.
     *
     * Every attempt is written to login_attempts. All failures look the same, so
     * they do not reveal which accounts exist, are locked or are deactivated.
     *
     * @throws ValidationException
     */
    public function login(string $email, string $password, ?string $ipAddress = null, ?string $userAgent = null): Admin
    {
        $email = Str::lower(trim($email));
        $admin = Admin::query()->where('email', $email)->first();

        if ($admin === null
            || ! $admin->is_active
            || $admin->locked_until?->isFuture()
            || ! $this->passwordMatches($admin, $password)
        ) {
            $this->recordAttempt($email, $ipAddress, $userAgent, false);

            throw ValidationException::withMessages(['email' => self::INVALID_CREDENTIALS]);
        }

        $admin->forceFill([
            'failed_login_attempts' => 0,
            'locked_until' => null,
            'last_login_at' => now(),
        ])->save();

        $this->recordAttempt($email, $ipAddress, $userAgent, true);

        return $admin;
    }

    /**
     * Start the clock that limits how long the session may last.
     */
    public function markSignedIn(Session $session): void
    {
        $session->put(self::SIGNED_IN_AT_KEY, now()->getTimestamp());
    }

    /**
     * Determine if the admin signed in longer ago than admin_session_hours allows.
     *
     * Activity does not extend the session. One without a sign-in time counts as
     * expired, so a login that skips markSignedIn() cannot last forever.
     */
    public function sessionHasExpired(Session $session): bool
    {
        $signedInAt = $session->get(self::SIGNED_IN_AT_KEY);

        if (! is_int($signedInAt)) {
            return true;
        }

        $maximumSeconds = max(1, AuthSetting::current()->admin_session_hours) * 3600;

        return now()->getTimestamp() >= $signedInAt + $maximumSeconds;
    }

    /**
     * Replace an admin's password and sign them out everywhere.
     *
     * The caller must regenerate the current session to keep it signed in.
     *
     * @throws ValidationException
     */
    public function changePassword(Admin $admin, string $currentPassword, string $newPassword): void
    {
        if (! Hash::check($currentPassword, $admin->password)) {
            throw ValidationException::withMessages([
                'current_password' => 'The current password is incorrect.',
            ]);
        }

        $minimum = max(1, AuthSetting::current()->min_password_length);

        if (Str::length($newPassword) < $minimum) {
            throw ValidationException::withMessages([
                'password' => "The password must be at least {$minimum} characters.",
            ]);
        }

        if (Hash::check($newPassword, $admin->password)) {
            throw ValidationException::withMessages([
                'password' => 'The new password must be different from the current password.',
            ]);
        }

        DB::transaction(function () use ($admin, $newPassword): void {
            $admin->forceFill([
                'password' => $newPassword,
                'password_changed_at' => now(),
                'must_change_password' => false,
            ])->save();

            $this->sessions->revokeAllFor(AuthGuard::Admin->value, $admin->id);
        });
    }

    /**
     * Check the password, counting a wrong one towards the lockout.
     */
    private function passwordMatches(Admin $admin, string $password): bool
    {
        if (Hash::check($password, $admin->password)) {
            return true;
        }

        $this->registerFailedAttempt($admin);

        return false;
    }

    /**
     * Count a wrong password and lock the account when the limit is reached.
     *
     * The row is locked while counting, so that parallel guesses are all counted.
     */
    private function registerFailedAttempt(Admin $admin): void
    {
        $settings = AuthSetting::current();

        DB::transaction(function () use ($admin, $settings): void {
            $current = Admin::query()->lockForUpdate()->find($admin->id);

            if ($current === null) {
                return;
            }

            $previousAttempts = $current->locked_until?->isPast() ? 0 : $current->failed_login_attempts;
            $attempts = min(255, $previousAttempts + 1);
            $isLocked = $attempts >= max(1, $settings->max_login_attempts);

            $current->forceFill([
                'failed_login_attempts' => $attempts,
                'locked_until' => $isLocked ? now()->addMinutes(max(1, $settings->lockout_minutes)) : null,
            ])->save();
        });
    }

    /**
     * Append one row to the login_attempts audit table.
     */
    private function recordAttempt(string $email, ?string $ipAddress, ?string $userAgent, bool $wasSuccessful): void
    {
        DB::table('login_attempts')->insert([
            'guard' => AuthGuard::Admin->value,
            'email' => Str::limit($email, 191, ''),
            'ip_address' => $ipAddress ?: '0.0.0.0',
            'was_successful' => $wasSuccessful,
            'user_agent' => $userAgent === null ? null : Str::limit($userAgent, 255, ''),
        ]);
    }
}
