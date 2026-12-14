<?php

use App\Http\Controllers\Web\CustomerAuthController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::post('/login', [CustomerAuthController::class, 'login'])->name('login');
Route::post('/signup', [CustomerAuthController::class, 'signup'])->name('signup');
Route::post('/logout', [CustomerAuthController::class, 'logout'])->name('logout');
Route::post('/forgot-password', [CustomerAuthController::class, 'forgotPassword'])->name('password.email');
Route::post('/reset-password', [CustomerAuthController::class, 'resetPassword'])->name('password.update');
