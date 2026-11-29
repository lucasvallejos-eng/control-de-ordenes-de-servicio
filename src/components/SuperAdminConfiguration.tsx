import { useState } from 'react'
import type { Page } from './Layout'
import { RECEIPT_PAPER_WIDTH_KEY } from '../utils/print'

interface Props {
  onNavigate: (page: Page) => void
}

const paperWidths = ['55', '75', '80'] as const

const sections: Array<{ page: Page | 'printing'; title: string; description: string }> = [
  { page: 'audit', title: 'Auditoría', description: 'Consulta el historial de actividad y cambios del sistema.' },
  { page: 'admin', title: 'Administración', description: 'Gestiona las empresas y los usuarios de la aplicación.' },
  { page: 'printing', title: 'Impresión', description: 'Configura el papel térmico de los comprobantes de ingreso.' },
]

function getStoredWidth() {
  const stored = localStorage.getItem(RECEIPT_PAPER_WIDTH_KEY)
  return paperWidths.includes(stored as typeof paperWidths[number]) ? stored! : '55'
}

export default function SuperAdminConfiguration({ onNavigate }: Props) {
  const [width, setWidth] = useState(getStoredWidth)
  const [savedWidth, setSavedWidth] = useState(getStoredWidth)
  const [printingOpen, setPrintingOpen] = useState(false)
  const [saved, setSaved] = useState(false)

  function savePrintingSettings() {
    localStorage.setItem(RECEIPT_PAPER_WIDTH_KEY, width)
    setSavedWidth(width)
    setSaved(true)
  }

  function cancelPrintingSettings() {
    setWidth(savedWidth)
    setSaved(false)
    setPrintingOpen(false)
  }

  return (
    <section className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-10">
      <header className="mb-7">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl text-[#1A1410]">Configuración</h1>
        <p className="mt-1 text-base font-medium text-[#6B6057] md:text-lg">
          Accesos de administración y preferencias de impresión.
        </p>
      </header>

      {printingOpen ? (
        <>
          <button type="button" onClick={cancelPrintingSettings} className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#1E3A5F] hover:underline">
            <span aria-hidden="true">←</span> Volver a Configuración
          </button>
          <section className="max-w-2xl rounded-2xl border bg-white p-5 shadow-xs sm:p-7" style={{ borderColor: '#E8E4DC' }}>
            <div className="mb-6 flex items-start gap-4">
              <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-[#F0EDE8] text-[#1E3A5F]" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/><path d="M18 12h.01"/></svg>
              </span>
              <div>
                <h2 className="text-xl font-bold text-[#1A1410]">Ancho del papel</h2>
                <p className="mt-1 text-sm leading-relaxed text-[#6B6057]">Se usará al imprimir el comprobante de una orden nueva en este dispositivo.</p>
              </div>
            </div>

            <label htmlFor="receipt-paper-width" className="mb-2 block text-sm font-semibold text-[#1A1410]">Tamaño de papel</label>
            <select id="receipt-paper-width" value={width} onChange={event => { setWidth(event.target.value); setSaved(false) }} className="w-full rounded-xl border bg-white px-4 py-3 text-base text-[#1A1410] outline-none focus:border-[#1E3A5F] focus:ring-2 focus:ring-[#1E3A5F]/15" style={{ borderColor: '#D8D2C8' }}>
              <option value="55">55 mm — Impresora térmica portátil</option>
              <option value="75">75 mm</option>
              <option value="80">80 mm</option>
            </select>
            <p className="mt-2 text-xs text-[#8A8176]">Ancho guardado en este dispositivo: {savedWidth} mm</p>

            <div className="mt-7 flex flex-wrap items-center justify-end gap-3 border-t pt-5" style={{ borderColor: '#EFECE6' }}>
              <button type="button" onClick={cancelPrintingSettings} className="rounded-xl border px-5 py-2.5 text-sm font-semibold text-[#5A5248] transition hover:bg-[#F8F6F2]" style={{ borderColor: '#D8D2C8' }}>Cancelar</button>
              <button type="button" onClick={savePrintingSettings} className="rounded-xl bg-[#1E3A5F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#162D4A]">Guardar</button>
              {saved && <span role="status" className="w-full text-right text-sm font-medium text-green-700">Configuración guardada.</span>}
            </div>
          </section>
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {sections.map(section => (
            <button
              key={section.page}
              type="button"
              onClick={() => section.page === 'printing' ? setPrintingOpen(true) : onNavigate(section.page)}
              className="group flex min-h-36 items-center justify-between gap-5 rounded-2xl border bg-white p-5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#1E3A5F] hover:shadow-md sm:p-6"
              style={{ borderColor: '#E8E4DC' }}
            >
              <span>
                <span className="block text-lg font-bold text-[#1A1410]">{section.title}</span>
                <span className="mt-2 block text-sm leading-relaxed text-[#6B6057]">{section.description}</span>
              </span>
              <svg className="h-5 w-5 flex-shrink-0 text-[#1E3A5F] transition-transform group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
