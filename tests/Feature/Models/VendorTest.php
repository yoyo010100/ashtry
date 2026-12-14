<?php

namespace Tests\Feature\Models;

use App\Models\Vendor;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Schema;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\Support\CreatesLiveTables;
use Tests\TestCase;

class VendorTest extends TestCase
{
    use CreatesLiveTables;

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables('vendors');
    }

    public function test_fillable_and_cast_columns_exist_in_the_live_schema(): void
    {
        $vendor = new Vendor;
        $used = [...$vendor->getFillable(), ...array_keys($vendor->getCasts())];

        $this->assertSame([], array_values(array_diff($used, Schema::getColumnListing('vendors'))));
    }

    public function test_money_and_dates_are_cast(): void
    {
        $vendor = Vendor::factory()->create([
            'commission_rate' => 12.5,
            'monthly_subscription_fee' => 300,
            'subscription_billing_start_date' => '2026-12-01',
        ])->fresh();

        $this->assertSame('12.50', $vendor->commission_rate);
        $this->assertSame('300.00', $vendor->monthly_subscription_fee);
        $this->assertInstanceOf(Carbon::class, $vendor->subscription_billing_start_date);
        $this->assertSame(7, $vendor->subscription_grace_days);
        $this->assertSame(Vendor::SELLER_EXTERNAL, $vendor->seller_type);
    }

    #[TestWith(['seller_type'])]
    #[TestWith(['status'])]
    #[TestWith(['commission_rate'])]
    #[TestWith(['monthly_subscription_fee'])]
    #[TestWith(['subscription_billing_start_date'])]
    #[TestWith(['subscription_grace_days'])]
    #[TestWith(['approved_by_admin_id'])]
    #[TestWith(['status_changed_at'])]
    #[TestWith(['suspension_reason'])]
    public function test_admin_controlled_columns_are_not_mass_assignable(string $column): void
    {
        $this->assertFalse((new Vendor)->isFillable($column));
    }

    public function test_deleting_a_vendor_keeps_the_row(): void
    {
        $vendor = Vendor::factory()->create();

        $vendor->delete();

        $this->assertSoftDeleted($vendor);
        $this->assertFalse($vendor->isActive());
    }
}
