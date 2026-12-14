<?php

namespace App\Domain\Auth\Services;

use App\Domain\Auth\Enums\AuthGuard;
use Illuminate\Auth\Events\Login;
use Illuminate\Contracts\Auth\Factory as AuthFactory;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use ValueError;

/**
 * Tracks who each session belongs to, and ends sessions on demand.
 */
class SessionManager
{
    /**
     * The session key holding the ID of the admin who is impersonating the user.
     */
    public const IMPERSONATOR_KEY = 'impersonated_by_admin_id';

    public function __construct(private AuthFactory $auth) {}

    /**
     * Sign an account out everywhere, effective from its next request.
     *
     * Deletes the account's sessions and API tokens, and clears its "remember me"
     * token, which would otherwise sign the browser straight back in. For an admin,
     * this also ends the sessions in which they are impersonating someone else.
     *
     * @throws ValueError if the guard is not a session guard
     */
    public function revokeAllFor(string $guard, int $id): void
    {
        $guard = AuthGuard::from($guard);
        $account = $this->auth->guard($guard->value)->getProvider()->createModel();

        DB::transaction(function () use ($guard, $id, $account): void {
            Sanctum::personalAccessTokenModel()::query()
                ->where('tokenable_type', $account->getMorphClass())
                ->where('tokenable_id', $id)
                ->delete();

            if ($rememberTokenColumn = $account->getRememberTokenName()) {
                $account->newQueryWithoutScopes()
                    ->whereKey($id)
                    ->update([$rememberTokenColumn => null]);
            }

            DB::connection(config('session.connection'))
                ->table(config('session.table'))
                ->where(fn ($query) => $query
                    ->where('guard_name', $guard->value)
                    ->where('authenticatable_id', $id))
                ->when($guard === AuthGuard::Admin, fn ($query) => $query
                    ->orWhere('impersonated_by_admin_id', $id))
                ->delete();
        });
    }

    /**
     * Mark the current session as an admin acting as the signed-in user.
     *
     * Call this after logging the user in, because a login clears the mark.
     */
    public function markImpersonatedBy(int $adminId): void
    {
        session()->put(self::IMPERSONATOR_KEY, $adminId);
    }

    /**
     * Give the session to whoever just logged in, and to nobody else.
     *
     * A sessions row can name one account only. A second login left in the same
     * session would not be recorded, so revokeAllFor() could never find it.
     */
    public function claimForLogin(Login $event): void
    {
        $newOwner = AuthGuard::tryFrom($event->guard);

        if ($newOwner === null) {
            return;
        }

        session()->forget(self::IMPERSONATOR_KEY);

        foreach (AuthGuard::cases() as $guard) {
            if ($guard !== $newOwner) {
                session()->forget([
                    $this->auth->guard($guard->value)->getName(),
                    "password_hash_{$guard->value}",
                ]);
            }
        }
    }
}
