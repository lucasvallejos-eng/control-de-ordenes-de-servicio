import { useEffect, useState } from 'react'
import PaginationBar from './PaginationBar'
import { EmptyState, ErrorState, LoadingRows } from './Feedback'
import { formatExactDateTime } from '../utils/date'

interface LogEntry {
  id: number
  fecha: string
  usuario: string
  evento: string
  detalle: string
}

const EVENT_COLORS: Record<string, string> = {
  'Inicio de sesión': 'bg-blue-100 text-blue-800 border-blue-200',
  'Orden creada': 'bg-green-100 text-green-800 border-green-200',
  'Cambio de estado': 'bg-amber-100 text-amber-800 border-amber-200',
  'Producto modificado': 'bg-purple-100 text-purple-800 border-purple-200',
  'Exportación': 'bg-gray-100 text-gray-800 border-gray-200',
}

export default function AuditLog() {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [page, setPage] = useState(1)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [reload, setReload] = useState(0)
  const PER_PAGE = 10

  useEffect(() => {
    setStatus('loading')
    fetch(`/database/api/auditoria/?page=${page}&page_size=${PER_PAGE}`)
      .then(response => {
        if (!response.ok) throw new Error()
        return response.json()
      })
      .then(data => {
        setLogs(data.results || [])
        setTotal(data.total || 0)
        setPages(Math.max(1, data.pages || 1))
        setStatus('ready')
      })
      .catch(() => setStatus('error'))
  }, [page, reload])

  useEffect(() => {
    if (page > pages) setPage(pages)
  }, [page, pages])

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: '#1A1410' }}>
          Registro de Auditoría
        </h1>
        <p className="text-base md:text-lg mt-1 font-medium" style={{ color: '#6B6057' }}>
          Trazabilidad y actividades de seguridad del sistema
        </p>
      </div>

      <div className="bg-white rounded-2xl border shadow-xs overflow-hidden" style={{ borderColor: '#E8E4DC' }}>
        <div className="table-scroll-eight">
          <table className="w-full border-collapse">
            <thead style={{ background: '#F8F6F2', borderBottom: '2px solid #E8E4DC' }}>
              <tr>
                {['Fecha y hora', 'Usuario', 'Evento', 'Detalle'].map(h => (
                  <th key={h} className="px-3 py-3 text-left text-sm font-semibold uppercase tracking-wider whitespace-nowrap"
                    style={{ color: '#5A5248' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {status === 'loading' ? (
                <tr><td colSpan={4} className="p-0"><LoadingRows rows={6} columns={4} /></td></tr>
              ) : status === 'error' ? (
                <tr><td colSpan={4}><ErrorState title="No se pudo cargar la auditoría" description="Los registros no se modificaron. Intenta consultar nuevamente." onAction={() => setReload(value => value + 1)} /></td></tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={4}><EmptyState title="No hay actividad registrada" description="Las acciones de usuarios aparecerán aquí cuando se realicen." /></td>
                </tr>
              ) : (
                logs.map((log, i) => (
                  <tr key={log.id}
                    className="hover:bg-[#FAF9F6] transition-colors"
                    style={{ borderTop: i > 0 ? '1px solid #F0EDE8' : undefined }}>
                    <td className="px-3 py-3 text-base font-mono font-bold whitespace-nowrap"
                      style={{ color: '#5A5248' }}>
                      {formatExactDateTime(log.fecha)}
                    </td>
                    <td className="px-3 py-3 text-base font-bold whitespace-nowrap" style={{ color: '#1A1410' }}>
                      {log.usuario}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <span className={`text-sm px-3 py-1 rounded-full font-bold border inline-block ${EVENT_COLORS[log.evento] ?? 'bg-gray-100 text-gray-700 border-gray-200'}`}>
                        {log.evento}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-base font-medium" style={{ color: '#3A332C' }}>
                      {log.detalle}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {status === 'ready' && <PaginationBar page={page} pages={pages} total={total} perPage={PER_PAGE} onChange={setPage} />}
      </div>
    </div>
  )
}
