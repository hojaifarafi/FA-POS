import { useCallback, useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { api, getErrorMessage } from '@/lib/api'
import { formatCurrency, formatQuantity } from '@/lib/utils'
import type { ProfitExpenseReportData, SalesReportData } from '@/types/pos'

export function ReportsPage() {
  const [period, setPeriod] = useState<'daily' | 'monthly'>('daily')
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 29)
    return d.toISOString().slice(0, 10)
  })
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10))

  const [salesReport, setSalesReport] = useState<SalesReportData | null>(null)
  const [profitReport, setProfitReport] = useState<ProfitExpenseReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadReports = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = { period, date_from: dateFrom, date_to: dateTo }
      const [salesRes, profitRes] = await Promise.all([
        api.get<SalesReportData>('/reports/sales', { params }),
        api.get<ProfitExpenseReportData>('/reports/profit-expenses', { params }),
      ])
      setSalesReport(salesRes.data)
      setProfitReport(profitRes.data)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load reports.'))
    } finally {
      setLoading(false)
    }
  }, [period, dateFrom, dateTo])

  useEffect(() => {
    void loadReports()
  }, [loadReports])

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports &amp; Analytics</h1>
        <p className="text-sm text-slate-500">Daily and monthly sales, payment breakdown, expenses, and net profit</p>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label className="text-xs">Grouping Period</Label>
            <Select
              value={period}
              onChange={(e) => setPeriod(e.target.value as 'daily' | 'monthly')}
            >
              <option value="daily">Daily</option>
              <option value="monthly">Monthly</option>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">From Date</Label>
            <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">To Date</Label>
            <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
        </div>
      </Card>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading || !salesReport || !profitReport ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading reports...</div>
      ) : (
        <Tabs defaultValue="sales">
          <TabsList>
            <TabsTrigger value="sales">Sales Report</TabsTrigger>
            <TabsTrigger value="profit">Expense &amp; Profit Report</TabsTrigger>
          </TabsList>

          <TabsContent value="sales" className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase text-slate-500">Total Bills</p>
                  <p className="mt-2 text-2xl font-bold">{salesReport.totals.sales_count}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase text-slate-500">Total Revenue</p>
                  <p className="mt-2 text-2xl font-bold text-emerald-700">
                    {formatCurrency(salesReport.totals.revenue)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase text-slate-500">Total Discounts</p>
                  <p className="mt-2 text-2xl font-bold text-amber-700">
                    {formatCurrency(salesReport.totals.discount_amount)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase text-slate-500">Est. Gross Profit</p>
                  <p className="mt-2 text-2xl font-bold text-sky-700">
                    {formatCurrency(salesReport.totals.estimated_profit)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <Card className="lg:col-span-2 overflow-hidden">
                <CardHeader>
                  <CardTitle className="capitalize">{salesReport.period} Sales Breakdown</CardTitle>
                  <CardDescription>Completed invoices grouped by {salesReport.period === 'daily' ? 'day' : 'month'}</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Period</TableHead>
                        <TableHead className="text-right">Bills</TableHead>
                        <TableHead className="text-right">Discounts</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                        <TableHead className="text-right">Est. Profit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {salesReport.series.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="py-8 text-center text-slate-500">
                            No sales in selected date range.
                          </TableCell>
                        </TableRow>
                      ) : (
                        salesReport.series.map((row) => (
                          <TableRow key={row.period}>
                            <TableCell className="font-medium">{row.label}</TableCell>
                            <TableCell className="text-right">{row.sales_count}</TableCell>
                            <TableCell className="text-right">{formatCurrency(row.discount_amount)}</TableCell>
                            <TableCell className="text-right font-semibold">{formatCurrency(row.revenue)}</TableCell>
                            <TableCell className="text-right text-emerald-700 font-semibold">
                              {formatCurrency(row.estimated_profit)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Payment Methods</CardTitle>
                  <CardDescription>Cash, bKash, and Nagad totals</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {salesReport.payment_breakdown.map((pm) => (
                    <div
                      key={pm.payment_method}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5"
                    >
                      <div>
                        <p className="text-sm font-semibold uppercase text-slate-900">{pm.payment_method}</p>
                        <p className="text-xs text-slate-500">{pm.sales_count} transaction(s)</p>
                      </div>
                      <span className="font-bold text-slate-900">{formatCurrency(pm.total)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card className="overflow-hidden">
              <CardHeader>
                <CardTitle>Top Selling Products</CardTitle>
                <CardDescription>Best-performing items by revenue in selected period</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>SKU</TableHead>
                      <TableHead className="text-right">Qty Sold</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">Est. Profit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {salesReport.top_products.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="py-8 text-center text-slate-500">
                          No product sales data in this range.
                        </TableCell>
                      </TableRow>
                    ) : (
                      salesReport.top_products.map((prod) => (
                        <TableRow key={prod.product_id}>
                          <TableCell className="font-medium text-slate-900">{prod.product_name}</TableCell>
                          <TableCell className="font-mono text-xs">{prod.product_sku}</TableCell>
                          <TableCell className="text-right">
                            {formatQuantity(prod.quantity_sold)} {prod.unit}
                          </TableCell>
                          <TableCell className="text-right font-semibold">{formatCurrency(prod.revenue)}</TableCell>
                          <TableCell className="text-right font-semibold text-emerald-700">
                            {formatCurrency(prod.estimated_profit)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="profit" className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase text-slate-500">Revenue</p>
                  <p className="mt-2 text-2xl font-bold">{formatCurrency(profitReport.totals.revenue)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase text-slate-500">Gross Profit</p>
                  <p className="mt-2 text-2xl font-bold text-sky-700">
                    {formatCurrency(profitReport.totals.gross_profit)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase text-slate-500">Total Expenses</p>
                  <p className="mt-2 text-2xl font-bold text-red-600">
                    {formatCurrency(profitReport.totals.expenses)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-xs font-medium uppercase text-slate-500">Net Profit</p>
                  <p
                    className={`mt-2 text-2xl font-bold ${
                      profitReport.totals.net_profit >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {formatCurrency(profitReport.totals.net_profit)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <Card className="lg:col-span-2 overflow-hidden">
                <CardHeader>
                  <CardTitle className="capitalize">{profitReport.period} Profit &amp; Expense Summary</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Period</TableHead>
                        <TableHead className="text-right">Revenue</TableHead>
                        <TableHead className="text-right">Gross Profit</TableHead>
                        <TableHead className="text-right">Expenses</TableHead>
                        <TableHead className="text-right">Net Profit</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {profitReport.series.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={5} className="py-8 text-center text-slate-500">
                            No activity in selected date range.
                          </TableCell>
                        </TableRow>
                      ) : (
                        profitReport.series.map((row) => (
                          <TableRow key={row.period}>
                            <TableCell className="font-medium">{row.period}</TableCell>
                            <TableCell className="text-right">{formatCurrency(row.revenue)}</TableCell>
                            <TableCell className="text-right">{formatCurrency(row.gross_profit)}</TableCell>
                            <TableCell className="text-right text-red-600">{formatCurrency(row.expenses)}</TableCell>
                            <TableCell
                              className={`text-right font-semibold ${
                                row.net_profit >= 0 ? 'text-emerald-700' : 'text-red-600'
                              }`}
                            >
                              {formatCurrency(row.net_profit)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Expenses by Category</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {profitReport.expenses_by_category.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">No expenses in this period.</p>
                  ) : (
                    profitReport.expenses_by_category.map((cat) => (
                      <div
                        key={cat.category}
                        className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="capitalize">
                            {cat.category}
                          </Badge>
                          <span className="text-xs text-slate-500">{cat.count} entries</span>
                        </div>
                        <span className="font-semibold text-red-600">{formatCurrency(cat.total)}</span>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
