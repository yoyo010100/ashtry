<?php

namespace Tests\Feature\Domain\Auth\Services;

use App\Domain\Auth\Services\AccountLockout;
use App\Models\Admin;
use App\Models\User;
use App\Models\VendorUser;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CreatesLiveTables;
use Tests\TestCase;

class AccountLockoutTest extends TestCase
{
    use CreatesLiveTables;

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables('users', 'vendors', 'vendor_users', 'admins', 'auth_settings');
    }

    /**
     * @return array<string, array{class-string<User|VendorUser|Admin>}>
     */
    public static function accounts(): array
    {
        return [
            'customer' => [User::class],
            'vendor user' => [VendorUser::class],
            'admin' => [Admin::class],
        ];
    }

    /**
     * Two requests that loaded the account before either one recorded its failure.
     *
     * @param  class-string<User|VendorUser|Admin>  $model
     */
    #[DataProvider('accounts')]
    public function test_failures_of_overlapping_requests_are_all_counted(string $model): void
    {
        DB::table('auth_settings')->insert(['max_login_attempts' => 2]);
        $id = $model::factory()->create()->id;
        $firstRequest = $model::find($id);
        $secondRequest = $model::find($id);
        $lockout = app(AccountLockout::class);

        $lockout->registerFailure($firstRequest);
        $this->assertFalse($lockout->isLocked($model::find($id)));
        $lockout->registerFailure($secondRequest);

        $this->assertSame(2, $model::find($id)->failed_login_attempts);
        $this->assertTrue($lockout->isLocked($model::find($id)));
    }

    public function test_a_lock_lasts_for_the_configured_minutes_and_then_the_count_starts_over(): void
    {
        $this->freezeSecond();
        DB::table('auth_settings')->insert(['max_login_attempts' => 1, 'lockout_minutes' => 10]);
        $customer = User::factory()->create(['failed_login_attempts' => 4]);
        $lockout = app(AccountLockout::class);

        $lockout->registerFailure($customer);
        $this->assertTrue($customer->fresh()->locked_until->equalTo(now()->addMinutes(10)));

        $this->travel(10)->minutes();
        $this->assertFalse($lockout->isLocked($customer->fresh()));
        $lockout->registerFailure($customer);
        $this->assertSame(1, $customer->fresh()->failed_login_attempts);
    }
}
