<?php

namespace App\Models;

use Database\Factories\VendorFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * A business that sells on the marketplace.
 *
 * The columns that set the vendor's commercial terms and approval state are not
 * fillable, because only admins may change them.
 */
#[Fillable([
    'business_name',
    'slug',
    'contact_person',
    'email',
    'phone',
    'shipping_zone_id',
    'address',
    'logo_path',
    'tax_id',
    'commercial_register_no',
    'bank_name',
    'bank_account_name',
    'bank_iban',
    'payout_wallet_number',
])]
class Vendor extends Model
{
    /** @use HasFactory<VendorFactory> */
    use HasFactory, SoftDeletes;

    public const SELLER_EXTERNAL = 'external';

    public const SELLER_INTERNAL = 'internal';

    public const STATUS_PENDING = 'pending';

    public const STATUS_ACTIVE = 'active';

    public const STATUS_SUSPENDED = 'suspended';

    /**
     * Determine if the vendor is approved, not suspended and not deleted.
     */
    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE && ! $this->trashed();
    }

    /**
     * @return HasMany<VendorUser, $this>
     */
    public function users(): HasMany
    {
        return $this->hasMany(VendorUser::class);
    }

    /**
     * @return BelongsTo<Admin, $this>
     */
    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'approved_by_admin_id');
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'commission_rate' => 'decimal:2',
            'monthly_subscription_fee' => 'decimal:2',
            'subscription_billing_start_date' => 'date',
            'subscription_grace_days' => 'integer',
            'status_changed_at' => 'datetime',
        ];
    }
}
