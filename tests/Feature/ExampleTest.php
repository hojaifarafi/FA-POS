<?php

use Database\Seeders\DatabaseSeeder;

test('the application returns api metadata', function () {
    $response = $this->get('/');

    $response->assertStatus(200)
        ->assertJson([
            'status' => 'ok',
        ]);
});

test('database seeder populates demo users and supermarket data', function () {
    $this->seed(DatabaseSeeder::class);

    $this->postJson('/api/auth/login', [
        'email' => 'admin@fapos.test',
        'password' => 'password',
    ])->assertOk()
        ->assertJsonPath('user.role', 'admin');

    $this->postJson('/api/auth/login', [
        'email' => 'cashier@fapos.test',
        'password' => 'password',
    ])->assertOk()
        ->assertJsonPath('user.role', 'cashier');
});
