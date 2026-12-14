<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One area of the back office that an admin may use.
 *
 * Rows are only ever added or removed. The primary key is the admin and the
 * permission together, which Eloquent does not support, so a grant must be
 * removed with a query: $admin->permissions()->where('permission', ...)->delete().
 */
#[Fillable(['admin_id', 'permission', 'granted_by_admin_id'])]
class AdminPermission extends Model
{
    public const UPDATED_AT = null;

    public $incrementing = false;

    /**
     * Blank so that deleting one model fails instead of removing every
     * permission the admin has.
     *
     * @var string|null
     */
    protected $primaryKey = null;

    /**
     * @return BelongsTo<Admin, $this>
     */
    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class);
    }

    /**
     * @return BelongsTo<Admin, $this>
     */
    public function grantedBy(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'granted_by_admin_id');
    }
}
