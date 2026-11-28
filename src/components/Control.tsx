import { useMemo, useState } from 'react'
import type { Company, Order, User } from '../data/mock'
import OrdersList from './OrdersList'
import { EmptyState } from './Feedback'
import { apiUrl } from '../utils/api'
import { imprimirReporteDiario } from '../utils/print'

interface Props {
  orders: Order[]
  finalizedOrders: Order[]
  companies: Company[]
  selectedCompanyId: number | null
  onCompanyChange: (id: number | null) => void
  user: User
  onEdit: (order: Order) => void
  onOrderUpdated: (order: Order) => Promise<void>
  onDelete: (order: Order) => Promise<void>
}

const dateKey = (value: string) => value.slice(0, 10)
const todayKey = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export default function Control({ orders, finalizedOrders, companies, selectedCompanyId, onCompanyChange, user, onEdit, onOrderUpdated, onDelete }: Props) {
  const today = todayKey()
  const [intakeDate, setIntakeDate] = useState(today)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [error, setError] = useState('')
  const company = companies.find(item => item.id === selectedCompanyId)
  const companyOrders = useMemo(() => orders.filter(order => order.empresaId === selectedCompanyId), [orders, selectedCompanyId])
  const intakeOrders = companyOrders.filter(order => dateKey(order.fecha) === intakeDate)
  const dailyFinalized = finalizedOrders.filter(order => order.estado === 'finalizado' && order.fechaFinalizacion && dateKey(order.fechaFinalizacion) === today)

  function downloadExcel() {
    setError('')
    if (!selectedCompanyId || !from || !to) { setError('Selecciona una empresa y ambas fechas.'); return }
    if (from > to) { setError('La fecha inicial no puede ser posterior a la fecha final.'); return }
    const params = new URLSearchParams({ desde: from, hasta: to, empresaId: String(selectedCompanyId) })
    window.location.href = apiUrl(`/database/api/ordenes/exportar/?${params}`)
  }

  return <div className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto space-y-8">
    <header><h1 className="text-3xl font-bold text-[#1A1410]">Control</h1><p className="mt-1 text-[#6B6057]">Entradas, finalizaciones y exportación por empresa.</p></header>
    <section className="bg-white rounded-2xl border p-5 sm:p-7" style={{ borderColor: '#E8E4DC' }}>
      <label htmlFor="control-company" className="block text-sm font-bold text-[#5A5248] mb-2">1. Selecciona una empresa</label>
      <select id="control-company" value={selectedCompanyId ?? ''} onChange={event => onCompanyChange(event.target.value ? Number(event.target.value) : null)} className="w-full sm:max-w-xl px-4 py-3 rounded-xl border bg-white">
        <option value="">Seleccionar empresa…</option>{companies.map(item => <option key={item.id} value={item.id}>{item.nombre}</option>)}
      </select>
    </section>
    {!company ? <div className="bg-white rounded-2xl border" style={{ borderColor: '#E8E4DC' }}><EmptyState title="Selecciona una empresa para comenzar" description="Al elegirla aparecerán las entradas del día, las órdenes finalizadas y la lista exportable." /></div> : <>
      <section><h2 className="text-xl font-bold mb-4">2. Entradas del día · {company.nombre}</h2><div className="bg-white rounded-2xl border p-4 sm:p-6" style={{ borderColor: '#E8E4DC' }}>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-4"><label className="text-sm font-semibold">Día de ingreso<input type="date" max={today} value={intakeDate} onChange={event => setIntakeDate(event.target.value)} className="block mt-1 px-3 py-2 rounded-lg border" /></label><button onClick={() => imprimirReporteDiario(intakeOrders, company.nombre)} disabled={!intakeOrders.length} className="px-4 py-2 rounded-lg bg-[#2E5A3F] text-white font-semibold disabled:opacity-50">Imprimir lista</button></div>
        {!intakeOrders.length ? <EmptyState title="No hay entradas para esta fecha" description="Prueba otra fecha o registra una orden para esta empresa." /> : <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr className="border-b text-sm"><th className="p-2">Nro. OT</th><th className="p-2">Nro. empresa</th><th className="p-2">Producto</th><th className="p-2">Defecto</th></tr></thead><tbody>{intakeOrders.map(order => <tr key={order.id} className="border-b"><td className="p-2 font-mono">{order.nroOTV}</td><td className="p-2 font-mono">{order.nroEmpresa || '—'}</td><td className="p-2">{order.producto}</td><td className="p-2">{order.defecto}</td></tr>)}</tbody></table></div>}
      </div></section>
      <section><h2 className="text-xl font-bold mb-4">3. Finalizados de hoy · {company.nombre}</h2><OrdersList orders={dailyFinalized} user={user} onEdit={onEdit} onOrderUpdated={onOrderUpdated} onDelete={onDelete} title="Órdenes finalizadas" compactFinalized perPage={30} /></section>
      <section><h2 className="text-xl font-bold mb-4">4. Lista de Excel · {company.nombre}</h2><div className="bg-white rounded-2xl border p-4 sm:p-6" style={{ borderColor: '#E8E4DC' }}><div className="flex flex-wrap items-end gap-3"><label className="text-sm font-semibold">Desde<input type="date" max={today} value={from} onChange={event => setFrom(event.target.value)} className="block mt-1 px-3 py-2 rounded-lg border" /></label><label className="text-sm font-semibold">Hasta<input type="date" max={today} value={to} onChange={event => setTo(event.target.value)} className="block mt-1 px-3 py-2 rounded-lg border" /></label><button onClick={downloadExcel} className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white font-semibold">Descargar Excel</button></div>{error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}<p className="mt-4 text-sm text-[#6B6057]">Órdenes registradas para esta empresa: {companyOrders.length}</p></div><OrdersList orders={companyOrders} user={user} onEdit={onEdit} onOrderUpdated={onOrderUpdated} onDelete={onDelete} title="Lista de órdenes" hidePrint perPage={10} /></section>
    </>}
  </div>
}
