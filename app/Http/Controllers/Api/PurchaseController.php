<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Purchase\StorePurchaseRequest;
use App\Http\Resources\PurchaseResource;
use App\Models\Purchase;
use App\Services\PurchaseService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class PurchaseController extends Controller
{
    public function __construct(private readonly PurchaseService $purchases) {}

    /**
     * List supplier purchases with filters.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $purchases = Purchase::query()
            ->with(['supplier', 'user'])
            ->withCount('items')
            ->when($request->filled('supplier_id'), fn ($q) => $q->where('supplier_id', $request->integer('supplier_id')))
            ->when($request->filled('date_from'), fn ($q) => $q->whereDate('purchase_date', '>=', $request->string('date_from')->toString()))
            ->when($request->filled('date_to'), fn ($q) => $q->whereDate('purchase_date', '<=', $request->string('date_to')->toString()))
            ->when($request->filled('search'), function ($q) use ($request): void {
                $term = $request->string('search')->toString();
                $q->where(function ($inner) use ($term): void {
                    $inner->where('purchase_number', 'like', "%{$term}%")
                        ->orWhereHas('supplier', fn ($sq) => $sq->where('name', 'like', "%{$term}%")->orWhere('company_name', 'like', "%{$term}%"));
                });
            })
            ->latest('purchase_date')
            ->latest('id')
            ->paginate($request->integer('per_page', 20));

        return PurchaseResource::collection($purchases);
    }

    /**
     * Record a new product purchase and update stock atomically.
     */
    public function store(StorePurchaseRequest $request): JsonResponse
    {
        $purchase = $this->purchases->createPurchase($request->validated(), $request->user());

        return (new PurchaseResource($purchase))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Show a single purchase with line items.
     */
    public function show(Purchase $purchase): PurchaseResource
    {
        return new PurchaseResource($purchase->load(['supplier', 'user', 'items']));
    }
}
