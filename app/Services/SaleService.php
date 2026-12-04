<?php

namespace App\Services;

use App\Enums\DiscountType;
use App\Enums\PaymentMethod;
use App\Enums\SaleStatus;
use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\Sale;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SaleService
{
    public function __construct(private readonly InventoryService $inventory) {}

    /**
     * Create a completed POS sale, calculate totals on the backend, and deduct inventory atomically.
     *
     * @param  array{
     *     customer_id?: int|null,
     *     items: array<int, array{product_id: int, quantity: float|int|string}>,
     *     discount_type?: string|null,
     *     discount_value?: float|int|string|null,
     *     payment_method: string,
     *     paid_amount?: float|int|string|null,
     *     payment_reference?: string|null,
     *     note?: string|null
     * }  $payload
     */
    public function createSale(array $payload, User $user): Sale
    {
        return DB::transaction(function () use ($payload, $user): Sale {
            $aggregatedItems = $this->aggregateItems($payload['items']);
            $productIds = $aggregatedItems->keys()->sort()->values()->all();

            /** @var Collection<int, Product> $products */
            $products = Product::query()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $lineItemsData = [];
            $subtotal = 0.0;

            foreach ($aggregatedItems as $productId => $quantity) {
                /** @var Product|null $product */
                $product = $products->get($productId);

                if (! $product || ! $product->is_active) {
                    throw ValidationException::withMessages([
                        'items' => ['One or more selected products are unavailable.'],
                    ]);
                }

                if ((float) $product->stock < $quantity) {
                    throw ValidationException::withMessages([
                        'items' => ["Insufficient stock for {$product->name}. Available: {$product->stock} {$product->unit}."],
                    ]);
                }

                $unitPrice = round((float) $product->selling_price, 2);
                $purchasePrice = round((float) $product->purchase_price, 2);
                $lineTotal = round($unitPrice * $quantity, 2);
                $subtotal = round($subtotal + $lineTotal, 2);

                $lineItemsData[] = [
                    'product' => $product,
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_sku' => $product->sku,
                    'unit' => $product->unit,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'purchase_price' => $purchasePrice,
                    'line_total' => $lineTotal,
                ];
            }

            $discountType = DiscountType::from($payload['discount_type'] ?? DiscountType::Fixed->value);
            $discountValue = round(max(0.0, (float) ($payload['discount_value'] ?? 0)), 2);

            $discountAmount = match ($discountType) {
                DiscountType::Percentage => round($subtotal * (min(100.0, $discountValue) / 100), 2),
                DiscountType::Fixed => round(min($subtotal, $discountValue), 2),
            };

            $total = round(max(0.0, $subtotal - $discountAmount), 2);

            $paymentMethod = PaymentMethod::from($payload['payment_method']);
            $paidAmount = isset($payload['paid_amount']) && $payload['paid_amount'] !== ''
                ? round((float) $payload['paid_amount'], 2)
                : $total;

            if ($paidAmount < $total) {
                throw ValidationException::withMessages([
                    'paid_amount' => ['Paid amount cannot be less than the total bill.'],
                ]);
            }

            $changeAmount = $paymentMethod === PaymentMethod::Cash
                ? round($paidAmount - $total, 2)
                : 0.0;

            $sale = Sale::query()->create([
                'invoice_number' => 'TMP-'.Str::uuid()->toString(),
                'customer_id' => $payload['customer_id'] ?? null,
                'user_id' => $user->id,
                'subtotal' => $subtotal,
                'discount_type' => $discountType,
                'discount_value' => $discountValue,
                'discount_amount' => $discountAmount,
                'total' => $total,
                'paid_amount' => $paidAmount,
                'change_amount' => $changeAmount,
                'payment_method' => $paymentMethod,
                'payment_reference' => $payload['payment_reference'] ?? null,
                'status' => SaleStatus::Completed,
                'note' => $payload['note'] ?? null,
            ]);

            $invoiceNumber = sprintf('INV-%s-%05d', now()->format('Ymd'), $sale->id);
            $sale->update(['invoice_number' => $invoiceNumber]);

            foreach ($lineItemsData as $itemData) {
                /** @var Product $product */
                $product = $itemData['product'];

                $sale->items()->create([
                    'product_id' => $itemData['product_id'],
                    'product_name' => $itemData['product_name'],
                    'product_sku' => $itemData['product_sku'],
                    'unit' => $itemData['unit'],
                    'quantity' => $itemData['quantity'],
                    'unit_price' => $itemData['unit_price'],
                    'purchase_price' => $itemData['purchase_price'],
                    'line_total' => $itemData['line_total'],
                ]);

                $this->inventory->applyLockedMovement(
                    product: $product,
                    quantityChange: -$itemData['quantity'],
                    type: StockMovementType::Sale,
                    user: $user,
                    referenceType: 'sale',
                    referenceId: $sale->id,
                    note: "Sale {$invoiceNumber}",
                );
            }

            return $sale->load(['customer', 'user', 'items']);
        });
    }

    /**
     * Mark a completed sale as returned or cancelled and restore product stock atomically.
     */
    public function transitionStatus(
        Sale $sale,
        SaleStatus $targetStatus,
        User $user,
        ?string $reason = null,
    ): Sale {
        if (! in_array($targetStatus, [SaleStatus::Returned, SaleStatus::Cancelled], true)) {
            throw ValidationException::withMessages([
                'status' => ['Invalid target status for sale transition.'],
            ]);
        }

        return DB::transaction(function () use ($sale, $targetStatus, $user, $reason): Sale {
            /** @var Sale $lockedSale */
            $lockedSale = Sale::query()
                ->with('items')
                ->whereKey($sale->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($lockedSale->status !== SaleStatus::Completed) {
                throw ValidationException::withMessages([
                    'status' => ['Only completed sales can be returned or cancelled.'],
                ]);
            }

            $productIds = $lockedSale->items->pluck('product_id')->unique()->sort()->values()->all();

            /** @var Collection<int, Product> $products */
            $products = Product::withTrashed()
                ->whereIn('id', $productIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $movementType = $targetStatus === SaleStatus::Returned
                ? StockMovementType::Return
                : StockMovementType::Cancellation;

            foreach ($lockedSale->items as $item) {
                /** @var Product $product */
                $product = $products->get($item->product_id);

                $this->inventory->applyLockedMovement(
                    product: $product,
                    quantityChange: (float) $item->quantity,
                    type: $movementType,
                    user: $user,
                    referenceType: 'sale',
                    referenceId: $lockedSale->id,
                    note: ucfirst($targetStatus->value)." {$lockedSale->invoice_number}",
                );
            }

            $updates = [
                'status' => $targetStatus,
                'status_reason' => $reason,
            ];

            if ($targetStatus === SaleStatus::Returned) {
                $updates['returned_at'] = now();
            } else {
                $updates['cancelled_at'] = now();
            }

            $lockedSale->update($updates);

            return $lockedSale->load(['customer', 'user', 'items']);
        });
    }

    /**
     * Merge duplicate product IDs from cart items into a keyed quantity collection.
     *
     * @param  array<int, array{product_id: int, quantity: float|int|string}>  $items
     * @return Collection<int, float>
     */
    private function aggregateItems(array $items): Collection
    {
        $merged = [];

        foreach ($items as $item) {
            $productId = (int) $item['product_id'];
            $quantity = round((float) $item['quantity'], 3);
            $merged[$productId] = round(($merged[$productId] ?? 0.0) + $quantity, 3);
        }

        return collect($merged);
    }
}
