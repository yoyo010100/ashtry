<?php

namespace App\Models;

use Database\Factories\VendorUserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * A person who signs in to the portal on behalf of a vendor.
 */
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password'])]
class VendorUser extends Authenticatable
{
    /** @use HasFactory<VendorUserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Blank because the table has no remember_token column, which makes Laravel
     * skip "remember me" for this model instead of writing to a missing column.
     *
     * @var string
     */
    protected $rememberTokenName = '';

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
