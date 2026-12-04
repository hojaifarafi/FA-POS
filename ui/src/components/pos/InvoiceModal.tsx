import { Printer } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatCurrency, formatDateTime, formatQuantity } from '@/lib/utils'
import type { Sale } from '@/types/pos'

interface InvoiceModalProps {
  sale: Sale | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function InvoiceModal({ sale, open, onOpenChange }: InvoiceModalProps) {
  if (!sale) return null

  const statusBadgeVariant =
    sale.status === 'completed' ? 'default' : sale.status === 'returned' ? 'warning' : 'destructive'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader className="no-print">
          <div className="flex items-center justify-between pr-6">
            <DialogTitle>Invoice {sale.invoice_number}</DialogTitle>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </Button>
          </div>
        </DialogHeader>

        <div id="printable-invoice" className="rounded-lg border border-slate-200 bg-white p-5 text-sm">
          <div className="border-b border-dashed border-slate-300 pb-4 text-center">
            <h2 className="text-lg font-bold tracking-tight text-slate-900">FA SUPERMARKET</h2>
            <p className="text-xs text-slate-500">Fresh Groceries &amp; Daily Essentials</p>
            <p className="mt-1 text-xs font-medium text-slate-700">Invoice #{sale.invoice_number}</p>
            <div className="mt-2 flex justify-center">
              <Badge variant={statusBadgeVariant} className="capitalize">
                {sale.status}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 border-b border-dashed border-slate-300 py-3 text-xs">
            <div>
              <p className="text-slate-500">Date</p>
              <p className="font-medium text-slate-900">{formatDateTime(sale.created_at)}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">Cashier</p>
              <p className="font-medium text-slate-900">{sale.cashier?.name ?? 'Staff'}</p>
            </div>
            <div>
              <p className="text-slate-500">Customer</p>
              <p className="font-medium text-slate-900">
                {sale.customer ? `${sale.customer.name} (${sale.customer.phone})` : 'Walk-in Customer'}
              </p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">Payment</p>
              <p className="font-medium uppercase text-slate-900">
                {sale.payment_method}
                {sale.payment_reference ? ` · ${sale.payment_reference}` : ''}
              </p>
            </div>
          </div>

          <table className="my-3 w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 text-left font-medium">Item</th>
                <th className="py-2 text-right font-medium">Qty</th>
                <th className="py-2 text-right font-medium">Price</th>
                <th className="py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody>
              {(sale.items ?? []).map((item) => (
                <tr key={item.id} className="border-b border-slate-100">
                  <td className="py-2 pr-2">
                    <p className="font-medium text-slate-900">{item.product_name}</p>
                    <p className="text-[11px] text-slate-400">{item.product_sku}</p>
                  </td>
                  <td className="py-2 text-right text-slate-700">
                    {formatQuantity(item.quantity)} {item.unit}
                  </td>
                  <td className="py-2 text-right text-slate-700">{formatCurrency(item.unit_price)}</td>
                  <td className="py-2 text-right font-medium text-slate-900">
                    {formatCurrency(item.line_total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="space-y-1.5 border-t border-dashed border-slate-300 pt-3 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(sale.subtotal)}</span>
            </div>
            {sale.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>
                  Discount (
                  {sale.discount_type === 'percentage'
                    ? `${sale.discount_value}%`
                    : formatCurrency(sale.discount_value)}
                  )
                </span>
                <span>-{formatCurrency(sale.discount_amount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
              <span>Total</span>
              <span>{formatCurrency(sale.total)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Paid</span>
              <span>{formatCurrency(sale.paid_amount)}</span>
            </div>
            {sale.change_amount > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Change Returned</span>
                <span>{formatCurrency(sale.change_amount)}</span>
              </div>
            )}
          </div>

          {sale.status_reason && (
            <div className="mt-3 rounded-md bg-slate-50 p-2 text-xs text-slate-600">
              <span className="font-medium capitalize">{sale.status} note:</span> {sale.status_reason}
            </div>
          )}

          <p className="mt-4 border-t border-dashed border-slate-300 pt-3 text-center text-[11px] text-slate-500">
            Thank you for shopping with FA Supermarket!
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
