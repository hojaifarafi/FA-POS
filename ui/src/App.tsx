import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppLayout } from '@/components/layout/AppLayout'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { CategoriesPage } from '@/pages/CategoriesPage'
import { CustomersPage } from '@/pages/CustomersPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { ExpensesPage } from '@/pages/ExpensesPage'
import { InventoryPage } from '@/pages/InventoryPage'
import { LoginPage } from '@/pages/LoginPage'
import { PosPage } from '@/pages/PosPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { PurchasesPage } from '@/pages/PurchasesPage'
import { ReportsPage } from '@/pages/ReportsPage'
import { SalesPage } from '@/pages/SalesPage'
import { SuppliersPage } from '@/pages/SuppliersPage'
import { UsersPage } from '@/pages/UsersPage'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Checking session...
      </div>
    )
  }
  if (!user) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

function RequireAdmin({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth()
  if (!isAdmin) {
    return <Navigate to="/pos" replace />
  }
  return <>{children}</>
}

function DefaultRedirect() {
  const { isAdmin } = useAuth()
  return <Navigate to={isAdmin ? '/dashboard' : '/pos'} replace />
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route
            element={
              <RequireAuth>
                <AppLayout />
              </RequireAuth>
            }
          >
            <Route index element={<DefaultRedirect />} />
            <Route path="/pos" element={<PosPage />} />
            <Route path="/sales" element={<SalesPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/customers" element={<CustomersPage />} />

            <Route
              path="/dashboard"
              element={
                <RequireAdmin>
                  <DashboardPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/categories"
              element={
                <RequireAdmin>
                  <CategoriesPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/inventory"
              element={
                <RequireAdmin>
                  <InventoryPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/suppliers"
              element={
                <RequireAdmin>
                  <SuppliersPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/purchases"
              element={
                <RequireAdmin>
                  <PurchasesPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/expenses"
              element={
                <RequireAdmin>
                  <ExpensesPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/reports"
              element={
                <RequireAdmin>
                  <ReportsPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/users"
              element={
                <RequireAdmin>
                  <UsersPage />
                </RequireAdmin>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
