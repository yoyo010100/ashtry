<?php

use App\Http\Controllers\Web\AdminAuthController;
use App\Http\Controllers\Web\CustomerAuthController;
use App\Http\Controllers\Web\VendorAuthController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::post('/login', [CustomerAuthController::class, 'login'])->name('login');
Route::post('/signup', [CustomerAuthController::class, 'signup'])->name('signup');
Route::post('/logout', [CustomerAuthController::class, 'logout'])->name('logout');
Route::post('/forgot-password', [CustomerAuthController::class, 'forgotPassword'])->name('password.email');
Route::post('/reset-password', [CustomerAuthController::class, 'resetPassword'])->name('password.update');

Route::prefix('vendor')->name('vendor.')->group(function (): void {
    Route::post('/login', [VendorAuthController::class, 'login'])->name('login');
    Route::post('/logout', [VendorAuthController::class, 'logout'])->name('logout');

    Route::middleware('vendor')->group(function (): void {
        Route::post('/password/change', [VendorAuthController::class, 'changePassword'])->name('password.change');
    });
});

Route::prefix('admin')->name('admin.')->group(function (): void {
    Route::post('/login', [AdminAuthController::class, 'login'])->name('login');
    Route::post('/logout', [AdminAuthController::class, 'logout'])->name('logout');

    Route::middleware('admin')->group(function (): void {
        Route::post('/password/change', [AdminAuthController::class, 'changePassword'])->name('password.change');
    });
});
