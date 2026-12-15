<?php

namespace App\Domain\Auth\Services;

use App\Domain\Auth\Enums\AuthGuard;
use App\Models\AuthSetting;
use App\Models\VendorUser;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Authenticates the people who sign in to the vendor portal.
 *
 * Applies the policy in auth_settings, the login_attempts audit trail and the
 * per-account lockout, and requires both the person and their vendor to be active.
 */
class VendorAuthService
{
    private const INVALID_CREDENTIALS = 'These credentials do not match our records.';

    private const LOGIN_DISABLED = 'Vendor login is currently disabled.';

    public function __construct(private SessionManager $sessions, private AccountLockout $lockout) {}

    /**
     * Verify a vendor user's credentials and apply the lockout policy.
     *
     * Every attempt is written to login_attempts. Apart from the portal being
     * closed, all failures look the same, so they do not reveal which accounts
     * exist, are locked or are suspended.
     *
     * @throws ValidationException
     */
    public function login(string $email, string $password, ?string $ipAddress = null, ?string $userAgent = null): VendorUser
    {
        $email = Str::lower(trim($email));

        if (! AuthSetting::current()->allow_vendor_login) {
            $this->recordAttempt($email, $ipAddress, $userAgent, false);

            throw ValidationException::withMessages(['email' => self::LOGIN_DISABLED]);
        }

        $vendorUser = VendorUser::query()->with('vendor')->where('email', $email)->first();

        if ($vendorUser === null
            || ! $vendorUser->canAccessPortal()
            || $this->lockout->isLocked($vendorUser)
            || ! $this->passwordMatches($vendorUser, $password)
        ) {
            $this->recordAttempt($email, $ipAddress, $userAgent, false);

            throw ValidationException::withMessages(['email' => self::INVALID_CREDENTIALS]);
        }

        $vendorUser->forceFill([
            'failed_login_attempts' => 0,
            'locked_until' => null,
            'last_login_at' => now(),
        ])->save();

        $this->recordAttempt($email, $ipAddress, $userAgent, true);

        return $vendorUser;
    }

    /**
     * Replace a vendor user's password and sign them out everywhere.
     *
     * The caller must regenerate the current session to keep it signed in.
     *
     * @throws ValidationException
     */
    public function changePassword(VendorUser $vendorUser, string $currentPassword, string $newPassword): void
    {
        if (! Hash::check($currentPassword, $vendorUser->password)) {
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

        if (Hash::check($newPassword, $vendorUser->password)) {
            throw ValidationException::withMessages([
                'password' => 'The new password must be different from the current password.',
            ]);
        }

        DB::transaction(function () use ($vendorUser, $newPassword): void {
            $vendorUser->forceFill([
                'password' => $newPassword,
                'password_changed_at' => now(),
                'must_change_password' => false,
            ])->save();

            $this->sessions->revokeAllFor(AuthGuard::Vendor->value, $vendorUser->id);
        });
    }

    /**
     * Check the password, counting a wrong one towards the lockout.
     */
    private function passwordMatches(VendorUser $vendorUser, string $password): bool
    {
        if (Hash::check($password, $vendorUser->password)) {
            return true;
        }

        $this->lockout->registerFailure($vendorUser);

        return false;
    }

    /**
     * Append one row to the login_attempts audit table.
     */
    private function recordAttempt(string $email, ?string $ipAddress, ?string $userAgent, bool $wasSuccessful): void
    {
        DB::table('login_attempts')->insert([
            'guard' => AuthGuard::Vendor->value,
            'email' => Str::limit($email, 191, ''),
            'ip_address' => $ipAddress ?: '0.0.0.0',
            'was_successful' => $wasSuccessful,
            'user_agent' => $userAgent === null ? null : Str::limit($userAgent, 255, ''),
        ]);
    }
}
