<?php

namespace App\Services;

use App\Enums\StockMovementType;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class InventoryService
{
    /**
     * Adjust a product's stock inside a transaction with row-level locking.
     */
    public function adjust(
        int $productId,
        string $adjustmentType,
        float $quantity,
        User $user,
        ?string $note = null,
    ): StockMovement {
        return DB::transaction(function () use ($productId, $adjustmentType, $quantity, $user, $note): StockMovement {
            /** @var Product $product */
            $product = Product::query()
                ->whereKey($productId)
                ->lockForUpdate()
                ->firstOrFail();

            $currentStock = (float) $product->stock;

            $quantityChange = match ($adjustmentType) {
                'increase' => $quantity,
                'decrease' => -$quantity,
                'set' => $quantity - $currentStock,
                default => throw ValidationException::withMessages([
                    'adjustment_type' => ['Invalid adjustment type.'],
                ]),
            };

            return $this->applyLockedMovement(
                product: $product,
                quantityChange: $quantityChange,
                type: StockMovementType::Adjustment,
                user: $user,
                note: $note,
            );
        });
    }

    /**
     * Apply a stock movement to an already-locked product inside an active transaction.
     */
    public function applyLockedMovement(
        Product $product,
        float $quantityChange,
        StockMovementType $type,
        User $user,
        ?string $referenceType = null,
        ?int $referenceId = null,
        ?string $note = null,
    ): StockMovement {
        $stockBefore = round((float) $product->stock, 3);
        $stockAfter = round($stockBefore + $quantityChange, 3);

        if ($stockAfter < 0) {
            throw ValidationException::withMessages([
                'stock' => ["Insufficient stock for {$product->name}. Available: {$stockBefore}."],
            ]);
        }

        $product->update([
            'stock' => $stockAfter,
        ]);

        return StockMovement::query()->create([
            'product_id' => $product->id,
            'user_id' => $user->id,
            'type' => $type,
            'quantity_change' => round($quantityChange, 3),
            'stock_before' => $stockBefore,
            'stock_after' => $stockAfter,
            'reference_type' => $referenceType,
            'reference_id' => $referenceId,
            'note' => $note,
        ]);
    }
}
