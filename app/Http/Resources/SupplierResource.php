<?php

namespace App\Http\Resources;

use App\Models\Supplier;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Supplier
 */
class SupplierResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'company_name' => $this->company_name,
            'phone' => $this->phone,
            'email' => $this->email,
            'address' => $this->address,
            'purchases_count' => $this->whenCounted('purchases'),
            'purchases_sum_total_cost' => $this->when(
                isset($this->purchases_sum_total_cost),
                fn (): float => round((float) $this->purchases_sum_total_cost, 2)
            ),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
