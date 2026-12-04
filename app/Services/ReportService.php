<?php

namespace App\Services;

use App\Enums\PaymentMethod;
use App\Models\Expense;
use App\Models\Product;
use App\Models\Sale;
use Carbon\Carbon;
use Carbon\CarbonPeriod;

class ReportService
{
    /**
     * Gather dashboard KPIs, low-stock alerts, recent sales, and a 7-day trend.
     *
     * @return array<string, mixed>
     */
    public function dashboard(): array
    {
        $todayStart = now()->startOfDay();
        $todayEnd = now()->endOfDay();

        $todaySales = Sale::query()
            ->completed()
            ->whereBetween('created_at', [$todayStart, $todayEnd])
            ->with('items')
            ->get();

        $todayRevenue = round((float) $todaySales->sum('total'), 2);
        $todayCogs = $this->calculateCogs($todaySales);
        $todayEstimatedProfit = round($todayRevenue - $todayCogs, 2);

        $todayExpenses = round((float) Expense::query()
            ->whereDate('expense_date', now()->toDateString())
            ->sum('amount'), 2);

        $sevenDaysAgo = now()->subDays(6)->startOfDay();
        $recentWeekSales = Sale::query()
            ->completed()
            ->whereBetween('created_at', [$sevenDaysAgo, $todayEnd])
            ->with('items')
            ->get();

        $dailyTrend = [];
        foreach (CarbonPeriod::create($sevenDaysAgo, now()->startOfDay()) as $day) {
            $dateKey = $day->format('Y-m-d');
            $daySales = $recentWeekSales->filter(
                fn (Sale $sale): bool => $sale->created_at->format('Y-m-d') === $dateKey
            );
            $dayRevenue = round((float) $daySales->sum('total'), 2);
            $dayProfit = round($dayRevenue - $this->calculateCogs($daySales), 2);

            $dailyTrend[] = [
                'date' => $dateKey,
                'label' => $day->format('M d'),
                'sales_count' => $daySales->count(),
                'revenue' => $dayRevenue,
                'profit' => $dayProfit,
            ];
        }

        $lowStockProducts = Product::query()
            ->with('category')
            ->active()
            ->lowStock()
            ->orderBy('stock')
            ->limit(10)
            ->get()
            ->map(fn (Product $product): array => [
                'id' => $product->id,
                'name' => $product->name,
                'sku' => $product->sku,
                'category_name' => $product->category?->name,
                'stock' => (float) $product->stock,
                'low_stock_threshold' => (float) $product->low_stock_threshold,
                'unit' => $product->unit,
            ]);

        $recentSales = Sale::query()
            ->with(['customer', 'user'])
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Sale $sale): array => [
                'id' => $sale->id,
                'invoice_number' => $sale->invoice_number,
                'customer_name' => $sale->customer?->name ?? 'Walk-in Customer',
                'cashier_name' => $sale->user?->name,
                'total' => (float) $sale->total,
                'payment_method' => $sale->payment_method->value,
                'status' => $sale->status->value,
                'created_at' => $sale->created_at->toISOString(),
            ]);

        return [
            'summary' => [
                'today_sales_count' => $todaySales->count(),
                'today_revenue' => $todayRevenue,
                'today_estimated_profit' => $todayEstimatedProfit,
                'today_expenses' => $todayExpenses,
                'today_net_profit' => round($todayEstimatedProfit - $todayExpenses, 2),
                'total_products' => Product::query()->active()->count(),
                'low_stock_count' => Product::query()->active()->lowStock()->count(),
            ],
            'daily_trend' => $dailyTrend,
            'low_stock_products' => $lowStockProducts,
            'recent_sales' => $recentSales,
        ];
    }

    /**
     * Generate daily or monthly sales, payment method, and top-product reports.
     *
     * @return array<string, mixed>
     */
    public function salesReport(string $period, Carbon $from, Carbon $to): array
    {
        $sales = Sale::query()
            ->completed()
            ->whereBetween('created_at', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
            ->with('items')
            ->orderBy('created_at')
            ->get();

        $dateFormat = $period === 'monthly' ? 'Y-m' : 'Y-m-d';
        $labelFormat = $period === 'monthly' ? 'M Y' : 'M d, Y';

        $grouped = $sales->groupBy(fn (Sale $sale): string => $sale->created_at->format($dateFormat));

        $series = $grouped->map(function ($group, string $key) use ($labelFormat): array {
            $firstDate = $group->first()->created_at;
            $revenue = round((float) $group->sum('total'), 2);
            $cogs = $this->calculateCogs($group);

            return [
                'period' => $key,
                'label' => $firstDate->format($labelFormat),
                'sales_count' => $group->count(),
                'subtotal' => round((float) $group->sum('subtotal'), 2),
                'discount_amount' => round((float) $group->sum('discount_amount'), 2),
                'revenue' => $revenue,
                'cogs' => $cogs,
                'estimated_profit' => round($revenue - $cogs, 2),
            ];
        })->values();

        $paymentBreakdown = collect(PaymentMethod::cases())->map(function (PaymentMethod $method) use ($sales): array {
            $matching = $sales->where('payment_method', $method);

            return [
                'payment_method' => $method->value,
                'sales_count' => $matching->count(),
                'total' => round((float) $matching->sum('total'), 2),
            ];
        })->values();

        $topProducts = $sales->flatMap->items
            ->groupBy('product_id')
            ->map(function ($items): array {
                $first = $items->first();
                $revenue = round((float) $items->sum('line_total'), 2);
                $cost = round((float) $items->sum(
                    fn ($item): float => (float) $item->purchase_price * (float) $item->quantity
                ), 2);

                return [
                    'product_id' => $first->product_id,
                    'product_name' => $first->product_name,
                    'product_sku' => $first->product_sku,
                    'unit' => $first->unit,
                    'quantity_sold' => round((float) $items->sum('quantity'), 3),
                    'revenue' => $revenue,
                    'estimated_profit' => round($revenue - $cost, 2),
                ];
            })
            ->sortByDesc('revenue')
            ->take(10)
            ->values();

        $totalRevenue = round((float) $sales->sum('total'), 2);
        $totalCogs = $this->calculateCogs($sales);

        return [
            'period' => $period,
            'date_from' => $from->toDateString(),
            'date_to' => $to->toDateString(),
            'totals' => [
                'sales_count' => $sales->count(),
                'subtotal' => round((float) $sales->sum('subtotal'), 2),
                'discount_amount' => round((float) $sales->sum('discount_amount'), 2),
                'revenue' => $totalRevenue,
                'cogs' => $totalCogs,
                'estimated_profit' => round($totalRevenue - $totalCogs, 2),
            ],
            'series' => $series,
            'payment_breakdown' => $paymentBreakdown,
            'top_products' => $topProducts,
        ];
    }

    /**
     * Generate an expense and net profit report for the given date range.
     *
     * @return array<string, mixed>
     */
    public function profitAndExpenseReport(string $period, Carbon $from, Carbon $to): array
    {
        $sales = Sale::query()
            ->completed()
            ->whereBetween('created_at', [$from->copy()->startOfDay(), $to->copy()->endOfDay()])
            ->with('items')
            ->get();

        $expenses = Expense::query()
            ->whereDate('expense_date', '>=', $from->toDateString())
            ->whereDate('expense_date', '<=', $to->toDateString())
            ->orderBy('expense_date')
            ->get();

        $dateFormat = $period === 'monthly' ? 'Y-m' : 'Y-m-d';
        $salesByPeriod = $sales->groupBy(fn (Sale $sale): string => $sale->created_at->format($dateFormat));
        $expensesByPeriod = $expenses->groupBy(fn (Expense $expense): string => $expense->expense_date->format($dateFormat));

        $allPeriodKeys = $salesByPeriod->keys()
            ->merge($expensesByPeriod->keys())
            ->unique()
            ->sort()
            ->values();

        $series = $allPeriodKeys->map(function (string $key) use ($salesByPeriod, $expensesByPeriod): array {
            $periodSales = $salesByPeriod->get($key, collect());
            $periodExpenses = $expensesByPeriod->get($key, collect());

            $revenue = round((float) $periodSales->sum('total'), 2);
            $cogs = $this->calculateCogs($periodSales);
            $grossProfit = round($revenue - $cogs, 2);
            $expenseTotal = round((float) $periodExpenses->sum('amount'), 2);

            return [
                'period' => $key,
                'revenue' => $revenue,
                'cogs' => $cogs,
                'gross_profit' => $grossProfit,
                'expenses' => $expenseTotal,
                'net_profit' => round($grossProfit - $expenseTotal, 2),
            ];
        })->values();

        $expensesByCategory = $expenses
            ->groupBy(fn (Expense $expense): string => $expense->category->value)
            ->map(fn ($group, string $category): array => [
                'category' => $category,
                'count' => $group->count(),
                'total' => round((float) $group->sum('amount'), 2),
            ])
            ->sortByDesc('total')
            ->values();

        $totalRevenue = round((float) $sales->sum('total'), 2);
        $totalCogs = $this->calculateCogs($sales);
        $grossProfit = round($totalRevenue - $totalCogs, 2);
        $totalExpenses = round((float) $expenses->sum('amount'), 2);

        return [
            'period' => $period,
            'date_from' => $from->toDateString(),
            'date_to' => $to->toDateString(),
            'totals' => [
                'revenue' => $totalRevenue,
                'cogs' => $totalCogs,
                'gross_profit' => $grossProfit,
                'expenses' => $totalExpenses,
                'net_profit' => round($grossProfit - $totalExpenses, 2),
            ],
            'series' => $series,
            'expenses_by_category' => $expensesByCategory,
        ];
    }

    /**
     * Sum cost of goods sold across a collection of sales.
     *
     * @param  iterable<int, Sale>  $sales
     */
    private function calculateCogs(iterable $sales): float
    {
        $total = 0.0;

        foreach ($sales as $sale) {
            foreach ($sale->items as $item) {
                $total += (float) $item->purchase_price * (float) $item->quantity;
            }
        }

        return round($total, 2);
    }
}
