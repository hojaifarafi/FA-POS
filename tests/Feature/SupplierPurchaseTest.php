<?php

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\Supplier;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('admin can manage suppliers and record purchases that increase stock and update purchase price', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $supplierId = $this->postJson('/api/suppliers', [
        'name' => 'Karim Traders',
        'company_name' => 'Karim Wholesale Co.',
        'phone' => '01811223344',
        'email' => 'karim@traders.test',
    ])->assertCreated()
        ->json('data.id');

    $product = Product::factory()->create([
        'purchase_price' => 100,
        'selling_price' => 140,
        'stock' => 5,
    ]);

    $purchaseResponse = $this->postJson('/api/purchases', [
        'supplier_id' => $supplierId,
        'purchase_date' => now()->toDateString(),
        'note' => 'Restock shipment',
        'items' => [
            [
                'product_id' => $product->id,
                'quantity' => 15,
                'unit_cost' => 105,
            ],
        ],
    ])->assertCreated()
        ->assertJsonPath('data.total_cost', 1575)
        ->assertJsonPath('data.supplier.id', $supplierId);

    $purchaseId = $purchaseResponse->json('data.id');

    expect((float) $product->fresh()->stock)->toBe(20.0);
    expect((float) $product->fresh()->purchase_price)->toBe(105.0);

    $this->assertDatabaseHas('stock_movements', [
        'product_id' => $product->id,
        'type' => StockMovementType::Purchase->value,
        'quantity_change' => 15,
        'stock_after' => 20,
        'reference_type' => 'purchase',
        'reference_id' => $purchaseId,
    ]);

    // Supplier with purchases cannot be deleted
    $this->deleteJson("/api/suppliers/{$supplierId}")->assertUnprocessable();

    $unusedSupplier = Supplier::factory()->create();
    $this->deleteJson("/api/suppliers/{$unusedSupplier->id}")->assertOk();
});
