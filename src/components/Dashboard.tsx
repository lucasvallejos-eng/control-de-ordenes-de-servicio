import { useEffect, useMemo, useState } from 'react'
import { EmptyState, ErrorState } from './Feedback'
import { STATUS_LABELS, type Order, type User } from '../data/mock'

interface DashboardData {
  total: number
  hoy: number
  enProceso: number
  finalizadas: number
  presupuestos: number
  garantias: number
  reingresos: number
  notificaciones: Array<{ mensaje: string }>
}

const EMPTY: DashboardData = {
  total: 0, hoy: 0, enProceso: 0, finalizadas: 0,
  presupuestos: 0, garantias: 0, reingresos: 0, notificaciones: [],
}

interface Props {
  user: User
  orders: Order[]
}

function localDateKey(value: string) {
  const plainDate = /^(\d{4}-\d{2}-\d{2})$/.exec(value)
  if (plainDate) return plainDate[1]
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.slice(0, 10)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function todayKey() {
  const today = new Date()
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
}

export default function Dashboard({ user, orders }: Props) {
  const [data, setData] = useState(EMPTY)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  function loadDashboard() {
    setStatus('loading')
    fetch('/database/api/dashboard/')
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(result => { setData(result); setStatus('ready') })
      .catch(() => setStatus('error'))
  }

  useEffect(() => {
    if (user.role === 'tecnico') {
      setStatus('ready')
      return
    }
    loadDashboard()
  }, [user.role])

  const todayOrders = useMemo(() => {
    const today = todayKey()
    return orders
      .filter(order => localDateKey(order.fecha) === today)
      .sort((a, b) => b.id - a.id)
  }, [orders])

  const cards = [
    ['Órdenes totales', data.total, '#1E3A5F'],
    ['Ingresadas hoy', data.hoy, '#2E5A3F'],
    ['En proceso', data.enProceso, '#92400E'],
    ['Finalizadas', data.finalizadas, '#166534'],
  ]

  if (user.role === 'tecnico') {
    return (
      <div className="min-h-full p-4 sm:p-6 lg:p-10">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight" style={{ color: '#1A1410' }}>
            Bienvenido a Empresa X
          </h1>
          <div className="mt-8 bg-white rounded-2xl border shadow-xs overflow-hidden" style={{ borderColor: '#E8E4DC' }}>
            <div className="px-5 py-4 border-b" style={{ borderColor: '#E8E4DC' }}>
              <h2 className="text-xl font-bold" style={{ color: '#1A1410' }}>Órdenes ingresadas hoy</h2>
              <p className="text-sm mt-1" style={{ color: '#6B6057' }}>{todayOrders.length} {todayOrders.length === 1 ? 'orden ingresada' : 'órdenes ingresadas'}</p>
            </div>
            {todayOrders.length === 0 ? (
              <EmptyState title="No hay ingresos hoy" description="Las órdenes cargadas durante la jornada aparecerán aquí." />
            ) : (
              <div className="table-scroll-eight">
                <table className="w-full min-w-[42rem] border-collapse">
                  <thead style={{ background: '#F8F6F2', borderBottom: '2px solid #E8E4DC' }}>
                    <tr className="text-left text-sm uppercase tracking-wider" style={{ color: '#5A5248' }}>
                      <th className="px-4 py-3">Nro. OT</th>
                      <th className="px-4 py-3">Nro. empresa</th>
                      <th className="px-4 py-3">Producto</th>
                      <th className="px-4 py-3">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {todayOrders.map((order, index) => (
                      <tr key={order.id} style={{ borderTop: index ? '1px solid #F0EDE8' : undefined }}>
                        <td className="px-4 py-3 font-mono font-bold">{order.nroOTV}</td>
                        <td className="px-4 py-3 font-mono">{order.nroEmpresa || '—'}</td>
                        <td className="px-4 py-3 font-semibold">{order.producto}</td>
                        <td className="px-4 py-3">{STATUS_LABELS[order.estado]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (status === 'loading') {
    return (
      <div className="min-h-full p-4 sm:p-6 lg:p-10 animate-pulse" aria-busy="true">
        <div className="max-w-7xl mx-auto">
          <div className="h-10 w-64 max-w-full rounded-xl bg-[#E5E0D8]" />
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mt-8">
            {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 rounded-2xl bg-white border border-[#E8E4DC]" />)}
          </div>
          <div className="grid md:grid-cols-2 gap-4 mt-5">
            <div className="h-48 rounded-2xl bg-white border border-[#E8E4DC]" />
            <div className="h-48 rounded-2xl bg-white border border-[#E8E4DC]" />
          </div>
        </div>
      </div>
    )
  }

  if (status === 'error') {
    return <div className="min-h-full flex items-center justify-center p-5"><ErrorState title="No se pudo cargar el resumen" description="El resto de la aplicación sigue disponible. Comprueba la conexión y vuelve a intentarlo." onAction={loadDashboard} /></div>
  }

  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight" style={{ color: '#1A1410' }}>
          Bienvenido a Empresa X
        </h1>
        {data.total === 0 && (
          <div className="mt-8 bg-white rounded-2xl border" style={{ borderColor: '#E8E4DC' }}>
            <EmptyState title="Todavía no hay órdenes" description="Cuando se registre la primera orden, aquí aparecerán el resumen y sus indicadores." />
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-8 sm:mt-10">
          {cards.map(([label, value, color]) => (
            <div key={String(label)} className="bg-white rounded-2xl border p-5" style={{ borderColor: '#E8E4DC' }}>
              <p className="text-sm font-semibold" style={{ color: '#6B6057' }}>{label}</p>
              <p className="text-3xl font-bold mt-2" style={{ color: String(color) }}>{value}</p>
            </div>
          ))}
        </div>
        <div className="grid md:grid-cols-2 gap-6 mt-6">
          <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#E8E4DC' }}>
            <h2 className="font-bold text-lg mb-4">Tipos de ingreso</h2>
            <div className="space-y-3 text-sm">
              <p className="flex justify-between"><span>Presupuestos</span><strong>{data.presupuestos}</strong></p>
              <p className="flex justify-between"><span>Garantías</span><strong>{data.garantias}</strong></p>
              <p className="flex justify-between"><span>Reingresos</span><strong>{data.reingresos}</strong></p>
            </div>
          </div>
          <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#E8E4DC' }}>
            <h2 className="font-bold text-lg mb-4">Notificaciones</h2>
            {data.notificaciones.length === 0
              ? <p className="text-sm text-gray-500">No hay notificaciones pendientes.</p>
              : data.notificaciones.map(notification => <p key={notification.mensaje} className="text-sm text-amber-800 bg-amber-50 rounded-lg p-3">{notification.mensaje}</p>)}
          </div>
        </div>
      </div>
    </div>
  )
}
