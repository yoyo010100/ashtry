<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * The single row of authentication policy that admins can change.
 */
#[Fillable([
    'allow_signup',
    'allow_vendor_login',
    'min_password_length',
    'admin_session_hours',
    'require_email_verification',
    'max_login_attempts',
    'lockout_minutes',
])]
class AuthSetting extends Model
{
    public const CREATED_AT = null;

    private const CACHE_KEY = 'auth_settings.current';

    private const CACHE_SECONDS = 300;

    /**
     * The column defaults, used until the settings row exists.
     *
     * @var array<string, int>
     */
    protected $attributes = [
        'allow_signup' => 1,
        'allow_vendor_login' => 1,
        'min_password_length' => 8,
        'admin_session_hours' => 8,
        'require_email_verification' => 0,
        'max_login_attempts' => 5,
        'lockout_minutes' => 15,
    ];

    /**
     * Get the settings in force.
     *
     * Raw attributes are cached rather than the model, because the cache is
     * configured to refuse to unserialize objects. Saving the model clears the
     * cache; an edit made directly in the database shows up once it expires.
     */
    public static function current(): self
    {
        $attributes = Cache::remember(
            self::CACHE_KEY,
            self::CACHE_SECONDS,
            fn (): ?array => self::query()->orderBy('id')->first()?->getAttributes(),
        );

        return $attributes === null ? new self : (new self)->newFromBuilder($attributes);
    }

    protected static function booted(): void
    {
        $forgetCached = fn () => DB::afterCommit(fn () => Cache::forget(self::CACHE_KEY));

        static::saved($forgetCached);
        static::deleted($forgetCached);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'allow_signup' => 'boolean',
            'allow_vendor_login' => 'boolean',
            'min_password_length' => 'integer',
            'admin_session_hours' => 'integer',
            'require_email_verification' => 'boolean',
            'max_login_attempts' => 'integer',
            'lockout_minutes' => 'integer',
        ];
    }
}
