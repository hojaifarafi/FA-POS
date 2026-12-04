<?php

namespace App\Http\Controllers\Api;

use App\Enums\SaleStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\StoreCustomerRequest;
use App\Http\Requests\Customer\UpdateCustomerRequest;
use App\Http\Resources\CustomerResource;
use App\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class CustomerController extends Controller
{
    /**
     * List customers with optional search and purchase summaries.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Customer::query()
            ->withCount(['sales' => fn ($q) => $q->where('status', SaleStatus::Completed)])
            ->withSum(['sales' => fn ($q) => $q->where('status', SaleStatus::Completed)], 'total')
            ->when($request->filled('search'), function ($q) use ($request): void {
                $term = $request->string('search')->toString();
                $q->where(function ($inner) use ($term): void {
                    $inner->where('name', 'like', "%{$term}%")
                        ->orWhere('phone', 'like', "%{$term}%");
                });
            })
            ->orderBy('name')
            ->orderBy('id');

        if ($request->boolean('all')) {
            return CustomerResource::collection($query->get());
        }

        return CustomerResource::collection($query->paginate($request->integer('per_page', 20)));
    }

    /**
     * Create a new customer.
     */
    public function store(StoreCustomerRequest $request): JsonResponse
    {
        $customer = Customer::query()->create($request->validated());

        return (new CustomerResource($customer->loadCount('sales')))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display a customer along with their purchase history.
     */
    public function show(Customer $customer): CustomerResource
    {
        $customer->loadCount(['sales' => fn ($q) => $q->where('status', SaleStatus::Completed)])
            ->loadSum(['sales' => fn ($q) => $q->where('status', SaleStatus::Completed)], 'total')
            ->load([
                'sales' => fn ($q) => $q->withCount('items')
                    ->with('user')
                    ->latest()
                    ->limit(50),
            ]);

        return new CustomerResource($customer);
    }

    /**
     * Update an existing customer.
     */
    public function update(UpdateCustomerRequest $request, Customer $customer): CustomerResource
    {
        $customer->update($request->validated());

        return new CustomerResource($customer->fresh());
    }

    /**
     * Delete a customer if they have no historical sales.
     */
    public function destroy(Customer $customer): JsonResponse
    {
        if ($customer->sales()->exists()) {
            return response()->json([
                'message' => 'Cannot delete a customer with existing sales history.',
            ], 422);
        }

        $customer->delete();

        return response()->json([
            'message' => 'Customer deleted successfully.',
        ]);
    }
}
