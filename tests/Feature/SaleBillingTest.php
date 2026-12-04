<?php

use App\Enums\PaymentMethod;
use App\Enums\SaleStatus;
use App\Enums\StockMovementType;
use App\Models\Customer;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('pos sale calculates prices and totals on backend and deducts stock atomically', function () {
    $cashier = User::factory()->cashier()->create();
    Sanctum::actingAs($cashier);

    $customer = Customer::factory()->create();
    $rice = Product::factory()->create([
        'name' => 'Miniket Rice',
        'purchase_price' => 300,
        'selling_price' => 360,
        'stock' => 20,
    ]);
    $oil = Product::factory()->create([
        'name' => 'Soybean Oil',
        'purchase_price' => 150,
        'selling_price' => 180,
        'stock' => 10,
    ]);

    $response = $this->postJson('/api/sales', [
        'customer_id' => $customer->id,
        'items' => [
            ['product_id' => $rice->id, 'quantity' => 2],
            ['product_id' => $oil->id, 'quantity' => 1],
        ],
        'discount_type' => 'percentage',
        'discount_value' => 10,
        'payment_method' => PaymentMethod::Cash->value,
        'paid_amount' => 1000,
        // Forged client totals should be ignored by backend
        'subtotal' => 1,
        'total' => 1,
    ]);

    // Subtotal: 2*360 + 180 = 900; 10% discount = 90; Total = 810; Change = 190
    $response->assertCreated()
        ->assertJsonPath('data.subtotal', 900)
        ->assertJsonPath('data.discount_amount', 90)
        ->assertJsonPath('data.total', 810)
        ->assertJsonPath('data.paid_amount', 1000)
        ->assertJsonPath('data.change_amount', 190)
        ->assertJsonPath('data.status', SaleStatus::Completed->value);

    expect((float) $rice->fresh()->stock)->toBe(18.0);
    expect((float) $oil->fresh()->stock)->toBe(9.0);

    $saleId = $response->json('data.id');
    $this->assertDatabaseHas('stock_movements', [
        'product_id' => $rice->id,
        'type' => StockMovementType::Sale->value,
        'quantity_change' => -2,
        'reference_type' => 'sale',
        'reference_id' => $saleId,
    ]);
});

test('walk-in sale supports bkash and nagad payments without customer', function () {
    $cashier = User::factory()->cashier()->create();
    Sanctum::actingAs($cashier);

    $product = Product::factory()->create([
        'selling_price' => 250,
        'stock' => 15,
    ]);

    $this->postJson('/api/sales', [
        'payment_method' => PaymentMethod::Bkash->value,
        'payment_reference' => 'BKS123456',
        'items' => [
            ['product_id' => $product->id, 'quantity' => 2],
        ],
    ])->assertCreated()
        ->assertJsonPath('data.customer', null)
        ->assertJsonPath('data.total', 500)
        ->assertJsonPath('data.paid_amount', 500)
        ->assertJsonPath('data.payment_method', 'bkash')
        ->assertJsonPath('data.payment_reference', 'BKS123456');

    $this->postJson('/api/sales', [
        'payment_method' => PaymentMethod::Nagad->value,
        'payment_reference' => 'NGD998877',
        'items' => [
            ['product_id' => $product->id, 'quantity' => 1],
        ],
    ])->assertCreated()
        ->assertJsonPath('data.payment_method', 'nagad');
});

test('sale fails and rolls back all stock changes when one item has insufficient stock', function () {
    $cashier = User::factory()->cashier()->create();
    Sanctum::actingAs($cashier);

    $itemA = Product::factory()->create(['stock' => 10, 'selling_price' => 100]);
    $itemB = Product::factory()->create(['stock' => 1, 'selling_price' => 100]);

    $this->postJson('/api/sales', [
        'payment_method' => 'cash',
        'paid_amount' => 500,
        'items' => [
            ['product_id' => $itemA->id, 'quantity' => 2],
            ['product_id' => $itemB->id, 'quantity' => 5],
        ],
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['items']);

    expect((float) $itemA->fresh()->stock)->toBe(10.0);
    expect((float) $itemB->fresh()->stock)->toBe(1.0);
    expect(Sale::query()->count())->toBe(0);
});

test('admin can return or cancel a completed sale and restore stock once', function () {
    $cashier = User::factory()->cashier()->create();
    $admin = User::factory()->admin()->create();
    $productA = Product::factory()->create(['stock' => 10, 'selling_price' => 100]);
    $productB = Product::factory()->create(['stock' => 10, 'selling_price' => 50]);

    Sanctum::actingAs($cashier);
    $saleA = $this->postJson('/api/sales', [
        'payment_method' => 'cash',
        'paid_amount' => 200,
        'items' => [['product_id' => $productA->id, 'quantity' => 2]],
    ])->json('data.id');

    $saleB = $this->postJson('/api/sales', [
        'payment_method' => 'cash',
        'paid_amount' => 150,
        'items' => [['product_id' => $productB->id, 'quantity' => 3]],
    ])->json('data.id');

    $this->postJson("/api/sales/{$saleA}/return")->assertForbidden();

    Sanctum::actingAs($admin);

    $this->postJson("/api/sales/{$saleA}/return", [
        'reason' => 'Customer changed mind',
    ])->assertOk()
        ->assertJsonPath('data.status', SaleStatus::Returned->value);

    expect((float) $productA->fresh()->stock)->toBe(10.0);

    // Second transition attempt is rejected
    $this->postJson("/api/sales/{$saleA}/cancel")->assertUnprocessable();

    $this->postJson("/api/sales/{$saleB}/cancel", [
        'reason' => 'Duplicate entry',
    ])->assertOk()
        ->assertJsonPath('data.status', SaleStatus::Cancelled->value);

    expect((float) $productB->fresh()->stock)->toBe(10.0);
});
