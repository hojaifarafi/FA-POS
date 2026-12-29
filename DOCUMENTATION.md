# FA POS — Project Documentation

**FA POS** is a full-stack supermarket Point-of-Sale (POS), billing, inventory, purchasing, expense, and financial reporting web application built with a **Laravel 13 REST API** backend and a **React 19 + TypeScript + Tailwind CSS v4** single-page application (SPA) frontend.

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Architecture & Directory Structure](#architecture--directory-structure)
3. [Key Features & Business Rules](#key-features--business-rules)
4. [Roles & Permissions](#roles--permissions)
5. [Database Schema & Enums](#database-schema--enums)
6. [API Reference](#api-reference)
7. [Frontend Routes](#frontend-routes)
8. [Installation & Local Setup](#installation--local-setup)
9. [Default Seeded Accounts](#default-seeded-accounts)
10. [Development, Building & Testing](#development-building--testing)

---

## Tech Stack

### Backend
- **PHP**: `^8.3` (tested on PHP 8.4)
- **Framework**: Laravel `^13.17`
- **Authentication**: Laravel Sanctum `^4.0` (Bearer personal access tokens)
- **Testing**: Pest `^5.3` + `pestphp/pest-plugin-laravel` `^5.0`
- **Code Style**: Laravel Pint `^1.27`

### Frontend (`ui/`)
- **Framework**: React `^19.3` with TypeScript (`~7.0`)
- **Build Tool**: Vite `^8.4` (`@vitejs/plugin-react`)
- **Styling**: Tailwind CSS `^4.3` (`@tailwindcss/vite`)
- **UI Primitives & Icons**: Radix UI (`dialog`, `label`, `select`, `separator`, `slot`, `tabs`), `class-variance-authority`, `lucide-react`
- **Routing & HTTP**: `react-router-dom` `^7.18`, `axios` `^1.22`
- **Linter**: `oxlint` `^1.94`

---

## Architecture & Directory Structure

The repository houses both the Laravel API backend at the project root and the React SPA inside `ui/`.

```text
FA_POS/
├── app/
│   ├── Enums/                   # Backed PHP enums (roles, payment methods, statuses, etc.)
│   ├── Http/
│   │   ├── Controllers/Api/     # REST API controllers (11 resource/action controllers)
│   │   ├── Middleware/          # Role-based access middleware (EnsureUserHasRole)
│   │   ├── Requests/            # FormRequest validation classes
│   │   └── Resources/           # Eloquent API JSON resources
│   ├── Models/                  # Eloquent models (Sale, Product, Inventory, Purchase, etc.)
│   ├── Providers/               # AppServiceProvider (login rate limiting)
│   └── Services/                # Transactional business logic (Sale, Purchase, Inventory, Report)
├── config/
│   └── cors.php                 # CORS configuration for api/* and sanctum/csrf-cookie
├── database/
│   ├── factories/               # Model factories for Pest tests
│   ├── migrations/              # Relational database schema
│   └── seeders/
│       └── DatabaseSeeder.php   # Sample admin/cashier users, catalog, stock, sales & expenses
├── public/
│   ├── assets -> ../ui/dist/assets       # Symlink to built Vite frontend assets
│   └── storage -> ../storage/app/public  # Symlink for uploaded product images
├── resources/views/
│   └── app.blade.php -> ../../ui/dist/index.html  # Symlink serving the built SPA entry point
├── routes/
│   ├── api.php                  # Sanctum-protected REST API routes
│   └── web.php                  # Health check (/test) & React Router SPA catch-all route
├── tests/
│   └── Feature/                 # Pest feature tests covering auth, sales, stock, reports, etc.
└── ui/
    ├── src/
    │   ├── components/
    │   │   ├── layout/          # AppLayout (sidebar, mobile navigation)
    │   │   ├── pos/             # InvoiceModal (printable & Save-to-PDF receipt)
    │   │   └── ui/              # Reusable Radix/Tailwind UI primitives
    │   ├── context/             # AuthContext (session state, login/logout)
    │   ├── lib/                 # Axios API client, token storage, currency/date formatters
    │   ├── pages/               # 13 SPA pages (POS, Dashboard, Sales, Products, Reports, etc.)
    │   └── types/               # TypeScript domain models (pos.ts)
    ├── index.html
    ├── package.json
    └── vite.config.ts
```

### Unified SPA Serving
Laravel serves the built React SPA directly via `routes/web.php`:
- `GET /test` returns JSON health/status metadata (`name`, `status`).
- `GET /{any?}` returns `resources/views/app.blade.php`, which is symlinked to `ui/dist/index.html`.
- `public/assets` is symlinked to `ui/dist/assets`, so running `npm run build` inside `ui/` immediately updates the SPA served by Laravel.

---

## Key Features & Business Rules

### 1. Authentication & Security
- Token-based authentication via **Laravel Sanctum** (`Authorization: Bearer <token>`).
- Login endpoint (`POST /api/auth/login`) is rate-limited to **10 requests per minute** per email + IP combination (`throttle:login`).
- Deactivated users (`is_active = false`) are blocked from signing in.
- Frontend Axios interceptors attach the stored Bearer token and automatically clear session state on `401 Unauthorized` responses.

### 2. POS Billing & Checkout (`SaleService`)
- All sales execute inside an **atomic database transaction** with row-level pessimistic locking (`lockForUpdate()`) on ordered product IDs to prevent overselling and deadlocks.
- Duplicate cart items for the same product are automatically aggregated before stock validation.
- Totals, discounts (`fixed` or `percentage`), paid amounts, and cash change are calculated and verified on the backend.
- Supported payment methods: **Cash**, **bKash**, and **Nagad** (with optional payment reference for mobile financial services).
- Invoice numbers are generated deterministically as `INV-YYYYMMDD-00001` (zero-padded sale ID).
- Stock is deducted atomically and recorded in `stock_movements`.

### 3. Printable & PDF Invoices (`InvoiceModal`)
- Available immediately after POS checkout and from **Sales & Invoices**, **Dashboard** recent sales, and **Customer Purchase History**.
- Renders an isolated print portal (`#printable-invoice`) directly in `document.body` so browser **Print / Save PDF** avoids modal clipping, scroll-lock conflicts, or extra blank pages, supports multi-page item tables with repeating headers, and sets the default PDF filename to `Invoice-<invoice_number>.pdf`.
- Currency is formatted in Bangladeshi Taka (`৳`).

### 4. Returns & Cancellations
- Admins can mark a `completed` sale as `returned` or `cancelled` with an optional reason.
- Transitions run atomically inside a transaction, locking the sale and related products (including soft-deleted products), restoring stock quantities, and logging `return` or `cancellation` stock movements.

### 5. Products, Categories & Inventory Ledger (`InventoryService`)
- Products support unique SKUs, purchase/selling prices, fractional stock quantities (`decimal(12, 3)`), units (`pcs`, `kg`, `liter`, `pack`, `dozen`, `box`, etc.), low-stock thresholds, active flags, optional image uploads, and soft deletes.
- Every stock change (sale, purchase, manual adjustment, return, cancellation) writes an immutable audit row to `stock_movements` capturing `quantity_change`, `stock_before`, `stock_after`, `user_id`, and polymorphic reference metadata.

### 6. Suppliers & Purchases (`PurchaseService`)
- Admins can manage suppliers and record supplier purchase orders with multiple line items.
- Recording a purchase atomically generates a unique `purchase_number`, computes `total_cost`, increments product stock, updates cost history, and logs `purchase` stock movements.

### 7. Customers, Expenses & Financial Reports (`ReportService`)
- **Customers**: Directory with unique phone numbers, quick-create from the POS screen, and per-customer order history.
- **Expenses**: Track operational costs across categories (`rent`, `electricity`, `salary`, `utilities`, `maintenance`, `other`).
- **Dashboard & Reports**: Real-time daily/monthly sales trends, revenue, COGS (cost of goods sold), estimated gross profit, total expenses, net profit, payment method breakdown, top-selling products, and low-stock alerts.

---

## Roles & Permissions

Role enforcement is handled on the backend by the `role` middleware (`EnsureUserHasRole`) and mirrored in the frontend via `RequireAdmin` route guards.

| Capability | Admin | Cashier |
| --- | :---: | :---: |
| POS Checkout & Create Sales | Yes | Yes |
| View Sales & Print / Save PDF Invoices | Yes | Yes |
| View Products & Categories | Yes | Yes |
| View / Create / Update Customers | Yes | Yes |
| Return or Cancel Completed Sales | Yes | No |
| Manage Categories & Products (Create/Edit/Delete) | Yes | No |
| Delete Customers | Yes | No |
| View Inventory Movements & Manual Stock Adjustments | Yes | No |
| Manage Suppliers & Record Purchases | Yes | No |
| Manage Expenses | Yes | No |
| View Dashboard & Financial Reports | Yes | No |
| Manage Staff Users | Yes | No |

---

## Database Schema & Enums

### Core Tables

| Table | Purpose & Key Columns |
| --- | --- |
| `users` | Staff accounts (`name`, `email`, `password`, `role`, `phone`, `is_active`) |
| `personal_access_tokens` | Sanctum API authentication tokens |
| `categories` | Product categories (`name`, `slug`, `description`) |
| `products` | Catalog items (`category_id`, `name`, `sku`, `purchase_price`, `selling_price`, `stock`, `low_stock_threshold`, `unit`, `image_path`, `is_active`, `deleted_at`) |
| `customers` | Customer records (`name`, `phone` unique, `address`) |
| `suppliers` | Vendor records (`name`, `company_name`, `phone`, `email`, `address`) |
| `sales` | Invoices (`invoice_number`, `customer_id`, `user_id`, `subtotal`, `discount_type`, `discount_value`, `discount_amount`, `total`, `paid_amount`, `change_amount`, `payment_method`, `payment_reference`, `status`, `note`, `status_reason`, `returned_at`, `cancelled_at`) |
| `sale_items` | Snapshot of sold line items (`sale_id`, `product_id`, `product_name`, `product_sku`, `unit`, `quantity`, `unit_price`, `purchase_price`, `line_total`) |
| `purchases` | Supplier restock orders (`purchase_number`, `supplier_id`, `user_id`, `purchase_date`, `total_cost`, `note`) |
| `purchase_items` | Restock line items (`purchase_id`, `product_id`, `product_name`, `quantity`, `unit_cost`, `line_total`) |
| `stock_movements` | Inventory audit log (`product_id`, `user_id`, `type`, `quantity_change`, `stock_before`, `stock_after`, `reference_type`, `reference_id`, `note`) |
| `expenses` | Store operating expenses (`user_id`, `title`, `category`, `amount`, `expense_date`, `note`) |

### Backend Enums (`app/Enums/`)

| Enum | Values |
| --- | --- |
| `UserRole` | `admin`, `cashier` |
| `PaymentMethod` | `cash`, `bkash`, `nagad` |
| `DiscountType` | `fixed`, `percentage` |
| `SaleStatus` | `completed`, `returned`, `cancelled` |
| `StockMovementType` | `sale`, `purchase`, `adjustment`, `return`, `cancellation` |
| `ExpenseCategory` | `rent`, `electricity`, `salary`, `utilities`, `maintenance`, `other` |

---

## API Reference

All API endpoints are prefixed with `/api` and return JSON (configured in `bootstrap/app.php`).

### Public
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Authenticate user and issue Sanctum token (`throttle:login`) |

### Authenticated (`admin` & `cashier`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/auth/me` | Get authenticated user profile |
| `POST` | `/api/auth/logout` | Revoke current access token |
| `GET` | `/api/categories` | List categories |
| `GET` | `/api/categories/{category}` | Show category details |
| `GET` | `/api/products` | List/search products (filters by category, stock, status) |
| `GET` | `/api/products/{product}` | Show product details |
| `GET` | `/api/customers` | List/search customers |
| `POST` | `/api/customers` | Create a customer |
| `GET` | `/api/customers/{customer}` | Show customer with purchase history |
| `PUT/PATCH` | `/api/customers/{customer}` | Update customer details |
| `GET` | `/api/sales` | Paginated sales history with search/status/payment/date filters |
| `POST` | `/api/sales` | Create a POS sale atomically and deduct stock |
| `GET` | `/api/sales/{sale}` | Show full invoice details (customer, cashier, items) |

### Admin Only (`role:admin`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/categories` | Create a category |
| `PUT/PATCH` | `/api/categories/{category}` | Update a category |
| `DELETE` | `/api/categories/{category}` | Delete a category |
| `POST` | `/api/products` | Create a product (supports image upload) |
| `PUT/PATCH` | `/api/products/{product}` | Update a product |
| `DELETE` | `/api/products/{product}` | Soft-delete a product |
| `DELETE` | `/api/customers/{customer}` | Delete a customer |
| `GET` | `/api/inventory/movements` | List inventory stock movement ledger |
| `POST` | `/api/inventory/adjust` | Record manual stock adjustment |
| `POST` | `/api/sales/{sale}/return` | Mark completed sale as returned and restore stock |
| `POST` | `/api/sales/{sale}/cancel` | Cancel completed sale and restore stock |
| `GET/POST/PUT/DELETE` | `/api/suppliers` (`/{supplier}`) | Full CRUD for suppliers |
| `GET/POST` | `/api/purchases` (`/{purchase}`) | List, show, and create supplier purchases |
| `GET/POST/PUT/DELETE` | `/api/expenses` (`/{expense}`) | Full CRUD for store expenses |
| `GET/POST/PUT/DELETE` | `/api/users` (`/{user}`) | Full CRUD for staff accounts |
| `GET` | `/api/dashboard` | Today's KPIs, daily trend, low-stock items, recent sales |
| `GET` | `/api/reports/sales` | Sales & profit report (daily/monthly, payment breakdown, top products) |
| `GET` | `/api/reports/profit-expenses` | Gross profit, operating expenses by category, and net profit report |

---

## Frontend Routes

| Path | Page Component | Access |
| --- | --- | --- |
| `/login` | `LoginPage` | Public |
| `/` | `DefaultRedirect` | Redirects Admins to `/dashboard`, Cashiers to `/pos` |
| `/pos` | `PosPage` | Admin & Cashier |
| `/sales` | `SalesPage` | Admin & Cashier |
| `/products` | `ProductsPage` | Admin & Cashier (read-only for Cashiers) |
| `/customers` | `CustomersPage` | Admin & Cashier |
| `/dashboard` | `DashboardPage` | Admin only |
| `/categories` | `CategoriesPage` | Admin only |
| `/inventory` | `InventoryPage` | Admin only |
| `/suppliers` | `SuppliersPage` | Admin only |
| `/purchases` | `PurchasesPage` | Admin only |
| `/expenses` | `ExpensesPage` | Admin only |
| `/reports` | `ReportsPage` | Admin only |
| `/users` | `UsersPage` | Admin only |

---

## Installation & Local Setup

### Prerequisites
- PHP `8.3+` with required Laravel extensions (`pdo`, `mbstring`, `openssl`, `tokenizer`, `xml`, `ctype`, `json`, `fileinfo`)
- Composer
- Node.js `20+` and npm
- SQLite or MySQL database

### 1. Backend Setup (Project Root)

```bash
# Install PHP dependencies
composer install

# Create environment file and generate app key
cp .env.example .env
php artisan key:generate
```

Configure database credentials in `.env` (SQLite by default, or MySQL by setting `DB_CONNECTION=mysql` and `DB_HOST`, `DB_PORT`, `DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`). Optionally configure `CORS_ALLOWED_ORIGINS` (defaults to `*`) if running the frontend on a separate origin.

```bash
# Run migrations and seed sample supermarket data
php artisan migrate --seed

# Create public storage symlink for uploaded product images
php artisan storage:link
```

### 2. Frontend Setup (`ui/`)

```bash
cd ui
npm install
cp .env.example .env
```

In `ui/.env`, set the backend API base URL:

```env
VITE_API_URL=http://localhost:8000/api
```

Build the production frontend bundle (served automatically by Laravel via symlinks):

```bash
npm run build
```

> **Note on symlinks (fresh clone):** If `resources/views/app.blade.php` or `public/assets` symlinks are not present on a new machine, create them from the repository root after running `npm run build` in `ui/`:
> ```bash
> ln -sf "$(pwd)/ui/dist/index.html" resources/views/app.blade.php
> ln -sfn "$(pwd)/ui/dist/assets" public/assets
> ```

---

## Default Seeded Accounts

Running `php artisan db:seed` (via `DatabaseSeeder`) creates two demo accounts along with 6 categories, 14 products, opening stock movements, 3 customers, 2 suppliers, 1 sample purchase, 2 sample sales, and 2 expenses:

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@fapos.test` | `password` |
| **Cashier** | `cashier@fapos.test` | `password` |

---

## Development, Building & Testing

### Running Locally

**Option A — Unified Server (Laravel serving built SPA):**
```bash
# Rebuild UI after frontend changes
cd ui && npm run build && cd ..

# Start Laravel server at http://localhost:8000
php artisan serve
```

**Option B — Separate Dev Servers (Hot Module Replacement):**
```bash
# Terminal 1: Laravel API at http://localhost:8000
php artisan serve

# Terminal 2: Vite React dev server at http://localhost:5173
cd ui && npm run dev
```

### Running Tests

Backend feature tests use Pest (`tests/Feature/`):

```bash
# Run the full test suite
php artisan test --compact

# Run a specific test file
php artisan test --compact tests/Feature/SaleBillingTest.php
```

Test suites included:
- `AuthTest.php` — Login, `/me`, logout, inactive accounts, role restrictions
- `CategoryProductTest.php` — Category & product CRUD, SKU uniqueness, soft deletes
- `CustomerTest.php` — Customer CRUD & purchase history
- `InventoryTest.php` — Stock adjustments & movement ledger
- `SaleBillingTest.php` — Atomic checkout, discounts, insufficient stock, returns & cancellations
- `SupplierPurchaseTest.php` — Suppliers & purchase restocking
- `ExpenseReportTest.php` — Expenses, dashboard metrics, sales & profit reports
- `UserManagementTest.php` — Admin staff management

### Linting & Formatting

```bash
# Format modified PHP files with Laravel Pint
vendor/bin/pint --dirty --format agent

# Lint frontend TypeScript/React code
cd ui && npm run lint

# Type-check & build frontend
cd ui && npm run build
```
