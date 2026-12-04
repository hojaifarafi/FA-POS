<?php

namespace Database\Seeders;

use App\Enums\ExpenseCategory;
use App\Enums\PaymentMethod;
use App\Enums\StockMovementType;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Customer;
use App\Models\Expense;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\Supplier;
use App\Models\User;
use App\Services\PurchaseService;
use App\Services\SaleService;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database with realistic supermarket POS data.
     */
    public function run(): void
    {
        $admin = User::query()->firstOrCreate(
            ['email' => 'admin@fapos.test'],
            [
                'name' => 'Store Admin',
                'password' => Hash::make('password'),
                'role' => UserRole::Admin,
                'phone' => '01711000001',
                'is_active' => true,
            ]
        );

        $cashier = User::query()->firstOrCreate(
            ['email' => 'cashier@fapos.test'],
            [
                'name' => 'Main Cashier',
                'password' => Hash::make('password'),
                'role' => UserRole::Cashier,
                'phone' => '01711000002',
                'is_active' => true,
            ]
        );

        if (Category::query()->exists()) {
            return;
        }

        $categories = collect([
            ['name' => 'Rice & Grains', 'description' => 'Staple rice, lentils, flour, and grains'],
            ['name' => 'Cooking Essentials', 'description' => 'Edible oils, spices, salt, and sugar'],
            ['name' => 'Dairy & Eggs', 'description' => 'Fresh milk, butter, yogurt, and farm eggs'],
            ['name' => 'Beverages', 'description' => 'Tea, coffee, juices, and mineral water'],
            ['name' => 'Snacks & Bakery', 'description' => 'Biscuits, bread, chips, and noodles'],
            ['name' => 'Personal & Home Care', 'description' => 'Soap, detergent, toothpaste, and tissue'],
        ])->mapWithKeys(function (array $item): array {
            $category = Category::query()->create([
                'name' => $item['name'],
                'slug' => Str::slug($item['name']),
                'description' => $item['description'],
            ]);

            return [$item['name'] => $category];
        });

        $productDefinitions = [
            ['category' => 'Rice & Grains', 'name' => 'Miniket Rice 5kg', 'sku' => 'GRN-1001', 'purchase_price' => 330, 'selling_price' => 375, 'stock' => 42, 'low_stock_threshold' => 10, 'unit' => 'pack'],
            ['category' => 'Rice & Grains', 'name' => 'Red Lentils (Moshur Dal)', 'sku' => 'GRN-1002', 'purchase_price' => 118, 'selling_price' => 140, 'stock' => 35, 'low_stock_threshold' => 10, 'unit' => 'kg'],
            ['category' => 'Rice & Grains', 'name' => 'Whole Wheat Atta 2kg', 'sku' => 'GRN-1003', 'purchase_price' => 98, 'selling_price' => 120, 'stock' => 8, 'low_stock_threshold' => 10, 'unit' => 'pack'],
            ['category' => 'Cooking Essentials', 'name' => 'Soybean Oil 2L', 'sku' => 'OIL-2001', 'purchase_price' => 315, 'selling_price' => 350, 'stock' => 28, 'low_stock_threshold' => 8, 'unit' => 'liter'],
            ['category' => 'Cooking Essentials', 'name' => 'Refined Sugar 1kg', 'sku' => 'CKG-2002', 'purchase_price' => 115, 'selling_price' => 135, 'stock' => 50, 'low_stock_threshold' => 12, 'unit' => 'pack'],
            ['category' => 'Cooking Essentials', 'name' => 'Iodized Table Salt 1kg', 'sku' => 'CKG-2003', 'purchase_price' => 32, 'selling_price' => 42, 'stock' => 6, 'low_stock_threshold' => 10, 'unit' => 'pack'],
            ['category' => 'Dairy & Eggs', 'name' => 'Fresh Pasteurized Milk 1L', 'sku' => 'DRY-3001', 'purchase_price' => 76, 'selling_price' => 92, 'stock' => 24, 'low_stock_threshold' => 8, 'unit' => 'liter'],
            ['category' => 'Dairy & Eggs', 'name' => 'Farm Brown Eggs (12 pcs)', 'sku' => 'DRY-3002', 'purchase_price' => 138, 'selling_price' => 165, 'stock' => 18, 'low_stock_threshold' => 6, 'unit' => 'dozen'],
            ['category' => 'Beverages', 'name' => 'Premium Black Tea 400g', 'sku' => 'BEV-4001', 'purchase_price' => 170, 'selling_price' => 210, 'stock' => 22, 'low_stock_threshold' => 6, 'unit' => 'box'],
            ['category' => 'Beverages', 'name' => 'Mineral Water 1.5L', 'sku' => 'BEV-4002', 'purchase_price' => 22, 'selling_price' => 30, 'stock' => 96, 'low_stock_threshold' => 20, 'unit' => 'pcs'],
            ['category' => 'Snacks & Bakery', 'name' => 'Instant Noodles 8-Pack', 'sku' => 'SNK-5001', 'purchase_price' => 130, 'selling_price' => 160, 'stock' => 30, 'low_stock_threshold' => 10, 'unit' => 'pack'],
            ['category' => 'Snacks & Bakery', 'name' => 'Digestive Biscuits 250g', 'sku' => 'SNK-5002', 'purchase_price' => 52, 'selling_price' => 70, 'stock' => 5, 'low_stock_threshold' => 10, 'unit' => 'pack'],
            ['category' => 'Personal & Home Care', 'name' => 'Dishwashing Liquid 500ml', 'sku' => 'HME-6001', 'purchase_price' => 95, 'selling_price' => 125, 'stock' => 19, 'low_stock_threshold' => 8, 'unit' => 'pcs'],
            ['category' => 'Personal & Home Care', 'name' => 'Laundry Detergent 1kg', 'sku' => 'HME-6002', 'purchase_price' => 145, 'selling_price' => 180, 'stock' => 25, 'low_stock_threshold' => 8, 'unit' => 'pack'],
        ];

        $products = collect($productDefinitions)->mapWithKeys(function (array $item) use ($categories, $admin): array {
            $product = Product::query()->create([
                'category_id' => $categories[$item['category']]->id,
                'name' => $item['name'],
                'sku' => $item['sku'],
                'purchase_price' => $item['purchase_price'],
                'selling_price' => $item['selling_price'],
                'stock' => $item['stock'],
                'low_stock_threshold' => $item['low_stock_threshold'],
                'unit' => $item['unit'],
                'is_active' => true,
            ]);

            StockMovement::query()->create([
                'product_id' => $product->id,
                'user_id' => $admin->id,
                'type' => StockMovementType::Adjustment,
                'quantity_change' => $item['stock'],
                'stock_before' => 0,
                'stock_after' => $item['stock'],
                'note' => 'Opening inventory',
            ]);

            return [$item['sku'] => $product];
        });

        $customers = [
            Customer::query()->create(['name' => 'Rahim Uddin', 'phone' => '01712345678', 'address' => 'House 14, Road 5, Dhanmondi']),
            Customer::query()->create(['name' => 'Nusrat Jahan', 'phone' => '01812345679', 'address' => 'Flat 4B, Mirpur DOHS']),
            Customer::query()->create(['name' => 'Karim Hossain', 'phone' => '01912345680', 'address' => 'Sector 7, Uttara']),
        ];

        $supplier = Supplier::query()->create([
            'name' => 'Tariqul Islam',
            'company_name' => 'FreshMart Wholesale Ltd.',
            'phone' => '01755667788',
            'email' => 'orders@freshmartwholesale.test',
            'address' => 'Kawran Bazar Wholesale Market, Dhaka',
        ]);

        Supplier::query()->create([
            'name' => 'Mahmudul Hasan',
            'company_name' => 'Bengal Dairy & Agro',
            'phone' => '01855667799',
            'email' => 'supply@bengaldairy.test',
            'address' => 'Tejgaon Industrial Area, Dhaka',
        ]);

        /** @var PurchaseService $purchaseService */
        $purchaseService = app(PurchaseService::class);
        $purchaseService->createPurchase([
            'supplier_id' => $supplier->id,
            'purchase_date' => now()->toDateString(),
            'note' => 'Weekly staple restock',
            'items' => [
                ['product_id' => $products['GRN-1001']->id, 'quantity' => 10, 'unit_cost' => 330],
                ['product_id' => $products['OIL-2001']->id, 'quantity' => 12, 'unit_cost' => 315],
            ],
        ], $admin);

        /** @var SaleService $saleService */
        $saleService = app(SaleService::class);
        $saleService->createSale([
            'customer_id' => $customers[0]->id,
            'payment_method' => PaymentMethod::Cash->value,
            'paid_amount' => 1200,
            'discount_type' => 'fixed',
            'discount_value' => 25,
            'items' => [
                ['product_id' => $products['GRN-1001']->id, 'quantity' => 2],
                ['product_id' => $products['OIL-2001']->id, 'quantity' => 1],
            ],
        ], $cashier);

        $saleService->createSale([
            'customer_id' => $customers[1]->id,
            'payment_method' => PaymentMethod::Bkash->value,
            'payment_reference' => 'BKS9823410',
            'items' => [
                ['product_id' => $products['DRY-3001']->id, 'quantity' => 2],
                ['product_id' => $products['DRY-3002']->id, 'quantity' => 1],
                ['product_id' => $products['BEV-4001']->id, 'quantity' => 1],
            ],
        ], $cashier);

        Expense::query()->create([
            'user_id' => $admin->id,
            'title' => 'Monthly Shop Rent',
            'category' => ExpenseCategory::Rent,
            'amount' => 25000,
            'expense_date' => now()->startOfMonth()->toDateString(),
            'note' => 'Ground floor retail space rent',
        ]);

        Expense::query()->create([
            'user_id' => $admin->id,
            'title' => 'Electricity & Cooling Bill',
            'category' => ExpenseCategory::Electricity,
            'amount' => 4200,
            'expense_date' => now()->toDateString(),
            'note' => 'Freezers and store lighting',
        ]);
    }
}
