import { Ban, Eye, RotateCcw, Search } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PaginationControls } from '@/components/common/PaginationControls'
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'
import { api, getErrorMessage } from '@/lib/api'
import { formatCurrency, formatDateTime } from '@/lib/utils'
import type { PaginatedResponse, Sale } from '@/types/pos'

export function SalesPage() {
  const { isAdmin } = useAuth()
  const [sales, setSales] = useState<Sale[]>([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)
  const [invoiceOpen, setInvoiceOpen] = useState(false)

  const [actionSale, setActionSale] = useState<Sale | null>(null)
  const [actionType, setActionType] = useState<'return' | 'cancel'>('return')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const loadSales = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get<PaginatedResponse<Sale>>('/sales', {
        params: {
          page,
          per_page: 20,
          search: search.trim() || undefined,
          status: statusFilter || undefined,
          payment_method: paymentFilter || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        },
      })
      setSales(res.data.data)
      setLastPage(res.data.meta?.last_page ?? 1)
      setTotal(res.data.meta?.total ?? res.data.data.length)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load sales history.'))
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter, paymentFilter, dateFrom, dateTo])

  useEffect(() => {
    void loadSales()
  }, [loadSales])

  const openInvoice = async (saleId: number) => {
    try {
      const res = await api.get<{ data: Sale }>(`/sales/${saleId}`)
      setSelectedSale(res.data.data)
      setInvoiceOpen(true)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load invoice details.'))
    }
  }

  const openActionModal = (sale: Sale, type: 'return' | 'cancel') => {
    setActionSale(sale)
    setActionType(type)
    setReason('')
    setActionError(null)
  }

  const handleTransition = async (e: FormEvent) => {
    e.preventDefault()
    if (!actionSale) return
    setSubmitting(true)
    setActionError(null)
    try {
      await api.post(`/sales/${actionSale.id}/${actionType}`, {
        reason: reason.trim() || null,
      })
      setActionSale(null)
      await loadSales()
    } catch (err) {
      setActionError(getErrorMessage(err, 'Failed to update sale status.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sales &amp; Invoices</h1>
        <p className="text-sm text-slate-500">View transaction history, print invoices, and handle returns or cancellations</p>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Invoice # or customer name/phone..."
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="returned">Returned</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <Select
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value)
              setPage(1)
            }}
          >
            <option value="">All Payments</option>
            <option value="cash">Cash</option>
            <option value="bkash">bKash</option>
            <option value="nagad">Nagad</option>
          </Select>
          <div className="flex gap-2">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value)
                setPage(1)
              }}
              title="From date"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value)
                setPage(1)
              }}
              title="To date"
            />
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
              <TableHead>Invoice #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Cashier</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                  Loading sales...
                </TableCell>
              </TableRow>
            ) : sales.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-slate-500">
                  No sales transactions match your filters.
                </TableCell>
              </TableRow>
            ) : (
              sales.map((sale) => (
                <TableRow key={sale.id}>
                  <TableCell className="font-medium text-emerald-700">{sale.invoice_number}</TableCell>
                  <TableCell className="text-xs text-slate-500">{formatDateTime(sale.created_at)}</TableCell>
                  <TableCell>{sale.customer ? sale.customer.name : 'Walk-in Customer'}</TableCell>
                  <TableCell>{sale.cashier?.name ?? '—'}</TableCell>
                  <TableCell className="uppercase">{sale.payment_method}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        sale.status === 'completed'
                          ? 'default'
                          : sale.status === 'returned'
                            ? 'warning'
                            : 'destructive'
                      }
                      className="capitalize"
                    >
                      {sale.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(sale.total)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openInvoice(sale.id)}>
                        <Eye className="h-4 w-4" />
                        Invoice
                      </Button>
                      {isAdmin && sale.status === 'completed' && (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-amber-700 hover:text-amber-800"
                            onClick={() => openActionModal(sale, 'return')}
                          >
                            <RotateCcw className="h-4 w-4" />
                            Return
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700"
                            onClick={() => openActionModal(sale, 'cancel')}
                          >
                            <Ban className="h-4 w-4" />
                            Cancel
                          </Button>
                        </>
                      )}
                    </div>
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

      <Dialog open={Boolean(actionSale)} onOpenChange={(open) => !open && setActionSale(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="capitalize">
              {actionType} Sale {actionSale?.invoice_number}
            </DialogTitle>
            <DialogDescription>
              This will restore all item quantities from this invoice back into product stock.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleTransition} className="space-y-4">
            {actionError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {actionError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="sale-reason">Reason (Optional)</Label>
              <Textarea
                id="sale-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe reason for return or cancellation"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setActionSale(null)}>
                Close
              </Button>
              <Button
                type="submit"
                variant={actionType === 'cancel' ? 'destructive' : 'default'}
                disabled={submitting}
              >
                {submitting ? 'Processing...' : `Confirm ${actionType === 'return' ? 'Return' : 'Cancellation'}`}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <InvoiceModal sale={selectedSale} open={invoiceOpen} onOpenChange={setInvoiceOpen} />
    </div>
  )
}
