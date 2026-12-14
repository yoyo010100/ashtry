<?php

namespace Database\Factories;

use App\Models\Vendor;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Vendor>
 */
class VendorFactory extends Factory
{
    /**
     * Define the model's default state: an approved vendor that may use the portal.
     *
     * There is no ShippingZone model yet, so on MySQL callers must pass the ID of
     * an existing zone to satisfy the foreign key.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'business_name' => fake()->company(),
            'slug' => fake()->unique()->slug(),
            'contact_person' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => fake()->numerify('+2010########'),
            'shipping_zone_id' => 1,
            'address' => fake()->streetAddress(),
            'status' => Vendor::STATUS_ACTIVE,
        ];
    }

    /**
     * Indicate that the vendor is still waiting for approval.
     */
    public function pending(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => Vendor::STATUS_PENDING,
        ]);
    }

    /**
     * Indicate that an admin has suspended the vendor.
     */
    public function suspended(): static
    {
        return $this->state(fn (array $attributes) => [
            'status' => Vendor::STATUS_SUSPENDED,
            'status_changed_at' => now(),
            'suspension_reason' => 'Policy violation',
        ]);
    }
}
