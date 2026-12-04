<?php

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('admin can manually increase, decrease, and set product stock with movement history', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $product = Product::factory()->create(['stock' => 20]);

    $this->postJson('/api/inventory/adjust', [
        'product_id' => $product->id,
        'adjustment_type' => 'increase',
        'quantity' => 5,
        'note' => 'Found extra stock in storeroom',
    ])->assertCreated()
        ->assertJsonPath('data.stock_before', 20)
        ->assertJsonPath('data.stock_after', 25)
        ->assertJsonPath('data.type', StockMovementType::Adjustment->value);

    $this->postJson('/api/inventory/adjust', [
        'product_id' => $product->id,
        'adjustment_type' => 'decrease',
        'quantity' => 3,
        'note' => 'Damaged packaging',
    ])->assertCreated()
        ->assertJsonPath('data.stock_before', 25)
        ->assertJsonPath('data.stock_after', 22);

    $this->postJson('/api/inventory/adjust', [
        'product_id' => $product->id,
        'adjustment_type' => 'set',
        'quantity' => 15,
        'note' => 'Cycle count reconciliation',
    ])->assertCreated()
        ->assertJsonPath('data.quantity_change', -7)
        ->assertJsonPath('data.stock_after', 15);

    expect((float) $product->fresh()->stock)->toBe(15.0);

    $this->getJson("/api/inventory/movements?product_id={$product->id}")
        ->assertOk()
        ->assertJsonCount(3, 'data');
});

test('manual stock decrease cannot make stock negative', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $product = Product::factory()->create(['stock' => 4]);

    $this->postJson('/api/inventory/adjust', [
        'product_id' => $product->id,
        'adjustment_type' => 'decrease',
        'quantity' => 10,
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['stock']);

    expect((float) $product->fresh()->stock)->toBe(4.0);
});
