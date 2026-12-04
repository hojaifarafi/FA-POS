import { AlertTriangle, ImagePlus, Package, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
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
import { useAuth } from '@/context/AuthContext'
import { api, getErrorMessage } from '@/lib/api'
import { formatCurrency, formatQuantity } from '@/lib/utils'
import type { Category, PaginatedResponse, Product } from '@/types/pos'

interface ProductFormState {
  category_id: string
  name: string
  sku: string
  purchase_price: string
  selling_price: string
  stock: string
  low_stock_threshold: string
  unit: string
  is_active: boolean
}

const INITIAL_FORM: ProductFormState = {
  category_id: '',
  name: '',
  sku: '',
  purchase_price: '',
  selling_price: '',
  stock: '0',
  low_stock_threshold: '10',
  unit: 'pcs',
  is_active: true,
}

export function ProductsPage() {
  const { isAdmin } = useAuth()
  const [searchParams] = useSearchParams()

  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [page, setPage] = useState(1)
  const [lastPage, setLastPage] = useState(1)
  const [total, setTotal] = useState(0)

  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(() => searchParams.get('low_stock') === '1')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [form, setForm] = useState<ProductFormState>(INITIAL_FORM)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const loadProducts = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get<PaginatedResponse<Product>>('/products', {
        params: {
          page,
          per_page: 15,
          search: search.trim() || undefined,
          category_id: categoryFilter || undefined,
          low_stock: lowStockOnly ? 1 : undefined,
        },
      })
      setProducts(res.data.data)
      setLastPage(res.data.meta?.last_page ?? 1)
      setTotal(res.data.meta?.total ?? res.data.data.length)
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load products.'))
    } finally {
      setLoading(false)
    }
  }, [page, search, categoryFilter, lowStockOnly])

  useEffect(() => {
    api.get<{ data: Category[] }>('/categories').then((res) => setCategories(res.data.data))
  }, [])

  useEffect(() => {
    void loadProducts()
  }, [loadProducts])

  const openCreateModal = () => {
    setEditing(null)
    setForm({
      ...INITIAL_FORM,
      category_id: categories[0] ? String(categories[0].id) : '',
    })
    setImageFile(null)
    setImagePreview(null)
    setRemoveImage(false)
    setFormError(null)
    setModalOpen(true)
  }

  const openEditModal = (product: Product) => {
    setEditing(product)
    setForm({
      category_id: String(product.category_id),
      name: product.name,
      sku: product.sku,
      purchase_price: String(product.purchase_price),
      selling_price: String(product.selling_price),
      stock: String(product.stock),
      low_stock_threshold: String(product.low_stock_threshold),
      unit: product.unit,
      is_active: product.is_active,
    })
    setImageFile(null)
    setImagePreview(product.image_url)
    setRemoveImage(false)
    setFormError(null)
    setModalOpen(true)
  }

  const handleImageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    setImageFile(file)
    setRemoveImage(false)
    if (file) {
      setImagePreview(URL.createObjectURL(file))
    }
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setFormError(null)
    setSaving(true)

    try {
      const payload = new FormData()
      payload.append('category_id', form.category_id)
      payload.append('name', form.name)
      payload.append('sku', form.sku)
      payload.append('purchase_price', form.purchase_price)
      payload.append('selling_price', form.selling_price)
      payload.append('low_stock_threshold', form.low_stock_threshold)
      payload.append('unit', form.unit)
      payload.append('is_active', form.is_active ? '1' : '0')

      if (!editing) {
        payload.append('stock', form.stock || '0')
      }
      if (imageFile) {
        payload.append('image', imageFile)
      }
      if (editing && removeImage) {
        payload.append('remove_image', '1')
      }

      if (editing) {
        payload.append('_method', 'PUT')
        await api.post(`/products/${editing.id}`, payload)
      } else {
        await api.post('/products', payload)
      }

      setModalOpen(false)
      await loadProducts()
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not save product.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (product: Product) => {
    if (!window.confirm(`Delete "${product.name}"?`)) return
    try {
      await api.delete(`/products/${product.id}`)
      await loadProducts()
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete product.'))
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Products</h1>
          <p className="text-sm text-slate-500">Manage supermarket catalog, pricing, and low-stock thresholds</p>
        </div>
        {isAdmin && (
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        )}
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
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>
          </div>
          <Button
            type="button"
            variant={lowStockOnly ? 'default' : 'outline'}
            onClick={() => {
              setLowStockOnly((prev) => !prev)
              setPage(1)
            }}
          >
            <AlertTriangle className="h-4 w-4" />
            Low Stock Only
          </Button>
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
              <TableHead>Product</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Purchase</TableHead>
              <TableHead className="text-right">Selling</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead>Status</TableHead>
              {isAdmin && <TableHead className="text-right">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 8 : 7} className="py-10 text-center text-slate-500">
                  Loading products...
                </TableCell>
              </TableRow>
            ) : products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 8 : 7} className="py-10 text-center text-slate-500">
                  No products match your filter.
                </TableCell>
              </TableRow>
            ) : (
              products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package className="h-5 w-5 text-slate-400" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-slate-900">{product.name}</p>
                        <p className="text-xs text-slate-400">Unit: {product.unit}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{product.sku}</TableCell>
                  <TableCell>{product.category?.name ?? '—'}</TableCell>
                  <TableCell className="text-right">{formatCurrency(product.purchase_price)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(product.selling_price)}</TableCell>
                  <TableCell className="text-right">
                    <Badge variant={product.stock <= 0 ? 'destructive' : product.is_low_stock ? 'warning' : 'secondary'}>
                      {formatQuantity(product.stock)} {product.unit}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={product.is_active ? 'default' : 'secondary'}>
                      {product.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </TableCell>
                  {isAdmin && (
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEditModal(product)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => handleDelete(product)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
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

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Product' : 'Add Product'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'Update product pricing, category, or image. Adjust stock via Inventory or Purchases.'
                : 'Create a new product in the supermarket catalog.'}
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
                <Label htmlFor="prod-name">Product Name</Label>
                <Input
                  id="prod-name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-sku">SKU / Barcode</Label>
                <Input
                  id="prod-sku"
                  required
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-cat">Category</Label>
                <Select
                  id="prod-cat"
                  required
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                >
                  <option value="">Select category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-unit">Unit</Label>
                <Select
                  id="prod-unit"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                >
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="liter">liter</option>
                  <option value="pack">pack</option>
                  <option value="box">box</option>
                  <option value="dozen">dozen</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-purchase">Purchase Price (৳)</Label>
                <Input
                  id="prod-purchase"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.purchase_price}
                  onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-selling">Selling Price (৳)</Label>
                <Input
                  id="prod-selling"
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={form.selling_price}
                  onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                />
              </div>
              {!editing && (
                <div className="space-y-1.5">
                  <Label htmlFor="prod-stock">Opening Stock</Label>
                  <Input
                    id="prod-stock"
                    type="number"
                    step="0.001"
                    min="0"
                    value={form.stock}
                    onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="prod-threshold">Low-Stock Alert Threshold</Label>
                <Input
                  id="prod-threshold"
                  type="number"
                  step="0.001"
                  min="0"
                  value={form.low_stock_threshold}
                  onChange={(e) => setForm({ ...form, low_stock_threshold: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Product Image</Label>
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <Input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageChange}
                    className="max-w-xs"
                  />
                  {editing && imagePreview && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setImageFile(null)
                        setImagePreview(null)
                        setRemoveImage(true)
                      }}
                    >
                      Remove image
                    </Button>
                  )}
                </div>
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              Active and visible in POS register
            </label>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Update Product' : 'Create Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
