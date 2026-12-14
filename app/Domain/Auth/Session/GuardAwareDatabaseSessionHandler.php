<?php

namespace App\Domain\Auth\Session;

use App\Domain\Auth\Enums\AuthGuard;
use App\Domain\Auth\Services\SessionManager;
use Illuminate\Session\DatabaseSessionHandler;

/**
 * Records which guard and account each row of the sessions table belongs to.
 */
class GuardAwareDatabaseSessionHandler extends DatabaseSessionHandler
{
    /**
     * Add the user information to the session payload.
     *
     * @param  array<string, mixed>  $payload
     * @return $this
     */
    protected function addUserInformation(&$payload)
    {
        $payload = [...$payload, ...$this->ownerColumns()];

        return $this;
    }

    /**
     * Get the ownership columns for the session being written.
     *
     * The login is read from the session itself instead of the guard's user(),
     * which could run a query or a "remember me" login in the middle of a save.
     *
     * @return array{user_id: ?int, guard_name: ?string, authenticatable_id: ?int, impersonated_by_admin_id: ?int}
     */
    private function ownerColumns(): array
    {
        $session = $this->container->make('session.store');

        foreach (AuthGuard::cases() as $guard) {
            $id = $session->get($this->container->make('auth')->guard($guard->value)->getName());

            if ($id !== null) {
                return [
                    'user_id' => $guard === AuthGuard::Customer ? $id : null,
                    'guard_name' => $guard->value,
                    'authenticatable_id' => $id,
                    'impersonated_by_admin_id' => $session->get(SessionManager::IMPERSONATOR_KEY),
                ];
            }
        }

        return [
            'user_id' => null,
            'guard_name' => null,
            'authenticatable_id' => null,
            'impersonated_by_admin_id' => null,
        ];
    }
}
