<?php

use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('users can authenticate with valid credentials and receive a token', function () {
    $user = User::factory()->admin()->create([
        'email' => 'admin@example.com',
        'password' => 'secret123',
    ]);

    $response = $this->postJson('/api/auth/login', [
        'email' => 'admin@example.com',
        'password' => 'secret123',
    ]);

    $response->assertOk()
        ->assertJsonStructure([
            'token',
            'user' => ['id', 'name', 'email', 'role', 'is_active'],
        ])
        ->assertJsonPath('user.email', 'admin@example.com')
        ->assertJsonPath('user.role', 'admin');
});

test('login fails with invalid credentials or inactive user', function () {
    User::factory()->inactive()->create([
        'email' => 'inactive@example.com',
        'password' => 'secret123',
    ]);

    $this->postJson('/api/auth/login', [
        'email' => 'inactive@example.com',
        'password' => 'wrong-pass',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['email']);

    $this->postJson('/api/auth/login', [
        'email' => 'inactive@example.com',
        'password' => 'secret123',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['email']);
});

test('authenticated user can fetch profile and logout', function () {
    $user = User::factory()->cashier()->create();
    $token = $user->createToken('pos-spa')->plainTextToken;

    $this->withToken($token)
        ->getJson('/api/auth/me')
        ->assertOk()
        ->assertJsonPath('data.id', $user->id)
        ->assertJsonPath('data.role', 'cashier');

    $this->withToken($token)
        ->postJson('/api/auth/logout')
        ->assertOk();

    expect($user->tokens()->count())->toBe(0);
});

test('unauthenticated requests to protected endpoints return 401', function () {
    $this->getJson('/api/auth/me')->assertUnauthorized();
    $this->getJson('/api/products')->assertUnauthorized();
    $this->getJson('/api/dashboard')->assertUnauthorized();
});

test('cashier cannot access admin-only endpoints', function () {
    $cashier = User::factory()->cashier()->create();
    Sanctum::actingAs($cashier);

    $this->getJson('/api/dashboard')->assertForbidden();
    $this->postJson('/api/categories', ['name' => 'Dairy'])->assertForbidden();
    $this->postJson('/api/expenses', [
        'title' => 'Rent',
        'category' => 'rent',
        'amount' => 1000,
        'expense_date' => now()->toDateString(),
    ])->assertForbidden();
});
