<?php

use Illuminate\Support\Facades\Route;

Route::get('/test', function () {
    return response()->json([
        'name' => config('app.name', 'FA POS API'),
        'status' => 'ok',
    ]);
});

//last route for react router
Route::get('/{any?}', function () {
    return view("app");
})->where('any', '.*');
