<?php

namespace App\Models;

use Database\Factories\AdminFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * A member of the ASHTRY back office.
 */
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password'])]
class Admin extends Authenticatable
{
    /** @use HasFactory<AdminFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    public const ROLE_ADMIN = 'admin';

    public const ROLE_SUPER = 'super';

    /**
     * Blank because the table has no remember_token column, which makes Laravel
     * skip "remember me" for this model instead of writing to a missing column.
     *
     * @var string
     */
    protected $rememberTokenName = '';

    /**
     * Get the permissions granted to the admin. Super admins need none.
     *
     * @return HasMany<AdminPermission, $this>
     */
    public function permissions(): HasMany
    {
        return $this->hasMany(AdminPermission::class);
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === self::ROLE_SUPER;
    }

    /**
     * Determine if the admin may use an area of the back office.
     *
     * @param  string  $perm  A value of admin_permissions.permission, such as "orders".
     */
    public function hasPermission(string $perm): bool
    {
        return $this->isSuperAdmin() || $this->permissions->containsStrict('permission', $perm);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'password' => 'hashed',
            'is_active' => 'boolean',
            'must_change_password' => 'boolean',
            'failed_login_attempts' => 'integer',
            'locked_until' => 'datetime',
            'last_login_at' => 'datetime',
            'password_changed_at' => 'datetime',
        ];
    }
}
