<?php

namespace App\Domain\Auth\Services;

use App\Models\Admin;
use App\Models\AuthSetting;
use App\Models\User;
use App\Models\VendorUser;
use Illuminate\Support\Facades\DB;

/**
 * Locks an account after too many wrong passwords, as set in auth_settings.
 *
 * Shared by customers, vendor users and admins, whose tables have the same
 * failed_login_attempts and locked_until columns.
 */
class AccountLockout
{
    public function isLocked(User|VendorUser|Admin $account): bool
    {
        return $account->locked_until !== null && $account->locked_until->isFuture();
    }

    /**
     * Count a wrong password and lock the account when the limit is reached.
     *
     * The row is locked and read again while counting, so that parallel guesses
     * are all counted. The count starts over once an earlier lock has expired.
     */
    public function registerFailure(User|VendorUser|Admin $account): void
    {
        $settings = AuthSetting::current();

        DB::transaction(function () use ($account, $settings): void {
            /** @var User|VendorUser|Admin|null $current */
            $current = $account->newQuery()->lockForUpdate()->find($account->getKey());

            if ($current === null) {
                return;
            }

            $lockHasExpired = $current->locked_until !== null && ! $this->isLocked($current);
            $attempts = min(255, ($lockHasExpired ? 0 : $current->failed_login_attempts) + 1);
            $limitIsReached = $attempts >= max(1, $settings->max_login_attempts);

            $current->forceFill([
                'failed_login_attempts' => $attempts,
                'locked_until' => $limitIsReached ? now()->addMinutes(max(1, $settings->lockout_minutes)) : null,
            ])->save();
        });
    }
}
