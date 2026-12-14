<?php

namespace Database\Factories;

use App\Models\Admin;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;

/**
 * @extends Factory<Admin>
 */
class AdminFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'password' => static::$password ??= Hash::make('password'),
            'must_change_password' => false,
        ];
    }

    /**
     * Indicate that the admin has every permission.
     */
    public function superAdmin(): static
    {
        return $this->state(fn (array $attributes) => [
            'role' => Admin::ROLE_SUPER,
        ]);
    }

    /**
     * Grant permissions to the admin.
     */
    public function withPermissions(string ...$permissions): static
    {
        return $this->afterCreating(fn (Admin $admin) => $admin->permissions()->createMany(
            array_map(fn (string $permission): array => ['permission' => $permission], $permissions),
        ));
    }
}
