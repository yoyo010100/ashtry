<?php

namespace App\Domain\Auth\Enums;

use Illuminate\Http\Request;

/**
 * The session guards, named as they are stored in sessions.guard_name.
 */
enum AuthGuard: string
{
    case Customer = 'customer';
    case Vendor = 'vendor';
    case Admin = 'admin';

    /**
     * Get the guard that owns the part of the site the request is for.
     */
    public static function fromRequest(Request $request): self
    {
        return match (true) {
            $request->is('admin', 'admin/*', 'superadmin', 'superadmin/*') => self::Admin,
            $request->is('vendor', 'vendor/*') => self::Vendor,
            default => self::Customer,
        };
    }

    /**
     * Get the guard whose login page an unauthenticated visitor needs.
     *
     * The guard the route asked for wins; a bare "auth" falls back to the path.
     *
     * @param  array<int, string|null>  $rejectedBy
     */
    public static function forUnauthenticated(array $rejectedBy, Request $request): self
    {
        foreach ($rejectedBy as $guard) {
            if ($sessionGuard = self::tryFrom((string) $guard)) {
                return $sessionGuard;
            }
        }

        return self::fromRequest($request);
    }

    public function loginPath(): string
    {
        return match ($this) {
            self::Customer => '/login',
            self::Vendor => '/vendor/login',
            self::Admin => '/admin/login',
        };
    }

    public function sessionCookie(): string
    {
        $cookie = config('session.cookie');

        return $this === self::Customer ? $cookie : "{$cookie}-{$this->value}";
    }
}
