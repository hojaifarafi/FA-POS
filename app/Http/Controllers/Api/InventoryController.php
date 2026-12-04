<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Inventory\AdjustStockRequest;
use App\Http\Resources\StockMovementResource;
use App\Models\StockMovement;
use App\Services\InventoryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class InventoryController extends Controller
{
    public function __construct(private readonly InventoryService $inventory) {}

    /**
     * List stock movement history with filters.
     */
    public function movements(Request $request): AnonymousResourceCollection
    {
        $movements = StockMovement::query()
            ->with(['product', 'user'])
            ->when($request->filled('product_id'), fn ($q) => $q->where('product_id', $request->integer('product_id')))
            ->when($request->filled('type'), fn ($q) => $q->where('type', $request->string('type')->toString()))
            ->when($request->filled('date_from'), fn ($q) => $q->whereDate('created_at', '>=', $request->string('date_from')->toString()))
            ->when($request->filled('date_to'), fn ($q) => $q->whereDate('created_at', '<=', $request->string('date_to')->toString()))
            ->when($request->filled('search'), function ($q) use ($request): void {
                $term = $request->string('search')->toString();
                $q->whereHas('product', fn ($pq) => $pq->where('name', 'like', "%{$term}%")->orWhere('sku', 'like', "%{$term}%"));
            })
            ->latest('id')
            ->paginate($request->integer('per_page', 25));

        return StockMovementResource::collection($movements);
    }

    /**
     * Perform a manual stock adjustment.
     */
    public function adjust(AdjustStockRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $movement = $this->inventory->adjust(
            productId: (int) $validated['product_id'],
            adjustmentType: $validated['adjustment_type'],
            quantity: (float) $validated['quantity'],
            user: $request->user(),
            note: $validated['note'] ?? null,
        );

        return (new StockMovementResource($movement->load(['product', 'user'])))
            ->response()
            ->setStatusCode(201);
    }
}
