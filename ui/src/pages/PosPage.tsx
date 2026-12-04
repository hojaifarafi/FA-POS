import {
  CheckCircle2,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { InvoiceModal } from '@/components/pos/InvoiceModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { api, getErrorMessage } from '@/lib/api'
import { cn, formatCurrency, formatQuantity } from '@/lib/utils'
import type {
  Category,
  Customer,
  DiscountType,
  PaymentMethod,
  Product,
  Sale,
} from '@/types/pos'

interface CartItem {
  product: Product
  quantity: number
}

export function PosPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)

  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')

  const [cart, setCart] = useState<CartItem[]>([])
  const [customerId, setCustomerId] = useState<string>('')
  const [discountType, setDiscountType] = useState<DiscountType>('fixed')
  const [discountValue, setDiscountValue] = useState<string>('0')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash')
  const [paidAmount, setPaidAmount] = useState<string>('')
  const [paymentReference, setPaymentReference] = useState<string>('')
  const [note, setNote] = useState<string>('')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [completedSale, setCompletedSale] = useState<Sale | null>(null)
  const [invoiceOpen, setInvoiceOpen] = useState(false)

  const [newCustomerOpen, setNewCustomerOpen] = useState(false)
  const [newCustName, setNewCustName] = useState('')
  const [newCustPhone, setNewCustPhone] = useState('')
  const [newCustAddress, setNewCustAddress] = useState('')
  const [creatingCustomer, setCreatingCustomer] = useState(false)
  const [customerError, setCustomerError] = useState<string | null>(null)

  const loadPosData = useCallback(async () => {
    try {
      const [productsRes, categoriesRes, customersRes] = await Promise.all([
        api.get<{ data: Product[] }>('/products', { params: { all: 1, is_active: 1 } }),
        api.get<{ data: Category[] }>('/categories'),
        api.get<{ data: Customer[] }>('/customers', { params: { all: 1 } }),
      ])
      setProducts(productsRes.data.data)
      setCategories(categoriesRes.data.data)
      setCustomers(customersRes.data.data)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load POS catalog.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadPosData()
  }, [loadPosData])

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase()
    return products.filter((p) => {
      const matchesCategory =
        selectedCategory === 'all' || p.category_id === Number(selectedCategory)
      const matchesQuery =
        !q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
      return matchesCategory && matchesQuery
    })
  }, [products, search, selectedCategory])

  const addToCart = useCallback((product: Product) => {
    if (product.stock <= 0) {
      setError(`${product.name} is out of stock.`)
      return
    }
    setError(null)
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id)
      if (existing) {
        if (existing.quantity + 1 > product.stock) {
          setError(`Only ${formatQuantity(product.stock)} ${product.unit} available for ${product.name}.`)
          return prev
        }
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        )
      }
      const initialQty = product.stock < 1 ? product.stock : 1
      return [...prev, { product, quantity: initialQty }]
    })
  }, [])

  const updateCartQuantity = (productId: number, nextQty: number) => {
    if (Number.isNaN(nextQty)) return
    setError(null)
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.product.id !== productId))
      return
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item
        if (nextQty > item.product.stock) {
          setError(`Max available stock for ${item.product.name} is ${formatQuantity(item.product.stock)}.`)
          return { ...item, quantity: item.product.stock }
        }
        return { ...item, quantity: Number(nextQty.toFixed(3)) }
      })
    )
  }

  const removeFromCart = (productId: number) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId))
  }

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const q = search.trim().toLowerCase()
    if (!q) return
    const exactSku = products.find((p) => p.sku.toLowerCase() === q)
    if (exactSku) {
      addToCart(exactSku)
      setSearch('')
      return
    }
    if (filteredProducts.length === 1) {
      addToCart(filteredProducts[0])
      setSearch('')
    }
  }

  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.product.selling_price * item.quantity, 0)
  }, [cart])

  const parsedDiscount = Math.max(0, Number(discountValue) || 0)
  const discountAmount = useMemo(() => {
    if (discountType === 'percentage') {
      return Math.min(subtotal, (subtotal * Math.min(100, parsedDiscount)) / 100)
    }
    return Math.min(subtotal, parsedDiscount)
  }, [subtotal, discountType, parsedDiscount])

  const grandTotal = Math.max(0, Number((subtotal - discountAmount).toFixed(2)))

  const numericPaid =
    paymentMethod === 'cash'
      ? paidAmount === ''
        ? grandTotal
        : Number(paidAmount) || 0
      : grandTotal

  const changeDue = paymentMethod === 'cash' ? Math.max(0, numericPaid - grandTotal) : 0

  const handleCheckout = async () => {
    if (cart.length === 0) {
      setError('Add at least one product to the cart.')
      return
    }
    if (paymentMethod === 'cash' && numericPaid < grandTotal) {
      setError('Paid amount cannot be less than the grand total.')
      return
    }

    setError(null)
    setSubmitting(true)

    try {
      const res = await api.post<{ data: Sale }>('/sales', {
        customer_id: customerId ? Number(customerId) : null,
        items: cart.map((item) => ({
          product_id: item.product.id,
          quantity: item.quantity,
        })),
        discount_type: discountType,
        discount_value: parsedDiscount,
        payment_method: paymentMethod,
        paid_amount: paymentMethod === 'cash' ? numericPaid : grandTotal,
        payment_reference: paymentMethod !== 'cash' && paymentReference.trim() ? paymentReference.trim() : null,
        note: note.trim() || null,
      })

      setCompletedSale(res.data.data)
      setInvoiceOpen(true)
      setCart([])
      setCustomerId('')
      setDiscountValue('0')
      setPaidAmount('')
      setPaymentReference('')
      setNote('')
      await loadPosData()
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to complete sale.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleQuickCreateCustomer = async (e: FormEvent) => {
    e.preventDefault()
    setCustomerError(null)
    setCreatingCustomer(true)
    try {
      const res = await api.post<{ data: Customer }>('/customers', {
        name: newCustName,
        phone: newCustPhone,
        address: newCustAddress || null,
      })
      const created = res.data.data
      setCustomers((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
      setCustomerId(String(created.id))
      setNewCustomerOpen(false)
      setNewCustName('')
      setNewCustPhone('')
      setNewCustAddress('')
    } catch (err) {
      setCustomerError(getErrorMessage(err, 'Failed to save customer.'))
    } finally {
      setCreatingCustomer(false)
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      {/* Product Catalog Side */}
      <div className="space-y-4 lg:col-span-7 xl:col-span-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">POS Billing Register</h1>
            <p className="text-xs text-slate-500">Search by name or scan/type SKU and press Enter</p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search product or SKU..."
              className="pl-9 bg-white"
              autoFocus
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={cn(
              'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
              selectedCategory === 'all'
                ? 'bg-emerald-600 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            )}
          >
            All ({products.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(String(cat.id))}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                selectedCategory === String(cat.id)
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading products...</div>
        ) : filteredProducts.length === 0 ? (
          <Card className="p-12 text-center text-sm text-slate-500">
            No matching active products found.
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {filteredProducts.map((product) => {
              const inCart = cart.find((c) => c.product.id === product.id)?.quantity ?? 0
              const outOfStock = product.stock <= 0

              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={outOfStock}
                  onClick={() => addToCart(product)}
                  className={cn(
                    'group relative flex flex-col overflow-hidden rounded-xl border bg-white text-left transition-all cursor-pointer',
                    outOfStock
                      ? 'cursor-not-allowed border-slate-200 opacity-55'
                      : 'border-slate-200 hover:border-emerald-500 hover:shadow-md active:scale-[0.99]'
                  )}
                >
                  <div className="relative flex h-28 w-full items-center justify-center overflow-hidden bg-slate-100">
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <Package className="h-10 w-10 text-slate-300" />
                    )}
                    {inCart > 0 && (
                      <span className="absolute right-2 top-2 rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-semibold text-white shadow-xs">
                        {formatQuantity(inCart)} in cart
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-3">
                    <div>
                      <p className="line-clamp-2 text-sm font-semibold text-slate-900">{product.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{product.sku}</p>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="text-sm font-bold text-emerald-700">
                        {formatCurrency(product.selling_price)}
                      </span>
                      <Badge
                        variant={outOfStock ? 'destructive' : product.is_low_stock ? 'warning' : 'secondary'}
                        className="text-[10px] px-1.5 py-0"
                      >
                        {formatQuantity(product.stock)} {product.unit}
                      </Badge>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Cart & Checkout Side */}
      <div className="lg:col-span-5 xl:col-span-4">
        <Card className="sticky top-4 flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-emerald-400" />
              <span className="font-semibold">Current Bill</span>
              <Badge variant="secondary" className="bg-slate-800 text-slate-200">
                {cart.length} items
              </Badge>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => setCart([])}
                className="text-xs text-slate-300 hover:text-white cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="space-y-4 p-4">
            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            {/* Customer Selection */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs">Customer</Label>
                <button
                  type="button"
                  onClick={() => setNewCustomerOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  New Customer
                </button>
              </div>
              <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Walk-in Customer</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </Select>
            </div>

            {/* Cart Items */}
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                  Select products on the left to add them to the cart.
                </div>
              ) : (
                cart.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{item.product.name}</p>
                      <p className="text-xs text-slate-500">
                        {formatCurrency(item.product.selling_price)} / {item.product.unit}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => updateCartQuantity(item.product.id, item.quantity - 1)}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <Input
                        type="number"
                        step="any"
                        min="0.001"
                        max={item.product.stock}
                        value={item.quantity}
                        onChange={(e) => updateCartQuantity(item.product.id, Number(e.target.value))}
                        className="h-7 w-14 px-1 text-center text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => updateCartQuantity(item.product.id, item.quantity + 1)}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>

                    <div className="w-20 text-right">
                      <p className="text-xs font-semibold text-slate-900">
                        {formatCurrency(item.product.selling_price * item.quantity)}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.product.id)}
                        className="mt-0.5 inline-flex items-center text-[11px] text-red-500 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Discount */}
            <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-3">
              <div className="space-y-1">
                <Label className="text-xs">Discount Type</Label>
                <Select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                >
                  <option value="fixed">Fixed (৳)</option>
                  <option value="percentage">Percent (%)</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Discount Value</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              </div>
            </div>

            {/* Totals Summary */}
            <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-lg font-bold text-slate-900">
                <span>Grand Total</span>
                <span className="text-emerald-700">{formatCurrency(grandTotal)}</span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <Label className="text-xs">Payment Method</Label>
              <div className="grid grid-cols-3 gap-2">
                {(['cash', 'bkash', 'nagad'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={cn(
                      'rounded-lg border py-2 text-xs font-semibold uppercase transition-colors cursor-pointer',
                      paymentMethod === method
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    )}
                  >
                    {method}
                  </button>
                ))}
              </div>

              {paymentMethod === 'cash' ? (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Cash Received</Label>
                    <span className="text-xs font-medium text-slate-600">
                      Change:{' '}
                      <strong className="text-emerald-700">{formatCurrency(changeDue)}</strong>
                    </span>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder={grandTotal.toFixed(2)}
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => setPaidAmount(grandTotal.toFixed(2))}
                    >
                      Exact
                    </Button>
                    {[100, 500, 1000, 2000].map((preset) => (
                      <Button
                        key={preset}
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => setPaidAmount(String(preset))}
                      >
                        ৳{preset}
                      </Button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1 pt-1">
                  <Label className="text-xs uppercase">{paymentMethod} Transaction Reference (Optional)</Label>
                  <Input
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="e.g. TXN839201"
                  />
                </div>
              )}

              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Order note (optional)"
                className="text-xs"
              />
            </div>

            <Button
              type="button"
              size="lg"
              className="w-full"
              disabled={submitting || cart.length === 0}
              onClick={handleCheckout}
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Processing Sale...' : `Complete Sale · ${formatCurrency(grandTotal)}`}
            </Button>
          </div>
        </Card>
      </div>

      {/* Quick Create Customer Modal */}
      <Dialog open={newCustomerOpen} onOpenChange={setNewCustomerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Customer</DialogTitle>
            <DialogDescription>Save customer details for loyalty &amp; purchase history.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickCreateCustomer} className="space-y-4">
            {customerError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {customerError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="quick-cust-name">Full Name</Label>
              <Input
                id="quick-cust-name"
                required
                value={newCustName}
                onChange={(e) => setNewCustName(e.target.value)}
                placeholder="e.g. Rahim Uddin"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-cust-phone">Phone</Label>
              <Input
                id="quick-cust-phone"
                required
                value={newCustPhone}
                onChange={(e) => setNewCustPhone(e.target.value)}
                placeholder="e.g. 01712345678"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-cust-address">Address (Optional)</Label>
              <Input
                id="quick-cust-address"
                value={newCustAddress}
                onChange={(e) => setNewCustAddress(e.target.value)}
                placeholder="House, Road, Area"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewCustomerOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creatingCustomer}>
                {creatingCustomer ? 'Saving...' : 'Save Customer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <InvoiceModal sale={completedSale} open={invoiceOpen} onOpenChange={setInvoiceOpen} />
    </div>
  )
}
