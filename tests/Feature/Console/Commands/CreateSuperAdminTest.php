<?php

namespace Tests\Feature\Console\Commands;

use App\Models\Admin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\Support\CreatesLiveTables;
use Tests\TestCase;

class CreateSuperAdminTest extends TestCase
{
    use CreatesLiveTables;

    protected function setUp(): void
    {
        parent::setUp();

        $this->createLiveTables('admins', 'auth_settings');
    }

    public function test_creates_an_active_super_admin_with_a_hashed_password(): void
    {
        $this->artisan('ashtry:create-super-admin')
            ->expectsQuestion('Name', ' Ada Lovelace ')
            ->expectsQuestion('Email', ' Ada@Example.com ')
            ->expectsQuestion('Password', 'correct horse')
            ->expectsQuestion('Confirm password', 'correct horse')
            ->expectsOutputToContain('Super admin [ada@example.com] created.')
            ->doesntExpectOutputToContain('correct horse')
            ->assertSuccessful();

        $admin = Admin::query()->sole();
        $this->assertSame('Ada Lovelace', $admin->name);
        $this->assertSame('ada@example.com', $admin->email);
        $this->assertTrue($admin->isSuperAdmin());
        $this->assertTrue($admin->is_active);
        $this->assertFalse($admin->must_change_password);
        $this->assertTrue(Hash::check('correct horse', $admin->password));
    }

    public function test_rejects_an_email_that_is_already_an_admin(): void
    {
        $existing = Admin::factory()->create(['email' => 'ada@example.com']);

        $this->artisan('ashtry:create-super-admin')
            ->expectsQuestion('Name', 'Ada Lovelace')
            ->expectsQuestion('Email', 'Ada@example.com')
            ->expectsOutputToContain('The email has already been taken.')
            ->assertFailed();

        $this->assertDatabaseCount('admins', 1);
        $this->assertFalse($existing->fresh()->isSuperAdmin());
    }

    public function test_rejects_a_password_shorter_than_the_policy_allows(): void
    {
        DB::table('auth_settings')->insert(['min_password_length' => 12]);

        $this->artisan('ashtry:create-super-admin')
            ->expectsQuestion('Name', 'Ada Lovelace')
            ->expectsQuestion('Email', 'ada@example.com')
            ->expectsQuestion('Password', 'too short')
            ->expectsOutputToContain('The password field must be at least 12 characters.')
            ->assertFailed();

        $this->assertDatabaseCount('admins', 0);
    }

    public function test_rejects_a_confirmation_that_does_not_match(): void
    {
        $this->artisan('ashtry:create-super-admin')
            ->expectsQuestion('Name', 'Ada Lovelace')
            ->expectsQuestion('Email', 'ada@example.com')
            ->expectsQuestion('Password', 'correct horse')
            ->expectsQuestion('Confirm password', 'wrong horse')
            ->expectsOutputToContain('The passwords do not match.')
            ->assertFailed();

        $this->assertDatabaseCount('admins', 0);
    }

    public function test_refuses_to_run_without_interaction(): void
    {
        $this->artisan('ashtry:create-super-admin', ['--no-interaction' => true])
            ->expectsOutputToContain('it must be run interactively')
            ->assertFailed();

        $this->assertDatabaseCount('admins', 0);
    }
}
