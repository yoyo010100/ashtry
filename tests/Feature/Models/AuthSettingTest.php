<?php

namespace Tests\Feature\Models;

use App\Models\AuthSetting;
use Illuminate\Support\Facades\DB;
use Tests\Support\CreatesLiveTables;
use Tests\TestCase;

class AuthSettingTest extends TestCase
{
    use CreatesLiveTables;

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables('auth_settings');
    }

    public function test_current_returns_the_stored_settings_and_queries_only_once(): void
    {
        DB::table('auth_settings')->insert(['min_password_length' => 12, 'allow_signup' => 0]);
        AuthSetting::current();

        $this->expectsDatabaseQueryCount(0);
        $settings = AuthSetting::current();

        $this->assertSame(12, $settings->min_password_length);
        $this->assertFalse($settings->allow_signup);
        $this->assertTrue($settings->exists);
    }

    public function test_saving_takes_effect_on_the_next_read(): void
    {
        DB::table('auth_settings')->insert(['max_login_attempts' => 5]);

        AuthSetting::current()->update(['max_login_attempts' => 3]);

        $this->assertSame(3, AuthSetting::current()->max_login_attempts);
        $this->assertDatabaseHas('auth_settings', ['id' => 1, 'max_login_attempts' => 3]);
    }

    public function test_current_falls_back_to_the_column_defaults_without_a_row(): void
    {
        $settings = AuthSetting::current();

        DB::table('auth_settings')->insert(['id' => 1]);
        $this->assertEquals(
            AuthSetting::query()->sole()->only(array_keys($settings->getAttributes())),
            $settings->only(array_keys($settings->getAttributes())),
        );
        $this->assertFalse($settings->exists);
    }
}
