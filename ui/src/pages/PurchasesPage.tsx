import { Eye, Plus, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PaginationControls } from '@/components/common/PaginationControls'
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
import { formatCurrency, formatDate, formatQuantity } from '@/lib/utils'
import type { PaginatedResponse, Product, Purchase, Supplier } from '@/types/pos'

interface PurchaseDraftRow {
  product_id: string
  quantity: string
  unit_cost: string
}

export function PurchasesPage() {
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [detailPurchase, setDetailPurchase] = useState<Purchase | null>(null)

  const [createOpen, setCreateOpen] = useState(false)
  const [supplierId, setSupplierId] = useState('')
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [note, setNote] = useState('')
  const [rows, setRows] = useState<PurchaseDraftRow[]>([])
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const loadPurchases = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get<PaginatedResponse<Purchase>>('/purchases', {
        params: { page, per_page: 20, search: search.trim() || undefined },
      })
      setPurchases(res.data.data)
      setLastPage(res.data.meta?.last_page ?? 1)
      setTotal(res.data.meta?.total ?? res.data.data.length)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load purchases.'))
    } finally {
      setLoading(false)
    }
  }, [page, search])

  const loadOptions = useCallback(async () => {
    const [supRes, prodRes] = await Promise.all([
      api.get<{ data: Supplier[] }>('/suppliers', { params: { all: 1 } }),
      api.get<{ data: Product[] }>('/products', { params: { all: 1 } }),
    ])
    setSuppliers(supRes.data.data)
    setProducts(prodRes.data.data)
  }, [])

  useEffect(() => {
    void loadPurchases()
  }, [loadPurchases])

  useEffect(() => {
    void loadOptions()
  }, [loadOptions])

  const openCreate = () => {
    setSupplierId(suppliers[0] ? String(suppliers[0].id) : '')
    setPurchaseDate(new Date().toISOString().slice(0, 10))
    setNote('')
    const firstProduct = products[0]
    setRows(
      firstProduct
        ? [{ product_id: String(firstProduct.id), quantity: '10', unit_cost: String(firstProduct.purchase_price) }]
        : []
    )
    setFormError(null)
    setCreateOpen(true)
  }

  const addRow = () => {
    const firstProduct = products[0]
    if (!firstProduct) return
    setRows((prev) => [
      ...prev,
      { product_id: String(firstProduct.id), quantity: '1', unit_cost: String(firstProduct.purchase_price) },
    ])
  }

  const updateRow = (index: number, patch: Partial<PurchaseDraftRow>) => {
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== index) return row
        const next = { ...row, ...patch }
        if (patch.product_id) {
          const found = products.find((p) => p.id === Number(patch.product_id))
          if (found) {
            next.unit_cost = String(found.purchase_price)
          }
        }
        return next
      })
    )
  }

  const removeRow = (index: number) => {
    setRows((prev) => prev.filter((_, idx) => idx !== index))
  }

  const draftTotal = rows.reduce((sum, row) => {
    return sum + (Number(row.quantity) || 0) * (Number(row.unit_cost) || 0)
  }, 0)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (rows.length === 0) {
      setFormError('Add at least one product item.')
      return
    }
    setFormError(null)
    setSaving(true)
    try {
      await api.post('/purchases', {
        supplier_id: Number(supplierId),
        purchase_date: purchaseDate,
        note: note || null,
        items: rows.map((row) => ({
          product_id: Number(row.product_id),
          quantity: Number(row.quantity),
          unit_cost: Number(row.unit_cost),
        })),
      })
      setCreateOpen(false)
      await Promise.all([loadPurchases(), loadOptions()])
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to record purchase.'))
    } finally {
      setSaving(false)
    }
  }

  const viewPurchaseDetails = async (purchaseId: number) => {
    const res = await api.get<{ data: Purchase }>(`/purchases/${purchaseId}`)
    setDetailPurchase(res.data.data)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Purchases &amp; Stock-In</h1>
          <p className="text-sm text-slate-500">Record supplier restocks and automatically increase product inventory</p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Record Purchase
        </Button>
      </div>

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search purchase # or supplier..."
            className="pl-9"
          />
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
              <TableHead>Purchase #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Recorded By</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead className="text-right">Total Cost</TableHead>
              <TableHead className="text-right">Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                  Loading purchases...
                </TableCell>
              </TableRow>
            ) : purchases.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-slate-500">
                  No purchases recorded yet.
                </TableCell>
              </TableRow>
            ) : (
              purchases.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium text-emerald-700">{p.purchase_number}</TableCell>
                  <TableCell>{formatDate(p.purchase_date)}</TableCell>
                  <TableCell>
                    <p className="font-medium text-slate-900">{p.supplier?.name}</p>
                    <p className="text-xs text-slate-400">{p.supplier?.company_name}</p>
                  </TableCell>
                  <TableCell>{p.user?.name ?? '—'}</TableCell>
                  <TableCell className="text-right">{p.items_count ?? 0}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(p.total_cost)}</TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" onClick={() => viewPurchaseDetails(p.id)}>
                      <Eye className="h-4 w-4" />
                      View
                    </Button>
                  </TableCell>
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

      {/* Record Purchase Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Record Supplier Purchase</DialogTitle>
            <DialogDescription>
              Stock levels and purchase prices will update automatically upon saving.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {formError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="pur-sup">Supplier</Label>
                <Select
                  id="pur-sup"
                  required
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                >
                  <option value="">Select supplier</option>
                  {suppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.name} {sup.company_name ? `(${sup.company_name})` : ''}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pur-date">Purchase Date</Label>
                <Input
                  id="pur-date"
                  type="date"
                  required
                  value={purchaseDate}
                  onChange={(e) => setPurchaseDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Items</Label>
                <Button type="button" variant="outline" size="sm" onClick={addRow}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Item Row
                </Button>
              </div>

              <div className="space-y-2">
                {rows.map((row, index) => (
                  <div key={index} className="grid grid-cols-12 items-end gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                    <div className="col-span-5 space-y-1">
                      <Label className="text-[11px]">Product</Label>
                      <Select
                        value={row.product_id}
                        onChange={(e) => updateRow(index, { product_id: e.target.value })}
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.sku})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div className="col-span-3 space-y-1">
                      <Label className="text-[11px]">Quantity</Label>
                      <Input
                        type="number"
                        step="0.001"
                        min="0.001"
                        required
                        value={row.quantity}
                        onChange={(e) => updateRow(index, { quantity: e.target.value })}
                      />
                    </div>
                    <div className="col-span-3 space-y-1">
                      <Label className="text-[11px]">Unit Cost (৳)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={row.unit_cost}
                        onChange={(e) => updateRow(index, { unit_cost: e.target.value })}
                      />
                    </div>
                    <div className="col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-red-600"
                        disabled={rows.length <= 1}
                        onClick={() => removeRow(index)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="pur-note">Note (Optional)</Label>
              <Textarea
                id="pur-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Supplier invoice number or delivery notes"
              />
            </div>

            <div className="flex items-center justify-between rounded-lg bg-slate-100 px-4 py-3 text-sm font-semibold">
              <span>Estimated Total Cost</span>
              <span className="text-base text-emerald-700">{formatCurrency(draftTotal)}</span>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Purchase & Update Stock'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Purchase Detail Modal */}
      <Dialog open={Boolean(detailPurchase)} onOpenChange={(open) => !open && setDetailPurchase(null)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Purchase {detailPurchase?.purchase_number}</DialogTitle>
            <DialogDescription>
              Supplier: {detailPurchase?.supplier?.name} · Date: {formatDate(detailPurchase?.purchase_date)}
            </DialogDescription>
          </DialogHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit Cost</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(detailPurchase?.items ?? []).map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.product_name}</TableCell>
                  <TableCell className="text-right">{formatQuantity(item.quantity)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(item.unit_cost)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(item.line_total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-bold">
            <span>Total Cost</span>
            <span>{formatCurrency(detailPurchase?.total_cost ?? 0)}</span>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
