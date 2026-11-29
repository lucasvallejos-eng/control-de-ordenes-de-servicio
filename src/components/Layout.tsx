import { useEffect, useState, type ReactNode } from 'react'
import { ROLE_LABELS, type Company, type Role, type User } from '../data/mock'

export type Page = 'welcome' | 'control' | 'orders' | 'new_order' | 'products' | 'audit' | 'admin' | 'configuration'

interface Props {
  user: User
  page: Page
  onNavigate: (p: Page) => void
  onLogout: () => void
  companies: Company[]
  selectedCompanyId: number | null
  onCompanyChange: (id: number | null) => void
  children: ReactNode
}

const ROLE_ACCENT: Record<Role, string> = {
  superadmin: '#1E3A5F',
  admin: '#1E3A5F',
  visitante: '#5A3A1E',
  admin_empresa_x: '#1E3A5F',
  tecnico: '#5A3A1E',
}

export default function Layout({ user, page, onNavigate, onLogout, companies, selectedCompanyId, onCompanyChange, children }: Props) {
  const accent = ROLE_ACCENT[user.role] || '#1E3A5F'
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => setMobileOpen(false), [page])

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 767px)')
    const expandForMobile = () => { if (mobileQuery.matches) setCollapsed(false) }
    expandForMobile()
    mobileQuery.addEventListener('change', expandForMobile)
    return () => mobileQuery.removeEventListener('change', expandForMobile)
  }, [])

  const navItem = (label: string, target: Page, show = true) => {
    if (!show) return null
    const active = page === target
    return (
      <button
        key={target}
        onClick={() => { onNavigate(target); setMobileOpen(false) }}
        title={collapsed ? label : undefined}
        className={`w-full flex items-center ${
          collapsed ? 'justify-center px-2 py-3.5' : 'gap-3.5 px-4 py-3'
        } rounded-xl text-base font-medium cursor-pointer relative group transition-all duration-200 transform hover:scale-[1.03] active:scale-[0.98] shadow-2xs hover:shadow-xs`}
        style={{
          background: active ? accent : 'transparent',
          color: active ? 'white' : '#5A5248',
          fontWeight: active ? 600 : 500,
        }}
        onMouseEnter={e => {
          if (!active) (e.currentTarget as HTMLElement).style.background = '#F0EDE8'
        }}
        onMouseLeave={e => {
          if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent'
        }}
      >
        <NavIcon page={target} active={active} />
        {!collapsed && <span className="truncate">{label}</span>}

      </button>
    )
  }

  const canSeeProducts = ['superadmin', 'admin', 'admin_empresa_x'].includes(user.role)
  const canCreateOrder = ['superadmin', 'admin', 'admin_empresa_x', 'tecnico'].includes(user.role)
  const canSeeAudit = ['superadmin', 'admin', 'admin_empresa_x'].includes(user.role)

  return (
    <div className="flex h-[100svh] w-full overflow-hidden" style={{ background: '#F5F3EF' }}>
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-black/35 md:hidden"
          aria-label="Cerrar menú"
          onClick={() => setMobileOpen(false)}
        />
      )}
      {/* Sidebar con transición suave de ancho (Expandido: w-72 | Colapsado: w-20) */}
      <aside
        data-collapsed={collapsed}
        data-mobile-open={mobileOpen}
        className="app-sidebar h-full flex-shrink-0 flex flex-col border-r shadow-xs select-none transition-all duration-300 ease-in-out relative"
        style={{ background: 'white', borderColor: '#E8E4DC' }}
      >
        {/* Brand / Logo con animación interactiva */}
        <div
          className={`px-4 py-6 border-b flex-shrink-0 cursor-pointer flex items-center transition-all duration-200 group ${
            collapsed ? 'justify-center' : 'gap-3.5 px-6'
          }`}
          style={{ borderColor: '#E8E4DC' }}
          onClick={() => { onNavigate('welcome'); setMobileOpen(false) }}
          title="Ir al inicio"
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-xs transition-transform duration-200 group-hover:scale-105"
            style={{ background: accent }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="5" width="20" height="14" rx="2" stroke="white" strokeWidth="2.2" />
              <circle cx="12" cy="12" r="2.5" fill="white" />
            </svg>
          </div>
          {!collapsed && (
            <div className="overflow-hidden transition-opacity duration-200">
              <span className="font-bold text-lg leading-tight block truncate group-hover:text-[#1E3A5F] transition-colors" style={{ color: '#1A1410' }}>
                Empresa X
              </span>
              <span className="text-xs uppercase tracking-wider font-semibold opacity-70 block truncate" style={{ color: '#6B6057' }}>
                Gestión Integral
              </span>
            </div>
          )}
          <button
            type="button"
            className="ml-auto md:hidden w-10 h-10 rounded-xl flex items-center justify-center text-2xl text-[#5A5248] hover:bg-[#F0EDE8]"
            onClick={event => { event.stopPropagation(); setMobileOpen(false) }}
            aria-label="Cerrar menú"
          >
            ×
          </button>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(value => !value)}
          title={collapsed ? 'Expandir menú' : 'Minimizar menú'}
          className="hidden md:flex absolute top-5 -right-3 z-20 w-6 h-6 rounded-full border bg-white items-center justify-center shadow-sm hover:bg-[#F0EDE8] transition-transform"
          style={{ borderColor: '#E8E4DC', color: '#5A5248' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d={collapsed ? 'm9 18 6-6-6-6' : 'm15 18-6-6 6-6'} />
          </svg>
        </button>

        {/* Navegación Principal con efecto zoom hover */}
        <nav className="flex-1 p-3 space-y-2 overflow-y-auto overflow-x-hidden">
          {navItem('Control', 'control')}
          {navItem('Órdenes', 'orders')}
          {navItem('Nueva orden', 'new_order', canCreateOrder)}
          {navItem('Catálogo', 'products', canSeeProducts)}
          {user.role === 'superadmin'
            ? navItem('Configuración', 'configuration')
            : navItem('Auditoría', 'audit', canSeeAudit)}
        </nav>

        {/* Datos de Usuario y Botón Distintivo de Cerrar Sesión */}
        <div className="p-3 border-t flex-shrink-0" style={{ borderColor: '#E8E4DC' }}>
          {!collapsed ? (
            <div className="px-4 py-3 rounded-xl border mb-2 transition-all" style={{ background: '#F8F6F2', borderColor: '#EFECE6' }}>
              <p className="text-sm font-semibold truncate" style={{ color: '#1A1410' }}>{user.name}</p>
              <p className="text-xs font-medium truncate mt-0.5" style={{ color: '#6B6057' }}>
                {ROLE_LABELS[user.role].replace('Administrador ', 'Admin. ')}
              </p>
            </div>
          ) : (
            <div
              className="w-10 h-10 mx-auto rounded-xl flex items-center justify-center font-bold text-sm mb-2 shadow-2xs border"
              style={{ background: '#F8F6F2', borderColor: '#EFECE6', color: '#1A1410' }}
              title={`${user.name} (${ROLE_LABELS[user.role]})`}
            >
              {user.name.charAt(0)}
            </div>
          )}

          {/* Botón Cerrar Sesión: Color rojo distintivo + animación hover scale */}
          <button
            onClick={onLogout}
            title={collapsed ? 'Cerrar sesión' : undefined}
            className={`w-full py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 transform hover:scale-[1.03] active:scale-[0.98] flex items-center ${
              collapsed ? 'justify-center px-0' : 'gap-2 px-3.5'
            } cursor-pointer group relative`}
            style={{
              color: '#DC2626',
              background: '#FEF2F2',
              border: '1px solid #FEE2E2',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.background = '#DC2626'
              ;(e.currentTarget as HTMLElement).style.color = '#FFFFFF'
              ;(e.currentTarget as HTMLElement).style.borderColor = '#DC2626'
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.background = '#FEF2F2'
              ;(e.currentTarget as HTMLElement).style.color = '#DC2626'
              ;(e.currentTarget as HTMLElement).style.borderColor = '#FEE2E2'
            }}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="flex-shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
            {!collapsed && <span className="truncate">Cerrar sesión</span>}

            {/* Tooltip flotante en rojo cuando el menú está colapsado */}
            {collapsed && (
              <span className="absolute left-full ml-3 px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 shadow-lg">
                Cerrar sesión
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Área de Contenido Principal */}
      <main className="flex-1 h-full overflow-y-auto overflow-x-hidden min-w-0 transition-all duration-300">
        <header className="sticky top-0 z-30 h-16 px-4 bg-white border-b flex md:hidden items-center justify-between" style={{ borderColor: '#E8E4DC' }}>
          <button type="button" onClick={() => setMobileOpen(true)} className="w-11 h-11 rounded-xl flex items-center justify-center hover:bg-[#F0EDE8]" aria-label="Abrir menú">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <button type="button" onClick={() => onNavigate('welcome')} className="font-bold text-lg text-[#1A1410]">Empresa X</button>
          <div className="w-10 h-10 rounded-xl bg-[#F0EDE8] flex items-center justify-center font-bold text-[#1E3A5F]" title={user.name}>
            {user.name.charAt(0).toUpperCase()}
          </div>
        </header>
        {user.role === 'visitante' && companies.length > 0 && (
          <div className="sticky top-16 md:top-0 z-20 bg-white border-b px-4 sm:px-6 py-3 flex flex-wrap items-center gap-2" style={{ borderColor: '#E8E4DC' }}>
            <label className="text-sm font-semibold mr-3" htmlFor="empresa-visitante">Empresa:</label>
            <select id="empresa-visitante" className="border rounded-lg px-3 py-2 min-w-0 max-w-full" value={selectedCompanyId ?? ''} onChange={event => onCompanyChange(event.target.value ? Number(event.target.value) : null)}>
              {companies.map(company => <option key={company.id} value={company.id}>{company.nombre}</option>)}
            </select>
          </div>
        )}
        {children}
      </main>
    </div>
  )
}

function NavIcon({ page, active }: { page: Page; active: boolean }) {
  const color = active ? 'white' : '#736B63'
  if (page === 'orders') return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-shrink-0">
      <path d="M9 5H7a2 2 0 0 1-2-2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"
        stroke={color} strokeWidth="2" strokeLinecap="round" />
      <rect x="9" y="3" width="6" height="4" rx="1" stroke={color} strokeWidth="2" />
      <path d="M9 12h6M9 16h4" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
  if (page === 'new_order') return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-shrink-0">
      <path d="M12 5v14M5 12h14" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  )
  if (page === 'products') return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-shrink-0">
      <path d="M20 7l-8-4-8 4m16 0l-8 4m-8-4l8 4m0 0v10m-8-6l8 6m0 0l8-6"
        stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
  if (page === 'audit') return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-shrink-0">
      <path d="M12 8v4l3 3" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
    </svg>
  )
  if (page === 'admin') return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-shrink-0">
      <path d="M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3Z" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      <path d="M9 12h6M12 9v6" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
  if (page === 'configuration') return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="flex-shrink-0">
      <path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" stroke={color} strokeWidth="2" />
      <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.7a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.7-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.7a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.7 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" stroke={color} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  )
  return null
}
