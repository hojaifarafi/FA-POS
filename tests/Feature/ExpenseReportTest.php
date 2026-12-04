<?php

use App\Enums\ExpenseCategory;
use App\Enums\PaymentMethod;
use App\Models\Product;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('admin can manage expenses and view accurate dashboard and financial reports', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $product = Product::factory()->create([
        'purchase_price' => 100,
        'selling_price' => 150,
        'stock' => 20,
        'low_stock_threshold' => 10,
    ]);
    Product::factory()->lowStock(3, 10)->create();

    // Sale of 4 units: revenue = 4*150 - 50 discount = 550; COGS = 4*100 = 400; gross profit = 150
    $this->postJson('/api/sales', [
        'payment_method' => PaymentMethod::Cash->value,
        'paid_amount' => 600,
        'discount_type' => 'fixed',
        'discount_value' => 50,
        'items' => [
            ['product_id' => $product->id, 'quantity' => 4],
        ],
    ])->assertCreated();

    $expenseId = $this->postJson('/api/expenses', [
        'title' => 'Electricity Bill',
        'category' => ExpenseCategory::Electricity->value,
        'amount' => 40,
        'expense_date' => now()->toDateString(),
        'note' => 'Counter AC',
    ])->assertCreated()
        ->json('data.id');

    $this->getJson('/api/dashboard')
        ->assertOk()
        ->assertJsonPath('summary.today_sales_count', 1)
        ->assertJsonPath('summary.today_revenue', 550)
        ->assertJsonPath('summary.today_estimated_profit', 150)
        ->assertJsonPath('summary.today_expenses', 40)
        ->assertJsonPath('summary.today_net_profit', 110)
        ->assertJsonPath('summary.total_products', 2)
        ->assertJsonPath('summary.low_stock_count', 1);

    $today = now()->toDateString();

    $this->getJson("/api/reports/sales?period=daily&date_from={$today}&date_to={$today}")
        ->assertOk()
        ->assertJsonPath('totals.revenue', 550)
        ->assertJsonPath('totals.cogs', 400)
        ->assertJsonPath('totals.estimated_profit', 150)
        ->assertJsonCount(1, 'series');

    $this->getJson("/api/reports/profit-expenses?period=monthly&date_from={$today}&date_to={$today}")
        ->assertOk()
        ->assertJsonPath('totals.revenue', 550)
        ->assertJsonPath('totals.gross_profit', 150)
        ->assertJsonPath('totals.expenses', 40)
        ->assertJsonPath('totals.net_profit', 110);

    $this->putJson("/api/expenses/{$expenseId}", [
        'amount' => 60,
    ])->assertOk()
        ->assertJsonPath('data.amount', 60);

    $this->deleteJson("/api/expenses/{$expenseId}")->assertOk();
});
