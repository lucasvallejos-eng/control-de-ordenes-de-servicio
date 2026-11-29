import { useState, useEffect } from 'react'
import { type User, type Order, type Product, type Company } from './data/mock'
import Login from './components/Login'
import Layout, { type Page } from './components/Layout'
import OrdersList from './components/OrdersList'
import OrderForm from './components/OrderForm'
import ProductCatalog from './components/ProductCatalog'
import AuditLog from './components/AuditLog'
import AdminManagement from './components/AdminManagement'
import SuperAdminConfiguration from './components/SuperAdminConfiguration'
import Dashboard from './components/Dashboard'
import Control from './components/Control'
import { AppSkeleton, ErrorState, type ToastKind } from './components/Feedback'
import { isTabletLandscape } from './utils/device'

const configuredSessionMinutes = Number(import.meta.env.VITE_SESSION_TIMEOUT_MINUTES || 30)
const sessionTimeoutMinutes = Number.isFinite(configuredSessionMinutes) && configuredSessionMinutes > 0
  ? configuredSessionMinutes
  : 30
const SESSION_TIMEOUT_MS = sessionTimeoutMinutes * 60 * 1000
type DataState = 'idle' | 'loading' | 'ready' | 'error'
type ToastState = { message: string; kind: ToastKind } | null

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [page, setPage] = useState<Page>('welcome')
  const [orders, setOrders] = useState<Order[]>([])
  const [finalizedOrders, setFinalizedOrders] = useState<Order[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)
  const [toast, setToast] = useState<ToastState>(null)
  const [dataState, setDataState] = useState<DataState>('idle')
  const [companies, setCompanies] = useState<Company[]>([])
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | null>(null)

  useEffect(() => {
    const updateDeviceClass = () => {
      document.documentElement.classList.toggle('tablet-landscape', isTabletLandscape())
    }

    updateDeviceClass()
    window.addEventListener('resize', updateDeviceClass)
    window.addEventListener('orientationchange', updateDeviceClass)
    return () => {
      window.removeEventListener('resize', updateDeviceClass)
      window.removeEventListener('orientationchange', updateDeviceClass)
      document.documentElement.classList.remove('tablet-landscape')
    }
  }, [])

  function showToast(message: string, kind: ToastKind = 'success') {
    setToast({ message, kind })
  }

  useEffect(() => {
    if (!toast) return
    const timeout = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timeout)
  }, [toast])

  // Carga inicial y reactiva desde la base de datos de Django
  async function cargarProductos() {
    try {
      const res = await fetch('/database/api/productos/')
      if (res.ok) {
        const data = await res.json()
        setProducts(data)
        return
      }
      throw new Error()
    } catch {
      showToast('No se pudo cargar el catálogo', 'error')
    }
  }

  async function cargarOrdenes(companyId = selectedCompanyId) {
    try {
      const suffix = companyId ? `?empresaId=${companyId}` : ''
      const res = await fetch(`/database/api/ordenes/${suffix}`)
      if (!res.ok) throw new Error('No se pudieron cargar las órdenes')
      setOrders(await res.json())
    } catch {
      showToast('No se pudieron cargar las órdenes', 'error')
    }
  }

  async function cargarFinalizados(companyId = selectedCompanyId) {
    try {
      const res = await fetch(`/database/api/finalizados/?empresaId=${companyId ?? ''}`)
      if (!res.ok) throw new Error()
      setFinalizedOrders(await res.json())
    } catch {
      showToast('No se pudieron cargar las órdenes finalizadas', 'error')
    }
  }

  async function hydrateApp(currentUser: User) {
    setDataState('loading')
    const firstCompanyId = currentUser.role === 'visitante' ? currentUser.empresas?.[0]?.id ?? null : null
    try {
      const ordersSuffix = firstCompanyId ? `?empresaId=${firstCompanyId}` : ''
      const [companiesResponse, productsResponse, ordersResponse, finalizedResponse] = await Promise.all([
        fetch('/database/api/empresas/'),
        fetch('/database/api/productos/'),
        fetch(`/database/api/ordenes/${ordersSuffix}`),
        fetch(`/database/api/finalizados/?empresaId=${firstCompanyId ?? ''}`),
      ])
      if (![companiesResponse, productsResponse, ordersResponse, finalizedResponse].every(response => response.ok)) {
        throw new Error('Una o más secciones no pudieron cargarse')
      }
      const [loadedCompanies, loadedProducts, loadedOrders, loadedFinalized] = await Promise.all([
        companiesResponse.json(), productsResponse.json(), ordersResponse.json(), finalizedResponse.json(),
      ])
      setCompanies(loadedCompanies)
      setProducts(loadedProducts)
      setOrders(loadedOrders)
      setFinalizedOrders(loadedFinalized)
      setSelectedCompanyId(firstCompanyId)
      setDataState('ready')
    } catch {
      setDataState('error')
    }
  }

  useEffect(() => {
    fetch('/database/api/auth/sesion/').then(async response => {
      if (!response.ok) return
      const data = await response.json()
      setUser(data.user)
      setPage('control')
      void hydrateApp(data.user)
    }).catch(() => undefined)
  }, [])

  function handleLogin(u: User) {
    setUser(u)
    setPage('control')
    void hydrateApp(u)
  }

  async function handleLogout() {
    await fetch('/database/api/auth/logout/', { method: 'POST' }).catch(() => undefined)
    setUser(null)
    setDataState('idle')
    setPage('welcome')
    setEditingOrder(null)
  }

  useEffect(() => {
    if (!user) return

    let timeout: ReturnType<typeof setTimeout>
    const resetInactivityTimer = () => {
      clearTimeout(timeout)
      timeout = setTimeout(() => {
        void handleLogout()
      }, SESSION_TIMEOUT_MS)
    }
    const activityEvents = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click']

    activityEvents.forEach(event => window.addEventListener(event, resetInactivityTimer, { passive: true }))
    resetInactivityTimer()

    return () => {
      clearTimeout(timeout)
      activityEvents.forEach(event => window.removeEventListener(event, resetInactivityTimer))
    }
  }, [user])

  function handleNavigate(p: Page) {
    setPage(p)
    setEditingOrder(null)
    if (p === 'products' || p === 'new_order') {
      cargarProductos()
    }
  }

  function handleCompanyChange(companyId: number | null) {
    setSelectedCompanyId(companyId)
    cargarOrdenes(companyId)
    cargarFinalizados(companyId)
  }

  function handleEditOrder(o: Order) {
    setEditingOrder(o)
    setPage('new_order')
  }

  async function handleSaveOrder(data: Omit<Order, 'id'>) {
    const res = await fetch(editingOrder ? `/database/api/ordenes/${editingOrder.id}/` : '/database/api/ordenes/', {
      method: editingOrder ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (!res.ok) {
      const detail = await res.json().catch(() => ({}))
      throw new Error(detail.error || 'No se pudo guardar la orden')
    }
    const saved: Order = await res.json()
    setOrders(prev => editingOrder
      ? prev.map(order => order.id === saved.id ? saved : order)
      : [...prev, saved])
    cargarFinalizados()
    showToast(editingOrder ? `Orden ${saved.nroOTV} actualizada correctamente` : `Orden ${saved.nroOTV} ingresada correctamente`)
    setEditingOrder(null)
    setPage('orders')
    return saved
  }

  async function handleOrderUpdated(updated: Order) {
    const res = await fetch(`/database/api/ordenes/${updated.id}/`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updated),
    })
    if (!res.ok) throw new Error('No se pudo actualizar la orden')
    const saved: Order = await res.json()
    setOrders(prev => prev.map(o => o.id === saved.id ? saved : o))
    cargarFinalizados()
    showToast('Estado actualizado correctamente')
  }

  async function handleDeleteOrder(order: Order) {
    const response = await fetch(`/database/api/ordenes/${order.id}/`, { method: 'DELETE' })
    if (!response.ok) {
      const detail = await response.json().catch(() => ({}))
      throw new Error(detail.error || 'No se pudo eliminar la orden')
    }
    setOrders(current => current.filter(item => item.id !== order.id))
    setFinalizedOrders(current => current.filter(item => item.id !== order.id))
    showToast(`Orden ${order.nroOTV} eliminada; el número quedó reservado`)
  }

  // 1. Guardar / Crear producto con persistencia en Base de Datos Django
  async function handleAddProduct(data: Omit<Product, 'id'>) {
    try {
      const res = await fetch('/database/api/productos/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (res.ok) {
        const nuevo = await res.json()
        setProducts(prev => [...prev, nuevo])
        showToast('Producto agregado correctamente')
        return
      }
      throw new Error()
    } catch {
      showToast('No se pudo guardar el producto', 'error')
    }
  }

  // 2. Modificar producto con persistencia en Base de Datos Django
  async function handleUpdateProduct(p: Product) {
    try {
      const res = await fetch(`/database/api/productos/${p.id}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(p),
      })
      if (res.ok) {
        const actualizado = await res.json()
        setProducts(prev => prev.map(x => x.id === p.id ? actualizado : x))
        showToast('Producto actualizado correctamente')
        return
      }
      throw new Error()
    } catch {
      showToast('No se pudo actualizar el producto', 'error')
    }
  }

  // 3. Eliminar producto con persistencia en Base de Datos Django
  async function handleToggleProduct(id: number) {
    try {
      const res = await fetch(`/database/api/productos/${id}/eliminar/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }
      })
      if (res.ok) {
        setProducts(prev => prev.filter(p => p.id !== id))
        showToast('Producto eliminado')
        return
      }
      throw new Error()
    } catch {
      showToast('No se pudo eliminar el producto', 'error')
    }
  }

  if (!user) return <Login onLogin={handleLogin} />

  const canAdmin = user.role === 'superadmin'
  const auditPage = page === 'audit' && !['superadmin', 'admin_empresa_x', 'admin'].includes(user.role) ? 'welcome' : page
  const resolvedPage = auditPage === 'products' && !['superadmin', 'admin_empresa_x', 'admin'].includes(user.role) ? 'welcome' : auditPage
  const securedPage = (resolvedPage === 'admin' || resolvedPage === 'configuration') && !canAdmin ? 'welcome' : resolvedPage


  if (dataState === 'loading' || dataState === 'idle') {
    return (
      <Layout user={user} page="welcome" companies={[]} selectedCompanyId={null} onCompanyChange={() => undefined} onNavigate={() => undefined} onLogout={handleLogout}>
        <AppSkeleton />
      </Layout>
    )
  }

  if (dataState === 'error') {
    return (
      <Layout user={user} page="welcome" companies={[]} selectedCompanyId={null} onCompanyChange={() => undefined} onNavigate={() => undefined} onLogout={handleLogout}>
        <div className="min-h-full flex items-center justify-center p-5">
          <ErrorState
            title="No pudimos cargar la aplicación"
            description="La sesión está iniciada, pero faltan datos necesarios. Revisa la conexión e inténtalo nuevamente."
            onAction={() => void hydrateApp(user)}
          />
        </div>
      </Layout>
    )
  }

  return (
    <Layout user={user} page={securedPage} companies={companies} selectedCompanyId={selectedCompanyId} onCompanyChange={handleCompanyChange} onNavigate={handleNavigate} onLogout={handleLogout}>
      {canAdmin && ['audit', 'admin'].includes(securedPage) && (
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => handleNavigate('configuration')}
            aria-label="Volver a Configuración"
            title="Volver a Configuración"
            className="flex h-10 w-10 items-center justify-center rounded-full border bg-white text-[#1E3A5F] shadow-xs transition hover:bg-[#F0EDE8]"
            style={{ borderColor: '#E8E4DC' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        </div>
      )}
      {/* Global toast */}
      {toast && (
        <div role="status" aria-live="polite" className="fixed top-4 left-4 right-4 sm:top-6 sm:left-auto sm:right-6 sm:max-w-md z-[70] px-5 py-3.5 rounded-xl text-base font-semibold shadow-xl border border-white/20"
          style={{ background: toast.kind === 'error' ? '#B91C1C' : toast.kind === 'info' ? '#5A3A1E' : '#166534', color: 'white', fontFamily: 'Outfit, sans-serif' }}>
          {toast.kind === 'error' ? '!' : toast.kind === 'info' ? 'i' : '✓'} {toast.message}
        </div>
      )}

      {securedPage === 'welcome' && <Dashboard user={user} orders={orders} />}

      {securedPage === 'control' && (
        <Control
          orders={orders}
          finalizedOrders={finalizedOrders}
          companies={companies}
          selectedCompanyId={selectedCompanyId}
          onCompanyChange={handleCompanyChange}
          user={user}
          onEdit={handleEditOrder}
          onOrderUpdated={handleOrderUpdated}
          onDelete={handleDeleteOrder}
        />
      )}

      {securedPage === 'orders' && (
        <OrdersList
          orders={orders}
          user={user}
          onEdit={handleEditOrder}
          onOrderUpdated={handleOrderUpdated}
          onDelete={handleDeleteOrder}
          defaultCompanyFilter=''
        />
      )}

      {securedPage === 'new_order' && (
        <OrderForm
          order={editingOrder ?? undefined}
          products={products}
          existingOrders={orders}
          companies={companies}
          onSave={handleSaveOrder}
          onCancel={() => { setEditingOrder(null); setPage('orders') }}
        />
      )}

      {securedPage === 'products' && (
        <ProductCatalog
          products={products}
          companies={companies}
          onAdd={handleAddProduct}
          onUpdate={handleUpdateProduct}
          onToggle={handleToggleProduct}
        />
      )}

      {securedPage === 'audit' && <AuditLog />}
      {securedPage === 'admin' && <AdminManagement onToast={showToast} />}
      {securedPage === 'configuration' && <SuperAdminConfiguration onNavigate={handleNavigate} />}
    </Layout>
  )
}
