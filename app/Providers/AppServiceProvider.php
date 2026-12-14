<?php

namespace App\Providers;

use App\Domain\Auth\Services\SessionManager;
use App\Domain\Auth\Session\GuardAwareDatabaseSessionHandler;
use Illuminate\Auth\Events\Login;
use Illuminate\Contracts\Foundation\Application;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Session;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureSessions();
    }

    /**
     * Replace the stock "database" session driver with one that records the guard.
     */
    private function configureSessions(): void
    {
        Session::extend('database', fn (Application $app) => new GuardAwareDatabaseSessionHandler(
            $app->make('db')->connection(config('session.connection')),
            config('session.table'),
            config('session.lifetime'),
            $app,
        ));

        Event::listen(Login::class, [SessionManager::class, 'claimForLogin']);
    }
}
