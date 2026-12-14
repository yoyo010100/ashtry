<?php

namespace Tests\Feature\Models;

use App\Models\Admin;
use App\Models\User;
use App\Models\VendorUser;
use Illuminate\Database\Eloquent\Model;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\CreatesLiveTables;
use Tests\TestCase;

class AccountModelsTest extends TestCase
{
    use CreatesLiveTables;

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables('users', 'vendor_users', 'admins');
    }

    /**
     * @return array<string, array{class-string<Model>, array<string, mixed>}>
     */
    public static function accounts(): array
    {
        return [
            'customer' => [User::class, []],
            'vendor user' => [VendorUser::class, ['vendor_id' => 1]],
            'admin' => [Admin::class, []],
        ];
    }

    /**
     * @param  class-string<Model>  $model
     * @param  array<string, mixed>  $attributes
     */
    #[DataProvider('accounts')]
    public function test_password_is_hashed_with_argon2id_and_left_out_of_json(string $model, array $attributes): void
    {
        $account = $model::factory()->create(['password' => 'correct horse', ...$attributes])->fresh();

        $this->assertSame('argon2id', password_get_info($account->password)['algoName']);
        $this->assertTrue(password_verify('correct horse', $account->password));
        $this->assertArrayNotHasKey('password', $account->toArray());
        $this->assertArrayNotHasKey('remember_token', $account->toArray());
    }

    public function test_privileged_columns_are_not_mass_assignable(): void
    {
        $this->assertFalse((new User)->isFillable('is_active'));
        $this->assertFalse((new VendorUser)->isFillable('vendor_id'));
        $this->assertFalse((new VendorUser)->isFillable('role'));
        $this->assertFalse((new Admin)->isFillable('role'));
    }

    public function test_deleting_a_customer_keeps_the_row(): void
    {
        $customer = User::factory()->create();

        $customer->delete();

        $this->assertSoftDeleted($customer);
    }
}
