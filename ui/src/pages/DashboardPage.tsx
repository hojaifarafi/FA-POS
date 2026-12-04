import { AlertTriangle, DollarSign, Package, ShoppingBag, TrendingUp, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { InvoiceModal } from '@/components/pos/InvoiceModal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, getErrorMessage } from '@/lib/api'
import { formatCurrency, formatDateTime, formatQuantity } from '@/lib/utils'
import type { DashboardData, Sale } from '@/types/pos'

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)
  const [invoiceOpen, setInvoiceOpen] = useState(false)

  useEffect(() => {
    api
      .get<DashboardData>('/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(getErrorMessage(err, 'Failed to load dashboard.')))
      .finally(() => setLoading(false))
  }, [])

  const openSaleInvoice = async (saleId: number) => {
    try {
      const res = await api.get<{ data: Sale }>(`/sales/${saleId}`)
      setSelectedSale(res.data.data)
      setInvoiceOpen(true)
    } catch {
      // Ignore transient invoice fetch error
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading dashboard metrics...</div>
  }

  if (error || !data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error ?? 'Could not load dashboard.'}
      </div>
    )
  }

  const maxTrendRevenue = Math.max(...data.daily_trend.map((d) => d.revenue), 1)

  const kpis = [
    {
      label: "Today's Revenue",
      value: formatCurrency(data.summary.today_revenue),
      sub: `${data.summary.today_sales_count} completed sale(s)`,
      icon: DollarSign,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: "Today's Est. Profit",
      value: formatCurrency(data.summary.today_estimated_profit),
      sub: `Net after expenses: ${formatCurrency(data.summary.today_net_profit)}`,
      icon: TrendingUp,
      color: 'text-sky-600 bg-sky-50',
    },
    {
      label: "Today's Expenses",
      value: formatCurrency(data.summary.today_expenses),
      sub: 'Recorded store expenses',
      icon: Wallet,
      color: 'text-amber-600 bg-amber-50',
    },
    {
      label: 'Total Products',
      value: data.summary.total_products.toString(),
      sub: `${data.summary.low_stock_count} low-stock alert(s)`,
      icon: Package,
      color: data.summary.low_stock_count > 0 ? 'text-red-600 bg-red-50' : 'text-slate-600 bg-slate-100',
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Store Dashboard</h1>
          <p className="text-sm text-slate-500">Daily performance, profit overview, and stock alerts</p>
        </div>
        <Link to="/pos">
          <Button>
            <ShoppingBag className="h-4 w-4" />
            Open POS Register
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <Card key={kpi.label}>
              <CardContent className="flex items-start justify-between p-5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{kpi.label}</p>
                  <p className="mt-2 text-2xl font-bold text-slate-900">{kpi.value}</p>
                  <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
                </div>
                <div className={`rounded-lg p-2.5 ${kpi.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Last 7 Days Sales &amp; Profit</CardTitle>
            <CardDescription>Daily completed sales revenue vs estimated gross profit</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid h-56 grid-cols-7 items-end gap-3 pt-4">
              {data.daily_trend.map((day) => {
                const revenueHeight = Math.max(4, Math.round((day.revenue / maxTrendRevenue) * 100))
                const profitHeight = Math.max(2, Math.round((Math.max(0, day.profit) / maxTrendRevenue) * 100))
                return (
                  <div key={day.date} className="flex h-full flex-col items-center justify-end gap-1.5">
                    <div className="flex h-40 w-full items-end justify-center gap-1">
                      <div
                        title={`Revenue: ${formatCurrency(day.revenue)}`}
                        className="w-3.5 rounded-t bg-emerald-500 transition-all sm:w-5"
                        style={{ height: `${revenueHeight}%` }}
                      />
                      <div
                        title={`Est. Profit: ${formatCurrency(day.profit)}`}
                        className="w-3.5 rounded-t bg-sky-400 transition-all sm:w-5"
                        style={{ height: `${profitHeight}%` }}
                      />
                    </div>
                    <div className="text-center">
                      <p className="text-[11px] font-medium text-slate-700">{day.label}</p>
                      <p className="text-[10px] text-slate-400">{day.sales_count} bills</p>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 flex items-center gap-5 border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Revenue
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-sky-400" /> Estimated Profit
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Low-Stock Alerts
              </CardTitle>
              <CardDescription>Products at or below threshold</CardDescription>
            </div>
            <Link to="/products?low_stock=1" className="text-xs font-medium text-emerald-600 hover:underline">
              View all
            </Link>
          </CardHeader>
          <CardContent>
            {data.low_stock_products.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">All products are well stocked.</p>
            ) : (
              <div className="space-y-3">
                {data.low_stock_products.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded-lg border border-amber-200/70 bg-amber-50/50 px-3 py-2">
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.sku} · {item.category_name}
                      </p>
                    </div>
                    <Badge variant={item.stock <= 0 ? 'destructive' : 'warning'} className="shrink-0">
                      {formatQuantity(item.stock)} {item.unit}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Click an invoice to view or print</CardDescription>
          </div>
          <Link to="/sales" className="text-xs font-medium text-emerald-600 hover:underline">
            All sales
          </Link>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Cashier</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.recent_sales.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-slate-500">
                    No sales recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                data.recent_sales.map((sale) => (
                  <TableRow
                    key={sale.id}
                    className="cursor-pointer"
                    onClick={() => openSaleInvoice(sale.id)}
                  >
                    <TableCell className="font-medium text-emerald-700">{sale.invoice_number}</TableCell>
                    <TableCell>{sale.customer_name}</TableCell>
                    <TableCell>{sale.cashier_name ?? '—'}</TableCell>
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
                    <TableCell className="text-xs text-slate-500">{formatDateTime(sale.created_at)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <InvoiceModal sale={selectedSale} open={invoiceOpen} onOpenChange={setInvoiceOpen} />
    </div>
  )
}
