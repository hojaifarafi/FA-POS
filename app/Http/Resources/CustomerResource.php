<?php

namespace App\Http\Resources;

use App\Models\Customer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Customer
 */
class CustomerResource extends JsonResource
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
            'phone' => $this->phone,
            'address' => $this->address,
            'sales_count' => $this->whenCounted('sales'),
            'sales_sum_total' => $this->when(
                isset($this->sales_sum_total),
                fn (): float => round((float) $this->sales_sum_total, 2)
            ),
            'sales' => SaleResource::collection($this->whenLoaded('sales')),
            'created_at' => $this->created_at?->toISOString(),
        ];
    }
}
