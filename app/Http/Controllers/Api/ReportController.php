<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\ReportService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReportController extends Controller
{
    public function __construct(private readonly ReportService $reports) {}

    /**
     * Return dashboard overview metrics, low-stock alerts, and recent sales.
     */
    public function dashboard(): JsonResponse
    {
        return response()->json($this->reports->dashboard());
    }

    /**
     * Return daily or monthly sales reports.
     */
    public function sales(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['nullable', 'in:daily,monthly'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        $period = $validated['period'] ?? 'daily';
        $from = isset($validated['date_from'])
            ? Carbon::parse($validated['date_from'])
            : ($period === 'monthly' ? now()->startOfYear() : now()->subDays(29));
        $to = isset($validated['date_to'])
            ? Carbon::parse($validated['date_to'])
            : now();

        return response()->json($this->reports->salesReport($period, $from, $to));
    }

    /**
     * Return expense and profit reports.
     */
    public function profitAndExpenses(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'period' => ['nullable', 'in:daily,monthly'],
            'date_from' => ['nullable', 'date'],
            'date_to' => ['nullable', 'date', 'after_or_equal:date_from'],
        ]);

        $period = $validated['period'] ?? 'daily';
        $from = isset($validated['date_from'])
            ? Carbon::parse($validated['date_from'])
            : ($period === 'monthly' ? now()->startOfYear() : now()->subDays(29));
        $to = isset($validated['date_to'])
            ? Carbon::parse($validated['date_to'])
            : now();

        return response()->json($this->reports->profitAndExpenseReport($period, $from, $to));
    }
}
