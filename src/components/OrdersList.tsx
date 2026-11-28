import { useEffect, useState, type ReactNode } from 'react'
import {
  STATUS_LABELS, STATUS_COLORS,
  type Order, type OrderStatus, type User
} from '../data/mock'
import StateChangeModal from './StateChangeModal'
import { imprimirComprobante } from '../utils/print'
import PaginationBar from './PaginationBar'
import { EmptyState } from './Feedback'

interface Props {
  orders: Order[]
  user: User
  onEdit: (order: Order) => void
  onOrderUpdated: (order: Order) => void
  onDelete?: (order: Order) => Promise<void>
  title?: string
  headerActions?: ReactNode
  compactFinalized?: boolean
  hidePrint?: boolean
  defaultCompanyFilter?: string
  perPage?: number
}

const ALL_STATUSES: OrderStatus[] = ['finalizado', 'en_proceso']

function formatDateTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('es-AR')
}

export default function OrdersList({ orders, user, onEdit, onOrderUpdated, onDelete, title = 'Órdenes de trabajo', headerActions, compactFinalized = false, hidePrint = false, defaultCompanyFilter = '', perPage = 20 }: Props) {
  const role = user.role
  const [filterEmpresa, setFilterEmpresa] = useState<string>(defaultCompanyFilter)
  const [filterEstado, setFilterEstado] = useState<string>('')
  const [filterRapido, setFilterRapido] = useState<'todos' | 'hoy'>('todos')
  const [filterTexto, setFilterTexto] = useState('')
  const [sortCol, setSortCol] = useState<keyof Order>('id')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(1)
  const [stateModal, setStateModal] = useState<Order | null>(null)
  const [detailOrder, setDetailOrder] = useState<Order | null>(null)
  const [deleteOrder, setDeleteOrder] = useState<Order | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const PER_PAGE = perPage

  const canEdit = ['superadmin', 'admin', 'admin_empresa_x', 'tecnico'].includes(role)
  const canChangeState = ['superadmin', 'admin', 'admin_empresa_x', 'tecnico'].includes(role)
  const canDelete = !!onDelete && ['superadmin', 'admin', 'admin_empresa_x'].includes(role)
  const isTecnico = role === 'tecnico'

  const filtered = orders.filter(o => {
    if (filterEmpresa && o.cliente !== filterEmpresa) return false
    if (filterEstado && o.estado !== filterEstado) return false
    if (filterRapido === 'hoy') {
      const date = new Date(o.fecha)
      const today = new Date()
      if (Number.isNaN(date.getTime()) ||
          date.getFullYear() !== today.getFullYear() ||
          date.getMonth() !== today.getMonth() ||
          date.getDate() !== today.getDate()) return false
    }
    if (filterTexto) {
      const q = filterTexto.toLowerCase()
      if (!o.producto.toLowerCase().includes(q) && !o.nroOTV.toLowerCase().includes(q) &&
          !o.nroEmpresa.toLowerCase().includes(q) && !o.cliente.toLowerCase().includes(q) &&
          !o.serie.toLowerCase().includes(q) && !o.telefono.toLowerCase().includes(q) &&
          !o.defecto.toLowerCase().includes(q)) return false
    }
    return true
  })

  const sorted = [...filtered].sort((a, b) => {
    const av = a[sortCol] ?? ''
    const bv = b[sortCol] ?? ''
    const cmp = String(av).localeCompare(String(bv), 'es', { numeric: true })
    return sortDir === 'asc' ? cmp : -cmp
  })

  const total = sorted.length
  const pages = Math.max(1, Math.ceil(total / PER_PAGE))
  const paginated = sorted.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  useEffect(() => {
    if (page > pages) setPage(pages)
  }, [page, pages])

  function toggleSort(col: keyof Order) {
    if (sortCol === col) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortCol(col); setSortDir('asc') }
  }

  function SortIcon({ col }: { col: keyof Order }) {
    if (sortCol !== col) return <span className="ml-1 opacity-40 font-mono text-sm">↕</span>
    return <span className="ml-1 text-sm font-bold">{sortDir === 'asc' ? '↑' : '↓'}</span>
  }

  const th = "px-3 py-3 text-left text-sm font-semibold uppercase tracking-wider cursor-pointer select-none whitespace-nowrap"

  if (compactFinalized) {
    return (
      <div className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: '#1A1410' }}>{title}</h1>
            <p className="text-base md:text-lg mt-1 font-medium" style={{ color: '#6B6057' }}>
              <span className="font-mono font-bold text-lg text-[#1A1410]">{orders.length}</span> {orders.length === 1 ? 'registro encontrado' : 'registros encontrados'}
            </p>
          </div>
          {headerActions && <div className="flex flex-wrap items-center gap-3">{headerActions}</div>}
        </div>
        <div className="bg-white rounded-2xl border shadow-xs overflow-hidden" style={{ borderColor: '#E8E4DC' }}>
          <div className="table-scroll-eight">
          <table className="w-full min-w-[42rem] border-collapse">
            <thead style={{ background: '#F8F6F2', borderBottom: '2px solid #E8E4DC' }}>
              <tr>
                <th className={th} style={{ color: '#5A5248' }}>Nro. empresa</th>
                <th className={th} style={{ color: '#5A5248' }}>Producto</th>
                <th className={th} style={{ color: '#5A5248' }}>Informe</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr><td colSpan={3}><EmptyState title="No hay finalizaciones hoy" description="Las órdenes finalizadas durante la jornada aparecerán aquí." /></td></tr>
              ) : paginated.map((order, index) => (
                <tr key={order.id} style={{ borderTop: index > 0 ? '1px solid #F0EDE8' : undefined }}>
                  <td className="px-3 py-3 text-base font-mono font-bold" style={{ color: '#1A1410' }}>
                    <button type="button" onClick={() => setDetailOrder(order)} className="hover:underline cursor-pointer">
                      {order.nroEmpresa || '—'}
                    </button>
                  </td>
                  <td className="px-3 py-3 text-base font-semibold" style={{ color: '#1A1410' }}>{order.producto}</td>
                  <td className="px-3 py-3 text-base whitespace-pre-wrap" style={{ color: '#4A4238' }}>{order.informe || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <PaginationBar page={page} pages={pages} total={total} perPage={PER_PAGE} onChange={setPage} />
        </div>
        {detailOrder && <OrderDetailModal order={detailOrder} onClose={() => setDetailOrder(null)} />}
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: '#1A1410' }}>
            {title}
          </h1>
          <p className="text-base md:text-lg mt-1 font-medium" style={{ color: '#6B6057' }}>
            <span className="font-mono font-bold text-lg text-[#1A1410]">{total}</span> {total === 1 ? 'registro encontrado' : 'registros encontrados'}
          </p>
        </div>
        {headerActions && <div className="flex flex-wrap items-center gap-3">{headerActions}</div>}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border p-5 mb-6 flex flex-wrap gap-4 items-center shadow-xs"
        style={{ borderColor: '#E8E4DC' }}>
        <input
          type="text"
          placeholder="Buscar por producto, nro. orden, cliente..."
          value={filterTexto}
          onChange={e => { setFilterTexto(e.target.value); setPage(1) }}
          className="flex-1 min-w-64 px-4 py-3 rounded-xl border text-base outline-none transition-all"
          style={{ borderColor: '#D1CBC0', background: '#FAFAF8', color: '#1A1410' }}
        />

        {(['superadmin', 'admin', 'admin_empresa_x', 'tecnico'].includes(role)) && (
          <select
            value={filterEmpresa}
            onChange={e => { setFilterEmpresa(e.target.value); setPage(1) }}
            className="px-4 py-3 rounded-xl border text-base outline-none cursor-pointer font-medium"
            style={{ borderColor: '#D1CBC0', background: '#FAFAF8', color: '#1A1410' }}
          >
            <option value="">Todas las empresas</option>
            <option value="Empresa X Norte">Empresa X Norte</option>
            <option value="Empresa X Sur">Empresa X Sur</option>
            <option value="Particular">Particular</option>
          </select>
        )}

        <select
          value={filterRapido}
          onChange={e => { setFilterRapido(e.target.value as 'todos' | 'hoy'); setPage(1) }}
          className="px-4 py-3 rounded-xl border text-base outline-none cursor-pointer font-medium"
          style={{ borderColor: '#D1CBC0', background: '#FAFAF8', color: '#1A1410' }}
        >
          <option value="todos">Todas las fechas</option>
          <option value="hoy">Hoy</option>
        </select>

        <select
          value={filterEstado}
          onChange={e => { setFilterEstado(e.target.value); setPage(1) }}
          className="px-4 py-3 rounded-xl border text-base outline-none cursor-pointer font-medium"
          style={{ borderColor: '#D1CBC0', background: '#FAFAF8', color: '#1A1410' }}
        >
          <option value="">Todos los estados</option>
          {ALL_STATUSES.map(s => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>

        {(filterEmpresa || filterEstado || filterTexto || filterRapido !== 'todos') && (
          <button
            onClick={() => { setFilterEmpresa(''); setFilterEstado(''); setFilterTexto(''); setFilterRapido('todos'); setPage(1) }}
            className="px-4 py-3 rounded-xl text-base font-medium transition-all"
            style={{ color: '#5A5248', background: '#F0EDE8' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#E5E0D8')}
            onMouseLeave={e => (e.currentTarget.style.background = '#F0EDE8')}
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border shadow-xs overflow-hidden" style={{ borderColor: '#E8E4DC' }}>
        <div className="table-scroll-eight">
          <table className="w-full border-collapse">
            <thead style={{ background: '#F8F6F2', borderBottom: '2px solid #E8E4DC' }}>
              <tr>
                {['superadmin', 'admin', 'admin_empresa_x'].includes(role) && (
                  <th className={th} style={{ color: '#5A5248' }} onClick={() => toggleSort('nroOTV')}>
                    Nro. OTV <SortIcon col="nroOTV" />
                  </th>
                )}
                <th className={th} style={{ color: '#5A5248' }} onClick={() => toggleSort('fecha')}>
                  Fecha <SortIcon col="fecha" />
                </th>
                <th className={th} style={{ color: '#5A5248' }} onClick={() => toggleSort('producto')}>
                  Producto <SortIcon col="producto" />
                </th>
                <th className={th} style={{ color: '#5A5248' }} onClick={() => toggleSort('nroEmpresa')}>
                  Nro. empresa <SortIcon col="nroEmpresa" />
                </th>
                {!isTecnico && (
                  <th className={th} style={{ color: '#5A5248' }} onClick={() => toggleSort('cliente')}>
                    Cliente <SortIcon col="cliente" />
                  </th>
                )}
                <th className={th} style={{ color: '#5A5248' }}>Tipo</th>
                <th className={th} style={{ color: '#5A5248' }} onClick={() => toggleSort('estado')}>
                  Estado <SortIcon col="estado" />
                </th>
                <th className={th} style={{ color: '#5A5248' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={10}><EmptyState title="No se encontraron órdenes" description="Prueba cambiar o limpiar los filtros para ver otros resultados." /></td>
                </tr>
              ) : paginated.map(o => {
                return (
                  <tr key={o.id}
                    className="hover:bg-[#FAF9F6] transition-colors"
                    style={{ borderBottom: '1px solid #D8D2C8' }}>
                    {['superadmin', 'admin', 'admin_empresa_x'].includes(role) && (
                      <td className="px-3 py-3 text-base font-mono font-semibold" style={{ color: '#2E4765' }}>
                        <button type="button" onClick={() => setDetailOrder(o)} className="hover:underline cursor-pointer">
                          {o.nroOTV}
                        </button>
                      </td>
                    )}
                    <td className="px-3 py-3 text-base font-medium whitespace-nowrap" style={{ color: '#4A4238' }}>{formatDateTime(o.fecha)}</td>
                    <td className="px-3 py-3 text-base font-semibold whitespace-nowrap" style={{ color: '#1A1410' }}>{o.producto}</td>
                    <td className="px-3 py-3 text-base font-mono font-bold tracking-tight" style={{ color: '#1A1410' }}>
                      <button type="button" onClick={() => setDetailOrder(o)} className="hover:underline cursor-pointer">
                        {o.nroEmpresa || <span style={{ color: '#B8B0A4' }}>—</span>}
                      </button>
                    </td>
                    {!isTecnico && (
                      <td className="px-3 py-3 text-base font-medium whitespace-nowrap" style={{ color: '#4A4238' }}>
                        {o.cliente === 'Particular' ? (o.clienteParticular || 'Particular') : o.cliente}
                      </td>
                    )}
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className="text-sm px-3 py-1 rounded-full font-semibold inline-block"
                        style={{
                          background: o.tipo === 'garantia' ? '#EDE9FE' : o.tipo === 'reingreso' ? '#FEF3C7' : '#F0EDE8',
                          color: o.tipo === 'garantia' ? '#6D28D9' : o.tipo === 'reingreso' ? '#92400E' : '#4A4238',
                        }}>
                        {o.tipo === 'garantia' ? 'Garantía' : o.tipo === 'reingreso' ? 'Reingreso' : 'Presupuesto'}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={`text-sm px-3 py-1 rounded-full font-semibold inline-block ${STATUS_COLORS[o.estado]}`}>
                        {STATUS_LABELS[o.estado]}
                      </span>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex gap-2">
                        {canEdit && (
                          <button
                            onClick={() => onEdit(o)}
                            className="text-sm font-semibold px-3.5 py-2 rounded-xl border transition-all"
                            style={{ borderColor: '#D1CBC0', color: '#1A1410', background: 'white' }}
                            onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'white')}
                          >
                            Modificar
                          </button>
                        )}
                        {canChangeState && (
                          <button
                            onClick={() => setStateModal(o)}
                            className="text-sm font-semibold px-3.5 py-2 rounded-xl border transition-all"
                            style={{ borderColor: '#D1CBC0', color: '#1A1410', background: 'white' }}
                            onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
                            onMouseLeave={e => (e.currentTarget.style.background = 'white')}
                          >
                            Estado
                          </button>
                        )}
                        {!hidePrint && <button
                          onClick={() => imprimirComprobante(o)}
                          className="text-sm font-semibold px-3 py-2 rounded-xl border transition-all flex items-center gap-1.5"
                          style={{ borderColor: '#D1CBC0', color: '#1E3A5F', background: 'white' }}
                          title="Volver a imprimir comprobante de la orden"
                          onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
                          onMouseLeave={e => (e.currentTarget.style.background = 'white')}
                        >
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="6 9 6 2 18 2 18 9"></polyline>
                            <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
                            <rect x="6" y="14" width="12" height="8"></rect>
                          </svg>
                          Imprimir
                        </button>}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => { setDeleteError(''); setDeleteOrder(o) }}
                            className="text-sm font-semibold px-3.5 py-2 rounded-xl border transition-all"
                            style={{ borderColor: '#FCA5A5', color: '#B91C1C', background: '#FFF7F7' }}
                          >
                            Eliminar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <PaginationBar page={page} pages={pages} total={total} perPage={PER_PAGE} onChange={setPage} />
      </div>

      {stateModal && (
        <StateChangeModal
          order={stateModal}
          canEditReport={['superadmin', 'admin', 'admin_empresa_x', 'tecnico'].includes(role)}
          onClose={() => setStateModal(null)}
          onSave={async updated => { await onOrderUpdated(updated); setStateModal(null) }}
        />
      )}
      {detailOrder && <OrderDetailModal order={detailOrder} onClose={() => setDetailOrder(null)} />}
      {deleteOrder && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border overflow-hidden" style={{ borderColor: '#E8E4DC' }}>
            <div className="p-6 border-b" style={{ borderColor: '#E8E4DC' }}>
              <h3 className="text-xl font-bold" style={{ color: '#991B1B' }}>Eliminar orden</h3>
              <p className="mt-3 leading-relaxed" style={{ color: '#4A4238' }}>
                La orden <strong className="font-mono">{deleteOrder.nroOTV}</strong> dejará de aparecer. Su número quedará reservado y no podrá volver a utilizarse.
              </p>
              {deleteError && <p className="mt-3 text-sm font-semibold text-red-700">{deleteError}</p>}
            </div>
            <div className="p-5 flex justify-end gap-3" style={{ background: '#F8F6F2' }}>
              <button type="button" disabled={deleting} onClick={() => setDeleteOrder(null)} className="px-5 py-2.5 rounded-xl font-semibold border" style={{ borderColor: '#D1CBC0' }}>
                Cancelar
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  if (!onDelete) return
                  setDeleting(true)
                  setDeleteError('')
                  try {
                    await onDelete(deleteOrder)
                    setDeleteOrder(null)
                  } catch (error) {
                    setDeleteError(error instanceof Error ? error.message : 'No se pudo eliminar la orden')
                  } finally {
                    setDeleting(false)
                  }
                }}
                className="px-5 py-2.5 rounded-xl font-bold text-white disabled:opacity-60"
                style={{ background: '#B91C1C' }}
              >
                {deleting ? 'Eliminando…' : 'Eliminar definitivamente'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function OrderDetailModal({ order, onClose }: { order: Order; onClose: () => void }) {
  const cliente = order.cliente === 'Particular' ? (order.clienteParticular || 'Particular') : order.cliente
  const tipo = order.tipo === 'garantia' ? 'Garantía' : order.tipo === 'reingreso' ? 'Reingreso' : 'Presupuesto'

  const details = [
    ['Nro. OTV', order.nroOTV],
    ['Nro. empresa', order.nroEmpresa || '—'],
    ['Cliente', cliente],
    ['Teléfono', order.telefono || '—'],
    ['Producto', order.producto],
    ['Tipo de ingreso', tipo],
    ['Fecha de ingreso', formatDateTime(order.fecha)],
    ['Estado', STATUS_LABELS[order.estado]],
    ['Número de serie', order.serie || '—'],
    ['Condición física', order.condicion || '—'],
    ['Accesorios', order.accesorios || '—'],
    ['Costo verificación', `$${order.costoVerif.toLocaleString('es-AR')}`],
    ['Costo mano de obra', `$${order.costoRep.toLocaleString('es-AR')}`],
  ]

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden shadow-2xl border" style={{ borderColor: '#E8E4DC' }}>
        <div className="px-6 py-5 border-b flex items-center justify-between" style={{ borderColor: '#E8E4DC', background: '#F8F6F2' }}>
          <div>
            <h2 className="text-xl font-bold" style={{ color: '#1A1410' }}>Detalle de la orden</h2>
            <p className="mt-1 font-mono font-bold" style={{ color: '#1E3A5F' }}>{order.nroOTV}</p>
          </div>
          <button type="button" onClick={onClose} className="text-2xl leading-none px-2" style={{ color: '#6B6057' }} aria-label="Cerrar">
            ×
          </button>
        </div>
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-150px)] space-y-5">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider mb-3" style={{ color: '#5A5248' }}>Información de la orden</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {details.map(([label, value]) => (
                <div key={label} className="rounded-xl border px-4 py-3" style={{ borderColor: '#E8E4DC', background: '#FAF9F6' }}>
                  <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#8B8278' }}>{label}</p>
                  <p className="mt-1 font-semibold break-words" style={{ color: '#1A1410' }}>{value}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: '#5A5248' }}>Defecto reportado</h3>
            <div className="rounded-xl border px-4 py-3 whitespace-pre-wrap" style={{ borderColor: '#E8E4DC', background: '#FAF9F6', color: '#1A1410' }}>
              {order.defecto || '—'}
            </div>
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider mb-2" style={{ color: '#5A5248' }}>Informe técnico</h3>
            <div className="rounded-xl border px-4 py-3 whitespace-pre-wrap" style={{ borderColor: '#E8E4DC', background: '#FAF9F6', color: '#1A1410' }}>
              {order.informe || 'Sin informe registrado'}
            </div>
          </div>
        </div>
        <div className="px-6 py-4 border-t flex justify-end" style={{ borderColor: '#E8E4DC', background: '#F8F6F2' }}>
          <button type="button" onClick={onClose} className="px-5 py-2.5 rounded-xl font-semibold text-white" style={{ background: '#1E3A5F' }}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  )
}
