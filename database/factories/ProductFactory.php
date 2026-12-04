<?php

namespace Database\Factories;

use App\Models\Category;
use App\Models\Product;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Product>
 */
class ProductFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $purchasePrice = fake()->randomFloat(2, 20, 400);
        $sellingPrice = round($purchasePrice * fake()->randomFloat(2, 1.15, 1.45), 2);

        return [
            'category_id' => Category::factory(),
            'name' => fake()->unique()->words(3, true),
            'sku' => strtoupper(fake()->unique()->bothify('SKU-####??')),
            'purchase_price' => $purchasePrice,
            'selling_price' => $sellingPrice,
            'stock' => fake()->numberBetween(15, 120),
            'low_stock_threshold' => 10,
            'unit' => fake()->randomElement(['pcs', 'kg', 'liter', 'pack', 'box']),
            'image_path' => null,
            'is_active' => true,
        ];
    }

    /**
     * Configure the product with low stock.
     */
    public function lowStock(float $stock = 4, float $threshold = 10): static
    {
        return $this->state(fn (array $attributes): array => [
            'stock' => $stock,
            'low_stock_threshold' => $threshold,
        ]);
    }
}
