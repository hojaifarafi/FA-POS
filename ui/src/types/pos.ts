export type UserRole = 'admin' | 'cashier'

export interface User {
  id: number
  name: string
  email: string
  role: UserRole
  phone: string | null
  is_active: boolean
  created_at?: string
}

export interface Category {
  id: number
  name: string
  slug: string
  description: string | null
  products_count?: number
  created_at?: string
}

export interface Product {
  id: number
  category_id: number
  category?: {
    id: number
    name: string
    slug: string
  }
  name: string
  sku: string
  purchase_price: number
  selling_price: number
  stock: number
  low_stock_threshold: number
  is_low_stock: boolean
  unit: string
  image_path: string | null
  image_url: string | null
  is_active: boolean
  created_at?: string
  updated_at?: string
}

export interface Customer {
  id: number
  name: string
  phone: string
  address: string | null
  sales_count?: number
  sales_sum_total?: number
  sales?: Sale[]
  created_at?: string
}

export interface Supplier {
  id: number
  name: string
  company_name: string | null
  phone: string | null
  email: string | null
  address: string | null
  purchases_count?: number
  purchases_sum_total_cost?: number
  created_at?: string
}

export type PaymentMethod = 'cash' | 'bkash' | 'nagad'
export type DiscountType = 'fixed' | 'percentage'
export type SaleStatus = 'completed' | 'returned' | 'cancelled'

export interface SaleItem {
  id: number
  product_id: number
  product_name: string
  product_sku: string
  unit: string
  quantity: number
  unit_price: number
  line_total: number
}

export interface Sale {
  id: number
  invoice_number: string
  customer_id: number | null
  customer?: {
    id: number
    name: string
    phone: string
    address: string | null
  } | null
  user_id: number
  cashier?: {
    id: number
    name: string
  } | null
  subtotal: number
  discount_type: DiscountType
  discount_value: number
  discount_amount: number
  total: number
  paid_amount: number
  change_amount: number
  payment_method: PaymentMethod
  payment_reference: string | null
  status: SaleStatus
  note: string | null
  status_reason: string | null
  returned_at: string | null
  cancelled_at: string | null
  items_count?: number
  items?: SaleItem[]
  created_at: string
}

export interface PurchaseItem {
  id: number
  product_id: number
  product_name: string
  quantity: number
  unit_cost: number
  line_total: number
}

export interface Purchase {
  id: number
  purchase_number: string
  supplier_id: number
  supplier?: {
    id: number
    name: string
    company_name: string | null
    phone: string | null
  } | null
  user?: {
    id: number
    name: string
  } | null
  purchase_date: string
  total_cost: number
  note: string | null
  items_count?: number
  items?: PurchaseItem[]
  created_at: string
}

export type StockMovementType = 'sale' | 'purchase' | 'adjustment' | 'return' | 'cancellation'

export interface StockMovement {
  id: number
  product_id: number
  product?: {
    id: number
    name: string
    sku: string
    unit: string
  } | null
  user?: {
    id: number
    name: string
  } | null
  type: StockMovementType
  quantity_change: number
  stock_before: number
  stock_after: number
  reference_type: string | null
  reference_id: number | null
  note: string | null
  created_at: string
}

export type ExpenseCategory =
  | 'rent'
  | 'electricity'
  | 'salary'
  | 'utilities'
  | 'maintenance'
  | 'other'

export interface Expense {
  id: number
  title: string
  category: ExpenseCategory
  amount: number
  expense_date: string
  note: string | null
  user?: {
    id: number
    name: string
  } | null
  created_at: string
}

export interface DashboardData {
  summary: {
    today_sales_count: number
    today_revenue: number
    today_estimated_profit: number
    today_expenses: number
    today_net_profit: number
    total_products: number
    low_stock_count: number
  }
  daily_trend: Array<{
    date: string
    label: string
    sales_count: number
    revenue: number
    profit: number
  }>
  low_stock_products: Array<{
    id: number
    name: string
    sku: string
    category_name: string | null
    stock: number
    low_stock_threshold: number
    unit: string
  }>
  recent_sales: Array<{
    id: number
    invoice_number: string
    customer_name: string
    cashier_name: string | null
    total: number
    payment_method: PaymentMethod
    status: SaleStatus
    created_at: string
  }>
}

export interface SalesReportData {
  period: 'daily' | 'monthly'
  date_from: string
  date_to: string
  totals: {
    sales_count: number
    subtotal: number
    discount_amount: number
    revenue: number
    cogs: number
    estimated_profit: number
  }
  series: Array<{
    period: string
    label: string
    sales_count: number
    subtotal: number
    discount_amount: number
    revenue: number
    cogs: number
    estimated_profit: number
  }>
  payment_breakdown: Array<{
    payment_method: PaymentMethod
    sales_count: number
    total: number
  }>
  top_products: Array<{
    product_id: number
    product_name: string
    product_sku: string
    unit: string
    quantity_sold: number
    revenue: number
    estimated_profit: number
  }>
}

export interface ProfitExpenseReportData {
  period: 'daily' | 'monthly'
  date_from: string
  date_to: string
  totals: {
    revenue: number
    cogs: number
    gross_profit: number
    expenses: number
    net_profit: number
  }
  series: Array<{
    period: string
    revenue: number
    cogs: number
    gross_profit: number
    expenses: number
    net_profit: number
  }>
  expenses_by_category: Array<{
    category: ExpenseCategory
    count: number
    total: number
  }>
}

export interface PaginatedResponse<T> {
  data: T[]
  meta?: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}
