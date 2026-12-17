<?php
use App\Http\Controllers\PosController;
use App\Http\Controllers\CatalogController;
use App\Http\Controllers\ProcurementController;
use App\Http\Controllers\MovementController;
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
        Route::get('suppliers',[CatalogController::class,'suppliers']);
        Route::post('suppliers',[CatalogController::class,'createSupplier']);
        Route::patch('suppliers/{id}',[CatalogController::class,'changeSupplier'])->whereUuid('id');
        Route::delete('suppliers/{id}',[CatalogController::class,'archiveSupplier'])->whereUuid('id');
        Route::post('products',[CatalogController::class,'createProduct']);
        Route::patch('products/{id}',[CatalogController::class,'changeProduct'])->whereUuid('id');
        Route::delete('products/{id}',[CatalogController::class,'archiveProduct'])->whereUuid('id');
        Route::get('purchases',[ProcurementController::class,'index']);
        Route::post('purchases',[ProcurementController::class,'receive']);
        Route::post('purchases/{id}/payments',[ProcurementController::class,'pay']);
        Route::post('purchases/{id}/returns',[ProcurementController::class,'returns']);
        Route::post('suppliers/{id}/refunds',[ProcurementController::class,'refund']);
        Route::get('ledger',[MovementController::class,'index']);
        Route::post('expenses',[MovementController::class,'expense']);
        Route::get('pos',[PosController::class,'bootstrap']);
        Route::post('sales',[PosController::class,'checkout']);
        Route::post('returns',[PosController::class,'refund']);
        Route::patch('settings',[PosController::class,'updateSettings']);
    });
});
