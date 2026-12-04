<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Expense\StoreExpenseRequest;
use App\Http\Requests\Expense\UpdateExpenseRequest;
use App\Http\Resources\ExpenseResource;
use App\Models\Expense;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class ExpenseController extends Controller
{
    /**
     * List shop expenses with category and date range filters.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $expenses = Expense::query()
            ->with('user')
            ->when($request->filled('category'), fn ($q) => $q->where('category', $request->string('category')->toString()))
            ->when($request->filled('date_from'), fn ($q) => $q->whereDate('expense_date', '>=', $request->string('date_from')->toString()))
            ->when($request->filled('date_to'), fn ($q) => $q->whereDate('expense_date', '<=', $request->string('date_to')->toString()))
            ->when($request->filled('search'), fn ($q) => $q->where('title', 'like', '%'.$request->string('search')->toString().'%'))
            ->latest('expense_date')
            ->latest('id')
            ->paginate($request->integer('per_page', 20));

        return ExpenseResource::collection($expenses);
    }

    /**
     * Record a new expense.
     */
    public function store(StoreExpenseRequest $request): JsonResponse
    {
        $expense = Expense::query()->create([
            ...$request->validated(),
            'user_id' => $request->user()->id,
        ]);

        return (new ExpenseResource($expense->load('user')))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Show a single expense.
     */
    public function show(Expense $expense): ExpenseResource
    {
        return new ExpenseResource($expense->load('user'));
    }

    /**
     * Update an expense.
     */
    public function update(UpdateExpenseRequest $request, Expense $expense): ExpenseResource
    {
        $expense->update($request->validated());

        return new ExpenseResource($expense->fresh('user'));
    }

    /**
     * Delete an expense.
     */
    public function destroy(Expense $expense): JsonResponse
    {
        $expense->delete();

        return response()->json([
            'message' => 'Expense deleted successfully.',
        ]);
    }
}
