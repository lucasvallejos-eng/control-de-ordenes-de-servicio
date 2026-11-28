import { useEffect, useState } from 'react'
import { formatCurrency, type Company, type Product } from '../data/mock'
import PaginationBar from './PaginationBar'
import { EmptyState } from './Feedback'

interface Props {
  products: Product[]
  companies: Company[]
  onAdd: (p: Omit<Product, 'id'>) => void
  onUpdate: (p: Product) => void
  onToggle: (id: number) => void
}

type FormData = {
  empresaId: number | null
  nombre: string
  costoVerif: number | ''
  costoRepGarantia: number | ''
  costoRepPresupuesto: number | ''
  descripcion: string
}

const emptyForm = (empresaId: number | null): FormData => ({
  empresaId,
  nombre: '',
  costoVerif: '',
  costoRepGarantia: '',
  costoRepPresupuesto: '',
  descripcion: '',
})

export default function ProductCatalog({ products, companies, onAdd, onUpdate, onToggle }: Props) {
  const defaultCompanyId = companies.find(company => company.nombre === 'Empresa X Norte')?.id ?? companies[0]?.id ?? null
  const [filterText, setFilterText] = useState('')
  const [companyFilterId, setCompanyFilterId] = useState<number | null>(defaultCompanyId)
  const [editing, setEditing] = useState<Product | null>(null)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState<FormData>(() => emptyForm(defaultCompanyId))
  const [formError, setFormError] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState<Product | null>(null)
  const [page, setPage] = useState(1)
  const PER_PAGE = 10

  function startAdd() {
    setForm(emptyForm(companyFilterId ?? defaultCompanyId))
    setFormError('')
    setAdding(true)
    setEditing(null)
  }

  function startEdit(p: Product) {
    setForm({
      empresaId: p.empresaId,
      nombre: p.nombre,
      costoVerif: p.costoVerif,
      costoRepGarantia: p.costoRep,
      costoRepPresupuesto: p.costoRepPresupuesto,
      descripcion: p.descripcion || '',
    })
    setFormError('')
    setEditing(p)
    setAdding(false)
  }

  function handleSave() {
    if (!form.empresaId) {
      setFormError('La empresa es obligatoria')
      return
    }
    if (!form.nombre.trim()) {
      setFormError('El nombre del equipo es obligatorio')
      return
    }
    if (form.costoVerif === '' || isNaN(Number(form.costoVerif))) {
      setFormError('El costo de verificación es obligatorio')
      return
    }
    if (form.costoRepGarantia === '' || isNaN(Number(form.costoRepGarantia))) {
      setFormError('El costo de reparación garantía es obligatorio')
      return
    }
    if (form.costoRepPresupuesto === '' || isNaN(Number(form.costoRepPresupuesto))) {
      setFormError('El costo de reparación presupuesto es obligatorio')
      return
    }

    const dup = products.find(p =>
      p.empresaId === form.empresaId &&
      p.nombre.toLowerCase() === form.nombre.trim().toLowerCase() &&
      (!editing || p.id !== editing.id)
    )
    if (dup) {
      setFormError('El producto ya se encuentra registrado para esta empresa')
      return
    }

    const selectedCompany = companies.find(company => company.id === form.empresaId)
    if (!selectedCompany) {
      setFormError('Debe seleccionar una empresa válida')
      return
    }
    const payload = {
      empresaId: selectedCompany.id,
      empresaNombre: selectedCompany.nombre,
      nombre: form.nombre.trim(),
      costoVerif: Number(form.costoVerif),
      costoRep: Number(form.costoRepGarantia),
      costoRepPresupuesto: Number(form.costoRepPresupuesto),
      costoLimp: 0,
      descripcion: form.descripcion.trim(),
    }

    if (adding) {
      onAdd({ ...payload, activo: true })
    } else if (editing) {
      onUpdate({ ...editing, ...payload })
    }
    setAdding(false)
    setEditing(null)
  }

  const visible = products.filter(p => {
    if (companyFilterId !== null && p.empresaId !== companyFilterId) return false
    if (filterText && !p.nombre.toLowerCase().includes(filterText.toLowerCase())) return false
    return true
  }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  const pages = Math.max(1, Math.ceil(visible.length / PER_PAGE))
  const paginated = visible.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  useEffect(() => {
    if (page > pages) setPage(pages)
  }, [page, pages])

  const fieldStyle = {
    borderColor: '#D1CBC0', background: '#FAFAF8', color: '#1A1410',
  }

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: '#1A1410' }}>
            Catálogo de productos
          </h1>
          <p className="text-base md:text-lg mt-1 font-medium" style={{ color: '#6B6057' }}>
            <span className="font-mono font-bold text-lg text-[#1A1410]">{visible.length}</span> productos de la empresa seleccionada
          </p>
        </div>
        <button onClick={startAdd}
          className="px-5 py-3 rounded-xl text-base font-semibold transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
          style={{ background: '#1E3A5F', color: 'white' }}
          onMouseEnter={e => (e.currentTarget.style.background = '#2D5186')}
          onMouseLeave={e => (e.currentTarget.style.background = '#1E3A5F')}>
          <span className="text-xl font-bold leading-none">+</span> Agregar producto
        </button>
      </div>

      {/* Form panel */}
      {(adding || editing) && (
        <div className="bg-white rounded-2xl border p-4 sm:p-6 lg:p-8 mb-6 shadow-sm" style={{ borderColor: '#E8E4DC' }}>
          <h3 className="text-lg md:text-xl font-bold mb-5" style={{ color: '#1A1410' }}>
            {adding ? 'Nuevo producto' : `Editar: ${editing?.nombre}`}
          </h3>
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                Empresa <span className="text-red-600 font-bold">*</span>
              </label>
              <select
                value={form.empresaId ?? ''}
                onChange={event => {
                  setForm(value => ({ ...value, empresaId: event.target.value ? Number(event.target.value) : null }))
                  setFormError('')
                }}
                className="w-full px-4 py-3 rounded-xl border text-base md:text-lg outline-none font-medium"
                style={fieldStyle}
              >
                <option value="">Seleccione una empresa</option>
                {companies.map(company => <option key={company.id} value={company.id}>{company.nombre}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                Nombre del equipo <span className="text-red-600 font-bold">*</span>
              </label>
              <input type="text" value={form.nombre}
                placeholder="Ej. Smart TV 43'', Monitor LED..."
                onChange={e => { setForm(f => ({ ...f, nombre: e.target.value })); setFormError('') }}
                className="w-full px-4 py-3 rounded-xl border text-base md:text-lg outline-none font-medium"
                style={{ ...fieldStyle, borderColor: formError && !form.nombre.trim() ? '#DC2626' : '#D1CBC0' }}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div>
                <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                  Costo verificación <span className="text-red-600 font-bold">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base md:text-lg font-bold" style={{ color: '#6B6057' }}>$</span>
                  <input type="number" min={0} value={form.costoVerif}
                    placeholder="0"
                    onChange={e => {
                      const val = e.target.value === '' ? '' : Number(e.target.value)
                      setForm(v => ({ ...v, costoVerif: val }))
                      setFormError('')
                    }}
                    className="w-full pl-9 pr-4 py-3 rounded-xl border text-base md:text-lg font-mono font-bold outline-none text-right"
                    style={{ ...fieldStyle, borderColor: formError && form.costoVerif === '' ? '#DC2626' : '#D1CBC0' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                  Costo reparación garantía <span className="text-red-600 font-bold">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base md:text-lg font-bold" style={{ color: '#6B6057' }}>$</span>
                  <input type="number" min={0} value={form.costoRepGarantia}
                    placeholder="0"
                    onChange={e => {
                      const val = e.target.value === '' ? '' : Number(e.target.value)
                      setForm(v => ({ ...v, costoRepGarantia: val }))
                      setFormError('')
                    }}
                    className="w-full pl-9 pr-4 py-3 rounded-xl border text-base md:text-lg font-mono font-bold outline-none text-right"
                    style={{ ...fieldStyle, borderColor: formError && form.costoRepGarantia === '' ? '#DC2626' : '#D1CBC0' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                  Costo reparación presupuesto <span className="text-red-600 font-bold">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base md:text-lg font-bold" style={{ color: '#6B6057' }}>$</span>
                  <input type="number" min={0} value={form.costoRepPresupuesto}
                    placeholder="0"
                    onChange={e => {
                      const val = e.target.value === '' ? '' : Number(e.target.value)
                      setForm(v => ({ ...v, costoRepPresupuesto: val }))
                      setFormError('')
                    }}
                    className="w-full pl-9 pr-4 py-3 rounded-xl border text-base md:text-lg font-mono font-bold outline-none text-right"
                    style={{ ...fieldStyle, borderColor: formError && form.costoRepPresupuesto === '' ? '#DC2626' : '#D1CBC0' }}
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
                Descripción adicional <span className="text-xs normal-case text-gray-500 font-normal">(opcional)</span>
              </label>
              <input type="text" value={form.descripcion}
                placeholder="Observaciones técnicas o especificaciones..."
                onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))}
                className="w-full px-4 py-3 rounded-xl border text-base outline-none font-medium"
                style={fieldStyle} />
            </div>

            {formError && (
              <p className="text-sm font-semibold text-red-600 bg-red-50 p-3 rounded-xl border border-red-200">
                {formError}
              </p>
            )}

            <div className="flex gap-3.5 pt-2">
              <button onClick={handleSave}
                className="px-6 py-3 rounded-xl text-base font-semibold transition-all shadow-xs cursor-pointer"
                style={{ background: '#1E3A5F', color: 'white' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#2D5186')}
                onMouseLeave={e => (e.currentTarget.style.background = '#1E3A5F')}>
                {adding ? 'Guardar producto' : 'Guardar cambios'}
              </button>
              <button onClick={() => { setAdding(false); setEditing(null) }}
                className="px-6 py-3 rounded-xl text-base font-semibold transition-all cursor-pointer"
                style={{ color: '#5A5248', border: '1px solid #D1CBC0', background: 'white' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
                onMouseLeave={e => (e.currentTarget.style.background = 'white')}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filters (Búsqueda limpia sin checkbox de inactivos) */}
      <div className="bg-white rounded-2xl border p-5 mb-6 flex flex-col sm:flex-row gap-4 items-stretch sm:items-center shadow-xs"
        style={{ borderColor: '#E8E4DC' }}>
        <select
          aria-label="Filtrar catálogo por empresa"
          value={companyFilterId ?? ''}
          onChange={event => {
            setCompanyFilterId(event.target.value ? Number(event.target.value) : null)
            setPage(1)
          }}
          className="px-4 py-3 rounded-xl border text-base font-semibold outline-none bg-[#FAFAF8]"
          style={{ borderColor: '#D1CBC0', color: '#1A1410' }}
        >
          {companies.map(company => <option key={company.id} value={company.id}>{company.nombre}</option>)}
        </select>
        <input type="text" placeholder="Buscar producto por nombre..."
          value={filterText} onChange={e => { setFilterText(e.target.value); setPage(1) }}
          className="flex-1 px-4 py-3 rounded-xl border text-base outline-none font-medium"
          style={{ borderColor: '#D1CBC0', background: '#FAFAF8' }} />
        {filterText && (
          <button onClick={() => { setFilterText(''); setPage(1) }}
            className="px-4 py-3 rounded-xl text-base font-semibold transition-all"
            style={{ color: '#5A5248', background: '#F0EDE8' }}>
            Limpiar
          </button>
        )}
      </div>

      {/* Table (Sin columna ni badges de estado) */}
      <div className="bg-white rounded-2xl border shadow-xs overflow-hidden" style={{ borderColor: '#E8E4DC' }}>
        <div className="table-scroll-eight">
          <table className="w-full border-collapse">
            <thead style={{ background: '#F8F6F2', borderBottom: '2px solid #E8E4DC' }}>
              <tr>
                {['Producto', 'Verificación', 'Presupuesto', 'Garantía', 'Descripción', 'Acciones'].map(h => (
                  <th key={h} className="px-3 py-3 text-left text-sm font-semibold uppercase tracking-wider whitespace-nowrap"
                    style={{ color: '#5A5248' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr><td colSpan={6}><EmptyState title="No se encontraron productos" description={filterText ? 'Prueba con otro nombre o limpia la búsqueda.' : 'Agrega el primer producto para comenzar a construir el catálogo.'} /></td></tr>
              ) : paginated.map((p, i) => (
                <tr key={p.id}
                  className="hover:bg-[#FAF9F6] transition-colors"
                  style={{
                    borderTop: i > 0 ? '1px solid #F0EDE8' : undefined,
                  }}>
                  <td className="px-3 py-3 text-base font-bold whitespace-nowrap" style={{ color: '#1A1410' }}>{p.nombre}</td>
                  <td className="px-3 py-3 text-base font-mono font-bold whitespace-nowrap" style={{ color: '#3A332C' }}>
                    {formatCurrency(p.costoVerif)}
                  </td>
                  <td className="px-3 py-3 text-base font-mono font-bold whitespace-nowrap" style={{ color: '#3A332C' }}>
                    {formatCurrency(p.costoRepPresupuesto)}
                  </td>
                  <td className="px-3 py-3 text-base font-mono font-semibold text-right" style={{ color: '#1A1410' }}>
                    {formatCurrency(p.costoRep)}
                  </td>
                  <td className="px-3 py-3 text-base font-medium max-w-72 truncate" title={p.descripcion || ''} style={{ color: '#6B6057' }}>{p.descripcion || '—'}</td>
                  <td className="px-3 py-3 whitespace-nowrap">
                    <div className="flex gap-2">
                      <button onClick={() => startEdit(p)}
                        className="text-sm font-semibold px-3.5 py-2 rounded-xl border transition-all cursor-pointer"
                        style={{ borderColor: '#D1CBC0', color: '#1A1410', background: 'white' }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'white')}>
                        Modificar
                      </button>
                      <button onClick={() => setDeleteConfirm(p)}
                        className="text-sm font-semibold px-3.5 py-2 rounded-xl border transition-all cursor-pointer"
                        style={{ borderColor: '#FECACA', color: '#DC2626', background: 'white' }}
                        onMouseEnter={e => (e.currentTarget.style.background = '#FEF2F2')}
                        onMouseLeave={e => (e.currentTarget.style.background = 'white')}>
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <PaginationBar page={page} pages={pages} total={visible.length} perPage={PER_PAGE} onChange={setPage} />
      </div>

      {/* Delete confirm */}
      {deleteConfirm && (
        <div className="fixed inset-0 flex items-center justify-center z-50 p-4"
          style={{ background: 'rgba(0,0,0,0.45)' }}>
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl">
            <h3 className="font-bold text-xl md:text-2xl mb-3" style={{ color: '#1A1410' }}>
              ¿Eliminar producto?
            </h3>
            <p className="text-base mb-6 leading-relaxed" style={{ color: '#5A5248' }}>
              ¿Confirma que desea eliminar el producto <strong className="text-[#1A1410] font-bold">{deleteConfirm.nombre}</strong> del catálogo?
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setDeleteConfirm(null)}
                className="px-5 py-2.5 rounded-xl text-base font-semibold transition-all cursor-pointer"
                style={{ color: '#5A5248', border: '1px solid #D1CBC0', background: 'white' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
                onMouseLeave={e => (e.currentTarget.style.background = 'white')}>
                Cancelar
              </button>
              <button onClick={() => { onToggle(deleteConfirm.id); setDeleteConfirm(null); }}
                className="px-5 py-2.5 rounded-xl text-base font-semibold transition-all shadow-xs cursor-pointer"
                style={{ background: '#DC2626', color: 'white' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#B91C1C')}
                onMouseLeave={e => (e.currentTarget.style.background = '#DC2626')}>
                Confirmar eliminación
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
