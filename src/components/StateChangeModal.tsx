import { useState } from 'react'
import { STATUS_LABELS, type Order, type OrderStatus } from '../data/mock'

const STATUSES: OrderStatus[] = ['finalizado', 'en_proceso']

const STATUS_DOT: Record<OrderStatus, string> = {
  finalizado: '#16A34A',
  en_proceso: '#D97706',
}

type CostCombination = 'verificacion' | 'reparado'

interface Props {
  order: Order
  canEditReport: boolean
  onClose: () => void
  onSave: (updated: Order) => Promise<void>
}

export default function StateChangeModal({ order, canEditReport, onClose, onSave }: Props) {
  const initialLaborCost = order.tipo === 'reingreso' && order.estado !== 'finalizado' ? 0 : order.costoRep
  const [estado, setEstado] = useState<OrderStatus>(order.estado)
  const [informe, setInforme] = useState(order.informe)
  const [costoVerif, setCostoVerif] = useState(order.costoVerif)
  const [costoRep, setCostoRep] = useState(initialLaborCost)
  const [combinacion, setCombinacion] = useState<CostCombination>(() => {
    if (initialLaborCost > 0 && order.costoVerif === 0) return 'reparado'
    return 'verificacion'
  })
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const needsReport = estado === 'finalizado'
  const costosSeleccionados = {
    verificacion: combinacion === 'verificacion' ? costoVerif : 0,
    manoDeObra: combinacion === 'reparado' ? costoRep : 0,
  }
  const total = costosSeleccionados.verificacion + costosSeleccionados.manoDeObra

  async function handleSave() {
    if (needsReport && !informe.trim()) {
      setError('El informe de reparación es obligatorio al cambiar a estado Finalizado.')
      return
    }
    setSaving(true)
    try {
      await onSave({
        ...order,
        estado,
        informe,
        costoVerif: needsReport ? costosSeleccionados.verificacion : order.costoVerif,
        costoRep: needsReport ? costosSeleccionados.manoDeObra : order.costoRep,
        costoLimp: needsReport ? 0 : order.costoLimp,
      })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'No se pudo actualizar la orden')
      setSaving(false)
    }
  }

  return (
    <div className="state-change-overlay fixed inset-0 flex items-center justify-center z-50 p-4"
      style={{ background: 'rgba(0,0,0,0.45)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="state-change-modal bg-white rounded-2xl w-full max-w-lg max-h-[calc(100svh-2rem)] shadow-2xl overflow-hidden border flex flex-col" style={{ borderColor: '#E8E4DC' }}>
        <div className="state-change-header px-7 py-6 border-b flex-shrink-0" style={{ borderColor: '#E8E4DC', background: '#F8F6F2' }}>
          <h2 className="font-bold text-xl md:text-2xl" style={{ color: '#1A1410' }}>Cambiar estado</h2>
          <p className="text-base mt-1 font-medium" style={{ color: '#5A5248' }}>
            <span className="font-mono font-bold text-[#1E3A5F]">{order.nroOTV}</span> · {order.producto}
          </p>
        </div>

        <div className="state-change-body px-7 py-6 space-y-6 flex-1 min-h-0 overflow-y-auto overscroll-contain">
          {/* Estado */}
          <div>
            <label className="block text-sm font-semibold mb-3 uppercase tracking-wider" style={{ color: '#5A5248' }}>
              Estado de reparación
            </label>
            <div className="grid grid-cols-2 gap-3">
              {STATUSES.map(s => (
                <button key={s} onClick={() => { setEstado(s); setError('') }}
                  className="px-4 py-3 rounded-xl border text-base text-left transition-all flex items-center gap-3"
                  style={{
                    borderColor: estado === s ? STATUS_DOT[s] : '#D1CBC0',
                    background: estado === s ? STATUS_DOT[s] + '18' : 'white',
                    color: estado === s ? STATUS_DOT[s] : '#4A4238',
                    fontWeight: estado === s ? 700 : 500,
                  }}>
                  <span className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ background: STATUS_DOT[s] }} />
                  {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
          </div>

          {/* Opciones reparacion */}
          {needsReport && (
            <>
              <div>
                <label className="block text-sm font-semibold mb-3 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                  Trabajos realizados y costos
                </label>
                <div className="space-y-3">
                  {[
                    { value: 'verificacion' as const, label: 'Solo verificación', detail: 'Se cobra únicamente el costo de verificación' },
                    { value: 'reparado' as const, label: 'Reparado', detail: 'Se cobra el costo de mano de obra' },
                  ].map(item => (
                    <label key={item.value} className="flex items-center gap-3.5 px-4 py-3.5 rounded-xl border cursor-pointer"
                      style={{ background: combinacion === item.value ? '#EEF4FC' : '#FAF9F6', borderColor: combinacion === item.value ? '#1E3A5F' : '#E8E4DC' }}>
                      <input type="radio" name="combinacion-costos" checked={combinacion === item.value}
                        onChange={() => setCombinacion(item.value)}
                        className="w-5 h-5 cursor-pointer accent-[#1E3A5F]" />
                      <span className="flex-1">
                        <span className="block text-base font-semibold" style={{ color: '#1A1410' }}>{item.label}</span>
                        <span className="block text-sm" style={{ color: '#6B6057' }}>{item.detail}</span>
                      </span>
                    </label>
                  ))}
                </div>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { label: 'Costo de verificación', value: costoVerif, onChange: setCostoVerif, active: combinacion === 'verificacion' },
                    { label: 'Costo de mano de obra', value: costoRep, onChange: setCostoRep, active: combinacion === 'reparado' },
                  ].map(item => (
                    <label key={item.label} className="text-sm font-semibold" style={{ color: item.active ? '#1A1410' : '#9A9288' }}>
                      {item.label}
                      <input type="number" min={0} value={item.value} disabled={!item.active}
                        onChange={e => item.onChange(Number(e.target.value))}
                        className="mt-1 w-full px-3 py-2 rounded-lg border text-base font-mono font-bold outline-none text-right disabled:bg-gray-100"
                        style={{ borderColor: '#D1CBC0', background: 'white' }} />
                    </label>
                  ))}
                </div>
                <div className="mt-3 px-4 py-3.5 rounded-xl flex justify-between items-center border"
                  style={{ background: '#EAE6DE', borderColor: '#DDD7CC' }}>
                  <span className="text-base font-bold" style={{ color: '#4A4238' }}>Total:</span>
                              <span className="text-lg md:text-xl font-mono font-bold" style={{ color: '#1A1410' }}>
                                {total.toLocaleString('es-AR')}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                  Informe de reparación *
                </label>
                <textarea
                  value={informe}
                  onChange={e => { setInforme(e.target.value); setError('') }}
                  rows={4}
                  maxLength={1000}
                  placeholder="Describe detalladamente el trabajo y diagnóstico realizado..."
                  className="w-full px-4 py-3 rounded-xl border text-base outline-none resize-none font-medium"
                  style={{ borderColor: error ? '#DC2626' : '#D1CBC0', background: '#FAFAF8', color: '#1A1410' }}
                />
                <p className="text-sm mt-1 font-mono text-right" style={{ color: '#8B8278' }}>{informe.length}/1000 caracteres</p>
              </div>
            </>
          )}

          {!needsReport && order.informe && (canEditReport) && (
            <div>
              <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                Informe anterior registrado
              </label>
              <textarea
                value={informe}
                onChange={e => setInforme(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 rounded-xl border text-base outline-none resize-none font-medium"
                style={{ borderColor: '#D1CBC0', background: '#FAFAF8', color: '#1A1410' }}
              />
            </div>
          )}

          {error && (
            <p className="text-base px-4 py-3 rounded-xl bg-red-50 text-red-700 border border-red-200 font-semibold">
              {error}
            </p>
          )}
        </div>

        <div className="state-change-footer px-7 py-5 border-t flex flex-shrink-0 gap-3.5 justify-end" style={{ borderColor: '#E8E4DC', background: '#FAF9F6' }}>
          <button onClick={onClose} disabled={saving}
            className="px-5 py-2.5 rounded-xl text-base font-semibold transition-all"
            style={{ color: '#5A5248', border: '1px solid #D1CBC0', background: 'white' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
            onMouseLeave={e => (e.currentTarget.style.background = 'white')}>
            Cancelar
          </button>
          <button onClick={handleSave} disabled={saving}
            className="px-6 py-2.5 rounded-xl text-base font-bold transition-all shadow-xs"
            style={{ background: '#1E3A5F', color: 'white' }}
            onMouseEnter={e => { if (!saving) e.currentTarget.style.background = '#2D5186' }}
            onMouseLeave={e => (e.currentTarget.style.background = '#1E3A5F')}>
            {saving ? 'Guardando...' : 'Guardar cambio'}
          </button>
        </div>
      </div>
    </div>
  )
}
