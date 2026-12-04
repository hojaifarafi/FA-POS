<?php

namespace App\Services;

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PurchaseService
{
    public function __construct(private readonly InventoryService $inventory) {}

    /**
     * Record a supplier purchase and atomically increase stock for all purchased products.
     *
     * @param  array{
     *     supplier_id: int,
     *     purchase_date: string,
     *     note?: string|null,
     *     items: array<int, array{product_id: int, quantity: float|int|string, unit_cost: float|int|string}>
     * }  $payload
     */
    public function createPurchase(array $payload, User $user): Purchase
    {
        return DB::transaction(function () use ($payload, $user): Purchase {
            $productIds = collect($payload['items'])
                ->pluck('product_id')
                ->map(fn (mixed $id): int => (int) $id)
                ->unique()
                ->sort()
                ->values()
                ->all();

            /** @var Collection<int, Product> $products */
            $products = Product::query()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $itemsData = [];
            $totalCost = 0.0;

            foreach ($payload['items'] as $row) {
                $productId = (int) $row['product_id'];
                /** @var Product|null $product */
                $product = $products->get($productId);

                if (! $product) {
                    throw ValidationException::withMessages([
                        'items' => ['One or more selected products do not exist.'],
                    ]);
                }

                $quantity = round((float) $row['quantity'], 3);
                $unitCost = round((float) $row['unit_cost'], 2);
                $lineTotal = round($quantity * $unitCost, 2);
                $totalCost = round($totalCost + $lineTotal, 2);

                $itemsData[] = [
                    'product' => $product,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'quantity' => $quantity,
                    'unit_cost' => $unitCost,
                    'line_total' => $lineTotal,
                ];
            }

            $purchase = Purchase::query()->create([
                'purchase_number' => 'TMP-'.Str::uuid()->toString(),
                'supplier_id' => $payload['supplier_id'],
                'user_id' => $user->id,
                'purchase_date' => $payload['purchase_date'],
                'total_cost' => $totalCost,
                'note' => $payload['note'] ?? null,
            ]);

            $purchaseNumber = sprintf('PUR-%s-%05d', now()->format('Ymd'), $purchase->id);
            $purchase->update(['purchase_number' => $purchaseNumber]);

            foreach ($itemsData as $itemData) {
                /** @var Product $product */
                $product = $itemData['product'];

                $purchase->items()->create([
                    'product_id' => $itemData['product_id'],
                    'product_name' => $itemData['product_name'],
                    'quantity' => $itemData['quantity'],
                    'unit_cost' => $itemData['unit_cost'],
                    'line_total' => $itemData['line_total'],
                ]);

                $product->update([
                    'purchase_price' => $itemData['unit_cost'],
                ]);

                $this->inventory->applyLockedMovement(
                    product: $product,
                    quantityChange: $itemData['quantity'],
                    type: StockMovementType::Purchase,
                    user: $user,
                    referenceType: 'purchase',
                    referenceId: $purchase->id,
                    note: "Purchase {$purchaseNumber}",
                );
            }

            return $purchase->load(['supplier', 'user', 'items']);
        });
    }
}
