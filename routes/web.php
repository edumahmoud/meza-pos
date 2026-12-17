<?php
use App\Http\Controllers\PosController;
use App\Http\Controllers\SessionController;
use Illuminate\Support\Facades\Route;
Route::view('/', 'meeza');
Route::prefix('api')->middleware(\App\Http\Middleware\NoStore::class)->group(function () {
    Route::get('session',[SessionController::class,'show']);
    Route::post('session',[SessionController::class,'login'])->middleware('throttle:login');
    Route::middleware('auth')->group(function () {
        Route::delete('session',[SessionController::class,'logout']);
        Route::post('session/reset',[SessionController::class,'reset'])->middleware('throttle:8,1');
        Route::patch('profile',[SessionController::class,'changeProfile'])->middleware('throttle:10,1');
        Route::get('pos',[PosController::class,'bootstrap']);
        Route::post('sales',[PosController::class,'checkout']);
        Route::post('returns',[PosController::class,'refund']);
        Route::patch('settings',[PosController::class,'updateSettings']);
    });
});
