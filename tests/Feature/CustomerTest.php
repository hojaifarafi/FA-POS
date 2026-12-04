<?php

use App\Models\Customer;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('cashier can create, update, and view customer with purchase history', function () {
    $cashier = User::factory()->cashier()->create();
    Sanctum::actingAs($cashier);

    $createResponse = $this->postJson('/api/customers', [
        'name' => 'Sadia Rahman',
        'phone' => '01799887766',
        'address' => 'Banani, Dhaka',
    ])->assertCreated()
        ->assertJsonPath('data.name', 'Sadia Rahman');

    $customerId = $createResponse->json('data.id');

    $this->putJson("/api/customers/{$customerId}", [
        'address' => 'Gulshan 2, Dhaka',
    ])->assertOk()
        ->assertJsonPath('data.address', 'Gulshan 2, Dhaka');

    $product = Product::factory()->create([
        'selling_price' => 120,
        'stock' => 10,
    ]);

    $this->postJson('/api/sales', [
        'customer_id' => $customerId,
        'payment_method' => 'cash',
        'paid_amount' => 300,
        'items' => [
            ['product_id' => $product->id, 'quantity' => 2],
        ],
    ])->assertCreated();

    $this->getJson("/api/customers/{$customerId}")
        ->assertOk()
        ->assertJsonPath('data.sales_count', 1)
        ->assertJsonPath('data.sales_sum_total', 240)
        ->assertJsonCount(1, 'data.sales');
});

test('only admin can delete a customer without sales', function () {
    $cashier = User::factory()->cashier()->create();
    $admin = User::factory()->admin()->create();
    $customer = Customer::factory()->create();

    Sanctum::actingAs($cashier);
    $this->deleteJson("/api/customers/{$customer->id}")->assertForbidden();

    Sanctum::actingAs($admin);
    $this->deleteJson("/api/customers/{$customer->id}")->assertOk();
    $this->assertDatabaseMissing('customers', ['id' => $customer->id]);
});
