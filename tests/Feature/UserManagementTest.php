<?php

use App\Enums\UserRole;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('admin can create, update, and delete staff accounts', function () {
    $admin = User::factory()->admin()->create();
    Sanctum::actingAs($admin);

    $created = $this->postJson('/api/users', [
        'name' => 'New Cashier',
        'email' => 'newcashier@example.com',
        'password' => 'secret123',
        'role' => UserRole::Cashier->value,
        'phone' => '01700112233',
    ])->assertCreated()
        ->assertJsonPath('data.role', 'cashier');

    $userId = $created->json('data.id');

    $this->putJson("/api/users/{$userId}", [
        'is_active' => false,
    ])->assertOk()
        ->assertJsonPath('data.is_active', false);

    $this->deleteJson("/api/users/{$admin->id}")->assertUnprocessable();
    $this->deleteJson("/api/users/{$userId}")->assertOk();
});
