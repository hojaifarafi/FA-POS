import { ArrowDownUp, Search } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PaginationControls } from '@/components/common/PaginationControls'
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { api, getErrorMessage } from '@/lib/api'
import { formatDateTime, formatQuantity } from '@/lib/utils'
import type { PaginatedResponse, Product, StockMovement, StockMovementType } from '@/types/pos'

export function InventoryPage() {
  const [movements, setMovements] = useState<StockMovement[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)

  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [adjustOpen, setAdjustOpen] = useState(false)
  const [productId, setProductId] = useState('')
  const [adjustmentType, setAdjustmentType] = useState<'increase' | 'decrease' | 'set'>('increase')
  const [quantity, setQuantity] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const loadMovements = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get<PaginatedResponse<StockMovement>>('/inventory/movements', {
        params: {
          page,
          per_page: 25,
          search: search.trim() || undefined,
          type: typeFilter || undefined,
        },
      })
      setMovements(res.data.data)
      setLastPage(res.data.meta?.last_page ?? 1)
      setTotal(res.data.meta?.total ?? res.data.data.length)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load stock movements.'))
    } finally {
      setLoading(false)
    }
  }, [page, search, typeFilter])

  const loadProducts = useCallback(async () => {
    const res = await api.get<{ data: Product[] }>('/products', { params: { all: 1 } })
    setProducts(res.data.data)
  }, [])

  useEffect(() => {
    void loadMovements()
  }, [loadMovements])

  useEffect(() => {
    void loadProducts()
  }, [loadProducts])

  const openAdjustModal = () => {
    setProductId(products[0] ? String(products[0].id) : '')
    setAdjustmentType('increase')
    setQuantity('')
    setNote('')
    setFormError(null)
    setAdjustOpen(true)
  }

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      await api.post('/inventory/adjust', {
        product_id: Number(productId),
        adjustment_type: adjustmentType,
        quantity: Number(quantity),
        note: note || null,
      })
      setAdjustOpen(false)
      await Promise.all([loadMovements(), loadProducts()])
    } catch (err) {
      setFormError(getErrorMessage(err, 'Stock adjustment failed.'))
    } finally {
      setSaving(false)
    }
  }

  const badgeForType = (type: StockMovementType) => {
    switch (type) {
      case 'sale':
        return 'info'
      case 'purchase':
        return 'default'
      case 'adjustment':
        return 'warning'
      case 'return':
      case 'cancellation':
        return 'secondary'
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Inventory &amp; Stock Movements</h1>
          <p className="text-sm text-slate-500">Full audit trail of sales, purchases, returns, and manual adjustments</p>
        </div>
        <Button onClick={openAdjustModal}>
          <ArrowDownUp className="h-4 w-4" />
          Manual Stock Adjustment
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-56">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search by product name or SKU..."
              className="pl-9"
            />
          </div>
          <div className="w-48">
            <Select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All Movement Types</option>
              <option value="sale">Sale</option>
              <option value="purchase">Purchase</option>
              <option value="adjustment">Adjustment</option>
              <option value="return">Return</option>
              <option value="cancellation">Cancellation</option>
            </Select>
          </div>
        </div>
      </Card>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card className="overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Before</TableHead>
              <TableHead className="text-right">Change</TableHead>
              <TableHead className="text-right">After</TableHead>
              <TableHead>Staff</TableHead>
              <TableHead>Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                  Loading stock movements...
                </TableCell>
              </TableRow>
            ) : movements.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                  No stock movements recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              movements.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="text-xs text-slate-500">{formatDateTime(m.created_at)}</TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-900">{m.product?.name ?? 'Product'}</p>
                    <p className="text-xs text-slate-400">{m.product?.sku}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={badgeForType(m.type)} className="capitalize">
                      {m.type}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{formatQuantity(m.stock_before)}</TableCell>
                  <TableCell
                    className={`text-right font-semibold ${
                      m.quantity_change >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {m.quantity_change >= 0 ? `+${formatQuantity(m.quantity_change)}` : formatQuantity(m.quantity_change)}
                  </TableCell>
                  <TableCell className="text-right font-medium">{formatQuantity(m.stock_after)}</TableCell>
                  <TableCell>{m.user?.name ?? '—'}</TableCell>
                  <TableCell className="text-xs text-slate-600">{m.note || '—'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <PaginationControls
          currentPage={page}
          lastPage={lastPage}
          total={total}
          onPageChange={setPage}
        />
      </Card>

      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Manual Stock Adjustment</DialogTitle>
            <DialogDescription>Correct stock levels for damaged goods, audits, or recount.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdjust} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {formError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="adj-product">Product</Label>
              <Select
                id="adj-product"
                required
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku}) — Current: {formatQuantity(p.stock)} {p.unit}
                  </option>
                ))}
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="adj-type">Action</Label>
                <Select
                  id="adj-type"
                  value={adjustmentType}
                  onChange={(e) => setAdjustmentType(e.target.value as 'increase' | 'decrease' | 'set')}
                >
                  <option value="increase">Increase (+)</option>
                  <option value="decrease">Decrease (-)</option>
                  <option value="set">Set Exact Stock</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adj-qty">Quantity</Label>
                <Input
                  id="adj-qty"
                  type="number"
                  step="0.001"
                  min="0"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adj-note">Reason / Note</Label>
              <Textarea
                id="adj-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Damaged item, physical count correction"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAdjustOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Updating...' : 'Apply Adjustment'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
