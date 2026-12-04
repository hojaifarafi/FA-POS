<?php

namespace App\Http\Controllers\Api;

use App\Enums\SaleStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Sale\SaleStatusReasonRequest;
use App\Http\Requests\Sale\StoreSaleRequest;
use App\Http\Resources\SaleResource;
use App\Models\Sale;
use App\Services\SaleService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SaleController extends Controller
{
    public function __construct(private readonly SaleService $sales) {}

    /**
     * List sales history with invoice, status, payment method, and date filters.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $sales = Sale::query()
            ->with(['customer', 'user'])
            ->withCount('items')
            ->when($request->filled('search'), function ($q) use ($request): void {
                $term = $request->string('search')->toString();
                $q->where(function ($inner) use ($term): void {
                    $inner->where('invoice_number', 'like', "%{$term}%")
                        ->orWhereHas('customer', fn ($cq) => $cq->where('name', 'like', "%{$term}%")->orWhere('phone', 'like', "%{$term}%"));
                });
            })
            ->when($request->filled('status'), fn ($q) => $q->where('status', $request->string('status')->toString()))
            ->when($request->filled('payment_method'), fn ($q) => $q->where('payment_method', $request->string('payment_method')->toString()))
            ->when($request->filled('date_from'), fn ($q) => $q->whereDate('created_at', '>=', $request->string('date_from')->toString()))
            ->when($request->filled('date_to'), fn ($q) => $q->whereDate('created_at', '<=', $request->string('date_to')->toString()))
            ->latest('id')
            ->paginate($request->integer('per_page', 20));

        return SaleResource::collection($sales);
    }

    /**
     * Process a new POS sale atomically.
     */
    public function store(StoreSaleRequest $request): JsonResponse
    {
        $sale = $this->sales->createSale($request->validated(), $request->user());

        return (new SaleResource($sale))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Show full invoice details for a sale.
     */
    public function show(Sale $sale): SaleResource
    {
        return new SaleResource($sale->load(['customer', 'user', 'items']));
    }

    /**
     * Process a sale return and restore stock.
     */
    public function returnSale(SaleStatusReasonRequest $request, Sale $sale): SaleResource
    {
        $updated = $this->sales->transitionStatus(
            sale: $sale,
            targetStatus: SaleStatus::Returned,
            user: $request->user(),
            reason: $request->validated('reason'),
        );

        return new SaleResource($updated);
    }

    /**
     * Cancel a completed sale and restore stock.
     */
    public function cancelSale(SaleStatusReasonRequest $request, Sale $sale): SaleResource
    {
        $updated = $this->sales->transitionStatus(
            sale: $sale,
            targetStatus: SaleStatus::Cancelled,
            user: $request->user(),
            reason: $request->validated('reason'),
        );

        return new SaleResource($updated);
    }
}
