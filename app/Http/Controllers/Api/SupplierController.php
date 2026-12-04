<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Supplier\StoreSupplierRequest;
use App\Http\Requests\Supplier\UpdateSupplierRequest;
use App\Http\Resources\SupplierResource;
use App\Models\Supplier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class SupplierController extends Controller
{
    /**
     * List suppliers with optional search and purchase totals.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Supplier::query()
            ->withCount('purchases')
            ->withSum('purchases', 'total_cost')
            ->when($request->filled('search'), function ($q) use ($request): void {
                $term = $request->string('search')->toString();
                $q->where(function ($inner) use ($term): void {
                    $inner->where('name', 'like', "%{$term}%")
                        ->orWhere('company_name', 'like', "%{$term}%")
                        ->orWhere('phone', 'like', "%{$term}%");
                });
            })
            ->orderBy('name')
            ->orderBy('id');

        if ($request->boolean('all')) {
            return SupplierResource::collection($query->get());
        }

        return SupplierResource::collection($query->paginate($request->integer('per_page', 20)));
    }

    /**
     * Create a new supplier.
     */
    public function store(StoreSupplierRequest $request): JsonResponse
    {
        $supplier = Supplier::query()->create($request->validated());

        return (new SupplierResource($supplier->loadCount('purchases')))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Show a single supplier.
     */
    public function show(Supplier $supplier): SupplierResource
    {
        $supplier->loadCount('purchases')->loadSum('purchases', 'total_cost');

        return new SupplierResource($supplier);
    }

    /**
     * Update an existing supplier.
     */
    public function update(UpdateSupplierRequest $request, Supplier $supplier): SupplierResource
    {
        $supplier->update($request->validated());

        return new SupplierResource($supplier->fresh());
    }

    /**
     * Delete a supplier if they have no purchase records.
     */
    public function destroy(Supplier $supplier): JsonResponse
    {
        if ($supplier->purchases()->exists()) {
            return response()->json([
                'message' => 'Cannot delete a supplier with existing purchase records.',
            ], 422);
        }

        $supplier->delete();

        return response()->json([
            'message' => 'Supplier deleted successfully.',
        ]);
    }
}
