<?php

use App\Enums\StockMovementType;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

test('admin can create, update, and delete a category without products', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $createResponse = $this->postJson('/api/categories', [
        'name' => 'Dairy & Eggs',
        'description' => 'Fresh milk and eggs',
    ])->assertCreated()
        ->assertJsonPath('data.name', 'Dairy & Eggs')
        ->assertJsonPath('data.slug', 'dairy-eggs');

    $categoryId = $createResponse->json('data.id');

    $this->putJson("/api/categories/{$categoryId}", [
        'name' => 'Fresh Dairy',
        'description' => 'Updated description',
    ])->assertOk()
        ->assertJsonPath('data.name', 'Fresh Dairy')
        ->assertJsonPath('data.slug', 'fresh-dairy');

    $this->deleteJson("/api/categories/{$categoryId}")->assertOk();
    $this->assertDatabaseMissing('categories', ['id' => $categoryId]);
});

test('category with existing products cannot be deleted', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $category = Category::factory()->create();
    Product::factory()->for($category)->create();

    $this->deleteJson("/api/categories/{$category->id}")
        ->assertUnprocessable();

    $this->assertModelExists($category);
});

test('admin can create and update a product with image upload and initial stock tracking', function () {
    Storage::fake('public');
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);
    $category = Category::factory()->create();

    $response = $this->post('/api/products', [
        'category_id' => $category->id,
        'name' => 'Organic Whole Milk',
        'sku' => 'MLK-001',
        'purchase_price' => 70,
        'selling_price' => 95,
        'stock' => 25,
        'low_stock_threshold' => 5,
        'unit' => 'liter',
        'image' => UploadedFile::fake()->image('milk.png', 300, 300),
    ], ['Accept' => 'application/json']);

    $response->assertCreated()
        ->assertJsonPath('data.name', 'Organic Whole Milk')
        ->assertJsonPath('data.sku', 'MLK-001');

    $product = Product::query()->firstOrFail();
    expect($product->image_path)->not->toBeNull();
    Storage::disk('public')->assertExists($product->image_path);

    $this->assertDatabaseHas('stock_movements', [
        'product_id' => $product->id,
        'type' => StockMovementType::Adjustment->value,
        'quantity_change' => 25,
        'stock_after' => 25,
    ]);

    $oldPath = $product->image_path;

    $this->post("/api/products/{$product->id}", [
        '_method' => 'PUT',
        'name' => 'Organic Milk 1L',
        'selling_price' => 100,
        'image' => UploadedFile::fake()->image('milk-new.jpg', 300, 300),
    ], ['Accept' => 'application/json'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Organic Milk 1L')
        ->assertJsonPath('data.selling_price', 100);

    Storage::disk('public')->assertMissing($oldPath);
    Storage::disk('public')->assertExists($product->fresh()->image_path);
});

test('products can be filtered by search, category, and low stock', function () {
    $cashier = User::factory()->cashier()->create();
    Sanctum::actingAs($cashier);

    $beverages = Category::factory()->create(['name' => 'Beverages']);
    $snacks = Category::factory()->create(['name' => 'Snacks']);

    Product::factory()->for($beverages)->create([
        'name' => 'Green Tea Box',
        'sku' => 'TEA-101',
        'stock' => 3,
        'low_stock_threshold' => 10,
    ]);
    Product::factory()->for($snacks)->create([
        'name' => 'Potato Chips',
        'sku' => 'CHP-202',
        'stock' => 40,
        'low_stock_threshold' => 10,
    ]);

    $this->getJson('/api/products?search=TEA-101')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.sku', 'TEA-101');

    $this->getJson("/api/products?category_id={$snacks->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.sku', 'CHP-202');

    $this->getJson('/api/products?low_stock=1')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.sku', 'TEA-101');
});
