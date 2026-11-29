import { useState, useEffect, useRef, type FormEvent } from 'react'
import type { Company, Order, Product, OrderType } from '../data/mock'
import { imprimirComprobante } from '../utils/print'

interface Props {
  order?: Order
  products: Product[]
  existingOrders: Order[]
  onSave: (order: Omit<Order, 'id'>) => Promise<Order>
  onCancel: () => void
  companies?: Company[]
}

type Errors = Partial<Record<string, string>>

export default function OrderForm({ order, products, existingOrders, onSave, onCancel, companies = [] }: Props) {
  const isEdit = !!order
  const today = new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const nroOTVActual = order?.nroOTV ?? ''

  const [nroEmpresa, setNroEmpresa] = useState(order?.nroEmpresa ?? '')
  const defaultCompany = companies[0]
  const [cliente, setCliente] = useState(order?.cliente ?? defaultCompany?.nombre ?? 'Particular')
  const [empresaId, setEmpresaId] = useState<number | null>(order?.empresaId ?? companies.find(company => company.nombre === order?.cliente)?.id ?? defaultCompany?.id ?? null)
  const [clienteParticular, setClienteParticular] = useState(order?.clienteParticular ?? '')
  const [telefono, setTelefono] = useState(order?.telefono ?? '')

  // Tipo de ingreso del equipo: Presupuesto, Garantía o Reingreso
  const [tipo, setTipo] = useState<OrderType>(order?.tipo ?? 'presupuesto')

  const [producto, setProducto] = useState(order?.producto ?? '')
  const [productoId, setProductoId] = useState<number | null>(order?.productoId ?? null)
  const [defecto, setDefecto] = useState(() => order ? order.defecto : 'No Funciona')
  const [serie, setSerie] = useState(order?.serie ?? 'no tiene')
  const [condicion, setCondicion] = useState(order?.condicion ?? 'con uso')
  const [accesorios, setAccesorios] = useState(order?.accesorios ?? 'Sin accesorios')
  const [informe, setInforme] = useState(order?.informe ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const [showProductList, setShowProductList] = useState(false)
  const [productInputArmed, setProductInputArmed] = useState(false)
  const productFieldRef = useRef<HTMLDivElement>(null)

  // Estado del Modal de Confirmación y Temporizador de 5 segundos
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [duplicateOrder, setDuplicateOrder] = useState<Order | null>(null)
  const [countdown, setCountdown] = useState(5)
  const [saveError, setSaveError] = useState('')
  const [step, setStep] = useState(1)

  // El Nro de empresa se exige a clientes vinculados a una empresa.
  const esEmpresaObligatoria = empresaId !== null || (cliente !== 'Particular' && cliente.trim() !== '')

  const filteredProducts = products.filter(p =>
    p.activo &&
    (empresaId === null || p.empresaId === empresaId) &&
    p.nombre.toLowerCase().includes(producto.toLowerCase())
  )

  // Temporizador regresivo de 5 segundos
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null
    if (showConfirmModal && countdown > 0) {
      timer = setTimeout(() => {
        setCountdown(prev => prev - 1)
      }, 1000)
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [showConfirmModal, countdown])

  useEffect(() => {
    const closeProductList = (event: PointerEvent) => {
      if (productFieldRef.current?.contains(event.target as Node)) return
      setShowProductList(false)
      setProductInputArmed(false)
    }

    document.addEventListener('pointerdown', closeProductList)
    return () => document.removeEventListener('pointerdown', closeProductList)
  }, [])

  function selectProduct(p: Product) {
    setProducto(p.nombre)
    setProductoId(p.id)
    setShowProductList(false)
    setProductInputArmed(false)
    setErrors(e => ({ ...e, producto: undefined }))
  }

  function handleProductInput(val: string) {
    setProducto(val)
    setShowProductList(true)
    const exact = products.find(p =>
      p.activo &&
      (empresaId === null || p.empresaId === empresaId) &&
      p.nombre.toLowerCase() === val.toLowerCase()
    )
    if (exact) {
      setProductoId(exact.id)
    } else {
      setProductoId(null)
    }
    setErrors(e => ({ ...e, producto: undefined }))
  }

  function validate(): boolean {
    const errs: Errors = {}
    if (!tipo) errs.tipo = 'El tipo de ingreso es obligatorio'
    if (!producto.trim()) errs.producto = 'El producto es obligatorio'
    if (!defecto.trim()) errs.defecto = 'El defecto es obligatorio'

    // Validación condicional para clientes empresariales.
    if (esEmpresaObligatoria && !nroEmpresa.trim()) {
      errs.nroEmpresa = 'El Número de Empresa es estrictamente obligatorio para esta empresa'
    }

    if (cliente === 'Particular' && !clienteParticular.trim()) {
      errs.clienteParticular = 'El nombre del cliente particular es obligatorio'
    }

    if (cliente === 'Particular' && !telefono.trim()) {
      errs.telefono = 'El número de teléfono es obligatorio para clientes particulares'
    }
    if (telefono && !/^\d+$/.test(telefono)) {
      errs.telefono = 'El número de teléfono solo puede contener números'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function validateStepOne(): boolean {
    const errs: Errors = {}
    if (!cliente.trim()) errs.cliente = 'La empresa o cliente es obligatorio'
    if (esEmpresaObligatoria && !nroEmpresa.trim()) {
      errs.nroEmpresa = 'El Número de Empresa es estrictamente obligatorio para esta empresa'
    }
    if (cliente === 'Particular' && !clienteParticular.trim()) {
      errs.clienteParticular = 'El nombre del cliente particular es obligatorio'
    }
    if (cliente === 'Particular' && !telefono.trim()) {
      errs.telefono = 'El número de teléfono es obligatorio para clientes particulares'
    }
    if (telefono && !/^\d+$/.test(telefono)) {
      errs.telefono = 'El número de teléfono solo puede contener números'
    }
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function validateStepTwo(): boolean {
    const errs: Errors = {}
    if (!tipo) errs.tipo = 'El tipo de ingreso es obligatorio'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  function normalizarNumeroEmpresa(value: string) {
    return value.trim().replace(/\s+/g, ' ').toLocaleUpperCase('es-AR')
  }

  function findDuplicateOrder() {
    const numeroEmpresa = normalizarNumeroEmpresa(nroEmpresa)
    if (!numeroEmpresa || cliente === 'Particular') return undefined
    return existingOrders.find(item =>
      item.cliente === cliente &&
      normalizarNumeroEmpresa(item.nroEmpresa) === numeroEmpresa &&
      (!isEdit || item.id !== order?.id)
    )
  }

  // Controla la navegación del flujo y solo abre la confirmación en el último paso.
  function handlePreSubmit(e: FormEvent) {
    e.preventDefault()

    if (isEdit) {
      if (!validate()) return
      const duplicate = findDuplicateOrder()
      if (duplicate) {
        setDuplicateOrder(duplicate)
        return
      }
      abrirConfirmacion()
      return
    }

    if (step === 1) {
      if (!validateStepOne()) return
      const duplicate = findDuplicateOrder()
      if (duplicate) {
        setDuplicateOrder(duplicate)
        return
      }
      setStep(2)
      return
    }

    if (step === 2) {
      if (!validateStepTwo()) return
      setStep(3)
      return
    }

    if (!validate()) return
    abrirConfirmacion()
  }

  function acceptDuplicateWarning() {
    setDuplicateOrder(null)
    if (isEdit) abrirConfirmacion()
    else setStep(2)
  }

  function goBack(targetStep: 1 | 2) {
    setErrors({})
    setSaveError('')
    setStep(targetStep)
  }

  function resetFlow() {
    const initialClient = defaultCompany?.nombre ?? 'Particular'
    setStep(1)
    setCliente(initialClient)
    setEmpresaId(defaultCompany?.id ?? null)
    setClienteParticular('')
    setTelefono('')
    setNroEmpresa('')
    setTipo('presupuesto')
    setProducto('')
    setProductoId(null)
    setDefecto('No Funciona')
    setSerie('no tiene')
    setCondicion('con uso')
    setAccesorios('Sin accesorios')
    setInforme('')
    setShowProductList(false)
    setProductInputArmed(false)
    setErrors({})
    setDuplicateOrder(null)
    setShowConfirmModal(false)
    setSaveError('')
  }

  function cancelConfirmation() {
    if (isEdit) {
      setShowConfirmModal(false)
      setSaveError('')
      return
    }
    resetFlow()
  }

  function abrirConfirmacion() {
    setCountdown(5)
    setShowConfirmModal(true)
  }

  // Confirma el guardado definitivo de la orden
  async function ejecutarGuardado(imprimir = false) {
    setSaveError('')
    const printWindow = imprimir ? window.open('', '_blank', 'width=240,height=850') : null
    const savedOrder: Omit<Order, 'id'> = {
      nroOTV: nroOTVActual,
      nroEmpresa: nroEmpresa.trim(),
      fecha: order?.fecha ?? today,
      cliente,
      empresaId,
      clienteParticular: clienteParticular.trim(),
      telefono: telefono.trim(),
      producto: producto.trim(),
      productoId,
      defecto: defecto.trim(),
      tipo,
      estado: order?.estado ?? 'en_proceso',
      serie: serie.trim(),
      condicion: condicion.trim(),
      accesorios: accesorios.trim(),
      costoVerif: order?.costoVerif ?? 0,
      costoRep: order?.costoRep ?? 0,
      costoLimp: order?.costoLimp ?? 0,
      informe: informe.trim(),
    }
    try {
      const persistedOrder = await onSave(savedOrder)
      if (imprimir) imprimirComprobante(persistedOrder, printWindow)
      setShowConfirmModal(false)
    } catch (error) {
      printWindow?.close()
      setSaveError(error instanceof Error ? error.message : 'No se pudo guardar la orden')
    }
  }

  const fieldClass = (field: string) =>
    `w-full px-4 py-3 rounded-xl border text-base outline-none transition-all font-medium ${errors[field] ? 'border-red-400 bg-red-50 text-red-900' : 'border-[#D1CBC0] bg-[#FAFAF8] text-[#1A1410]'}`

  const label = (text: string, required = false) => (
    <label className="block text-sm font-semibold mb-2 uppercase tracking-wider" style={{ color: '#5A5248' }}>
      {text}{required && <span className="ml-1 text-red-600 font-bold">*</span>}
    </label>
  )

  const errMsg = (field: string) => errors[field]
    ? <p className="text-sm mt-1.5 font-semibold text-red-600">{errors[field]}</p>
    : null

  const getTipoLabel = (t: OrderType) => {
    if (t === 'garantia') return 'Garantía'
    if (t === 'reingreso') return 'Reingreso'
    return 'Presupuesto'
  }

  const typeSelector = (
    <div>
      {label('Tipo de ingreso del equipo', true)}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {([
          { val: 'presupuesto', label: 'Presupuesto' },
          { val: 'garantia', label: 'Garantía' },
          { val: 'reingreso', label: 'Reingreso' },
        ] as { val: OrderType; label: string }[]).map(item => {
          const activo = tipo === item.val
          return (
            <button
              key={item.val}
              type="button"
              onClick={() => {
                setTipo(item.val)
                setErrors(v => ({ ...v, tipo: undefined }))
              }}
              className={`py-3 px-3 rounded-xl border text-base font-semibold transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 transform hover:scale-[1.02] active:scale-[0.98] ${activo
                ? 'bg-[#1E3A5F] text-white border-[#1E3A5F] shadow-sm'
                : 'bg-[#FAFAF8] text-[#5A5248] border-[#D1CBC0] hover:bg-white'
                }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${activo ? 'bg-white' : 'bg-[#D1CBC0]'}`} />
              {item.label}
            </button>
          )
        })}
      </div>
      {errMsg('tipo')}
    </div>
  )

  return (
    <div className="p-4 sm:p-6 lg:p-10 max-w-3xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight" style={{ color: '#1A1410' }}>
          {isEdit ? 'Modificar orden' : 'Nueva orden de trabajo'}
        </h1>
        {!isEdit && (
          <p className="text-base md:text-lg mt-1 font-medium" style={{ color: '#6B6057' }}>
            El número OTV se asignará automáticamente al guardar y nunca se reutilizará.
          </p>
        )}
        {isEdit && (
          <p className="text-base md:text-lg mt-1 font-medium" style={{ color: '#6B6057' }}>
            <span className="font-mono font-bold text-[#1E3A5F]">{order.nroOTV}</span> · Registrada el <span className="font-semibold text-[#1A1410]">{order.fecha}</span>
          </p>
        )}
      </div>

      {!isEdit && (
        <nav className="mb-6 rounded-2xl border bg-white p-3 sm:p-4 shadow-xs" style={{ borderColor: '#E8E4DC' }} aria-label={`Paso ${step} de 3`}>
          <ol className="grid grid-cols-3 gap-2 sm:gap-3">
            {['Empresa y N° de Orden', 'Tipo de Ingreso', 'Datos de la Orden'].map((title, index) => {
              const number = index + 1
              const active = step === number
              const completed = step > number
              return (
                <li
                  key={title}
                  aria-current={active ? 'step' : undefined}
                  className={`min-w-0 rounded-xl border px-2 py-3 sm:px-4 ${active
                    ? 'border-[#1E3A5F] bg-[#EEF3F9] text-[#1E3A5F]'
                    : completed
                      ? 'border-[#BFD5C5] bg-[#F1F8F3] text-[#2E5A3F]'
                      : 'border-[#E8E4DC] bg-[#FAFAF8] text-[#82796F]'
                    }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${active
                      ? 'bg-[#1E3A5F] text-white'
                      : completed
                        ? 'bg-[#2E5A3F] text-white'
                        : 'bg-[#E8E4DC] text-[#6B6057]'
                      }`}>
                      {completed ? '✓' : number}
                    </span>
                    <span className="hidden text-xs font-semibold uppercase tracking-wide sm:block">Paso {number}</span>
                  </div>
                  <p className="mt-2 text-[11px] font-bold leading-tight sm:text-sm">{title}</p>
                </li>
              )
            })}
          </ol>
        </nav>
      )}

      <form onSubmit={handlePreSubmit} className="space-y-7">
        {/* Paso 1: empresa y número de orden. En edición se conserva el formulario completo. */}
        {(isEdit || step === 1) && (
        <Section title={isEdit ? 'Datos del cliente' : 'Empresa y número de orden'}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              {label('Empresa / Cliente', true)}
              <select
                value={cliente}
                onChange={e => {
                  setCliente(e.target.value)
                  const company = companies.find(item => item.nombre === e.target.value)
                  setEmpresaId(company?.id ?? null)
                  setNroEmpresa('')
                  setProducto('')
                  setProductoId(null)
                  setTelefono('')
                  setClienteParticular('')
                  setErrors(v => ({ ...v, cliente: undefined, nroEmpresa: undefined }))
                }}
                className={fieldClass('cliente')}
                style={{ color: '#1A1410' }}
              >
                {companies.map(company => <option key={company.id} value={company.nombre}>{company.nombre}</option>)}
                <option value="Particular">Particular</option>
              </select>
            </div>
            <div>
              {label('Nro. de orden empresa', esEmpresaObligatoria)}
              <input
                type="text"
                inputMode="numeric"
                enterKeyHint="done"
                value={nroEmpresa}
                onChange={e => {
                  setNroEmpresa(e.target.value)
                  setErrors(v => ({ ...v, nroEmpresa: undefined }))
                }}
                className={`${fieldClass('nroEmpresa')} font-mono font-bold`}
                placeholder={esEmpresaObligatoria ? 'Obligatorio (ej. 0001)' : 'Opcional'}
              />
              {errMsg('nroEmpresa')}
            </div>
          </div>
          {cliente === 'Particular' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
              <div>
                {label('Nombre del cliente particular', true)}
                <input
                  type="text"
                  value={clienteParticular}
                  onChange={e => {
                    setClienteParticular(e.target.value)
                    setErrors(v => ({ ...v, clienteParticular: undefined }))
                  }}
                  className={fieldClass('clienteParticular')}
                  placeholder="Nombre y apellido"
                />
                {errMsg('clienteParticular')}
              </div>
              <div>
                {label('Número de teléfono', true)}
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={telefono}
                  onChange={e => {
                    setTelefono(e.target.value.replace(/\D/g, ''))
                    setErrors(v => ({ ...v, telefono: undefined }))
                  }}
                  className={fieldClass('telefono')}
                  placeholder="Obligatorio para particulares"
                />
                {errMsg('telefono')}
              </div>
            </div>
          )}

          {duplicateOrder && (
            <div className="fixed inset-0 flex items-center justify-center z-[60] p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
              <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border overflow-hidden" style={{ borderColor: '#E8E4DC' }}>
                <div className="p-6 border-b" style={{ borderColor: '#E8E4DC', background: '#FFF8E7' }}>
                  <h3 className="font-bold text-xl" style={{ color: '#92400E' }}>Número de empresa repetido</h3>
                  <p className="text-base mt-3 leading-relaxed" style={{ color: '#4A4238' }}>
                    La OTV <strong className="font-mono">{duplicateOrder.nroOTV}</strong> ya tiene el número de empresa <strong className="font-mono">{nroEmpresa.trim()}</strong>.
                    Puede continuar y guardar la nueva orden.
                  </p>
                </div>
                <div className="p-5 flex justify-end" style={{ background: '#F8F6F2' }}>
                  <button
                    type="button"
                    onClick={acceptDuplicateWarning}
                    className="px-5 py-2.5 rounded-xl font-bold text-white"
                    style={{ background: '#1E3A5F' }}
                  >
                    Aceptar
                  </button>
                </div>
              </div>
            </div>
          )}
        </Section>
        )}

        {!isEdit && step === 2 && (
          <Section title="Tipo de ingreso">
            {typeSelector}
          </Section>
        )}

        {/* Sección 2: Datos del producto */}
        {(isEdit || step === 3) && (
        <Section title="Datos del producto">
          {/* PRIMER CAMPO INICIAL: Selector de Tipo de Ingreso */}
          {isEdit && <div className="mb-6 pb-6 border-b" style={{ borderColor: '#F0EDE8' }}>{typeSelector}</div>}

          {/* Campo: Producto */}
          <div ref={productFieldRef} className="relative">
            {label('Producto / Equipo', true)}
            <input
              type="text"
              inputMode={productInputArmed ? 'text' : 'none'}
              value={producto}
              onChange={e => handleProductInput(e.target.value)}
              onPointerDown={e => {
                if (e.pointerType === 'touch' && !productInputArmed) {
                  e.preventDefault()
                  setShowProductList(true)
                  setProductInputArmed(true)
                }
              }}
              onFocus={() => setShowProductList(true)}
              onBlur={() => setTimeout(() => {
                setShowProductList(false)
                setProductInputArmed(false)
              }, 200)}
              className={fieldClass('producto')}
              placeholder="Seleccione o escriba el equipo..."
            />
            {errMsg('producto')}
            {showProductList && filteredProducts.length > 0 && (
              <div
                className="absolute z-10 mt-1.5 w-full bg-white rounded-xl border shadow-xl overflow-y-auto overscroll-contain"
                style={{ borderColor: '#E8E4DC', maxHeight: '336px' }}
              >
                {filteredProducts.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectProduct(p)}
                    className="w-full min-h-12 px-5 py-2 text-left text-base hover:bg-[#F8F6F2] transition-all flex justify-between items-center cursor-pointer"
                    style={{ color: '#1A1410' }}
                  >
                    <span className="font-semibold">{p.nombre}</span>
                  </button>
                ))}
              </div>
            )}
            {showProductList && filteredProducts.length === 0 && (
              <div className="absolute z-10 mt-1.5 w-full bg-white rounded-xl border shadow-xl p-4 text-sm font-semibold text-[#6B6057]" style={{ borderColor: '#E8E4DC' }}>
                No hay productos del catálogo para {cliente}. Puede escribir el producto manualmente.
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
            <div>
              {label('Número de serie')}
              <input
                type="text"
                value={serie}
                maxLength={50}
                placeholder="Número de serie..."
                onChange={e => setSerie(e.target.value)}
                className={`${fieldClass('serie')} font-mono`}
              />
            </div>
            <div>
              {label('Condición física')}
              <input
                type="text"
                value={condicion}
                maxLength={100}
                placeholder="Ej. Con uso, Como nuevo..."
                onChange={e => setCondicion(e.target.value)}
                className={fieldClass('condicion')}
              />
            </div>
          </div>

          <div className="mt-5">
            {label('Accesorios incluidos')}
            <input
              type="text"
              value={accesorios}
              maxLength={200}
              placeholder="Ej. Control remoto, cables..."
              onChange={e => setAccesorios(e.target.value)}
              className={fieldClass('accesorios')}
            />
          </div>

          <div className="mt-5">
            {label('Defecto reportado', true)}
            <textarea
              value={defecto}
              maxLength={500}
              rows={3}
              placeholder="Descripción del defecto reportado..."
              onChange={e => {
                setDefecto(e.target.value)
                setErrors(v => ({ ...v, defecto: undefined }))
              }}
              className={`${fieldClass('defecto')} resize-none`}
            />
            {errMsg('defecto')}
          </div>
        </Section>
        )}

        {isEdit && (
          <Section title="Informe técnico de reparación">
            <textarea
              value={informe}
              maxLength={1000}
              rows={4}
              onChange={e => setInforme(e.target.value)}
              placeholder="Detalle de informe técnico y reparaciones realizadas..."
              className="w-full px-4 py-3 rounded-xl border text-base outline-none resize-none font-medium"
              style={{ borderColor: '#D1CBC0', background: '#FAFAF8', color: '#1A1410' }}
            />
          </Section>
        )}

        {/* Navegación del flujo. La edición conserva sus acciones tradicionales. */}
        {isEdit ? (
          <div className="flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 pt-3">
            <button
              type="button"
              onClick={onCancel}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl text-base md:text-lg font-semibold transition-all cursor-pointer"
              style={{ color: '#5A5248', border: '1px solid #D1CBC0', background: 'white' }}
              onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
              onMouseLeave={e => (e.currentTarget.style.background = 'white')}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl text-base md:text-lg font-bold transition-all shadow-sm cursor-pointer"
              style={{ background: '#1E3A5F', color: 'white' }}
              onMouseEnter={e => (e.currentTarget.style.background = '#2D5186')}
              onMouseLeave={e => (e.currentTarget.style.background = '#1E3A5F')}
            >
              Guardar cambios
            </button>
          </div>
        ) : (
          <div className={`flex flex-col-reverse sm:flex-row gap-3 sm:gap-4 pt-3 ${step === 1 ? 'sm:justify-end' : 'sm:justify-between'}`}>
            {step > 1 && (
              <button
                type="button"
                onClick={() => goBack(step === 3 ? 2 : 1)}
                className="w-full sm:w-auto px-8 py-3.5 rounded-xl text-base md:text-lg font-semibold transition-all cursor-pointer"
                style={{ color: '#5A5248', border: '1px solid #D1CBC0', background: 'white' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
                onMouseLeave={e => (e.currentTarget.style.background = 'white')}
              >
                Atrás
              </button>
            )}
            <button
              type="submit"
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl text-base md:text-lg font-bold transition-all shadow-sm cursor-pointer"
              style={{ background: '#1E3A5F', color: 'white' }}
              onMouseEnter={e => (e.currentTarget.style.background = '#2D5186')}
              onMouseLeave={e => (e.currentTarget.style.background = '#1E3A5F')}
            >
              {step === 3 ? 'Finalizar' : 'Siguiente'}
            </button>
          </div>
        )}
      </form>

      {/* MODAL DE CONFIRMACIÓN CON RESUMEN Y BOTONES DE ACCIÓN */}
      {showConfirmModal && (
        <div className="fixed inset-0 flex items-center justify-center z-50 p-4" style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border overflow-hidden animate-in fade-in zoom-in-95 duration-150" style={{ borderColor: '#E8E4DC' }}>
            {/* Cabecera del Modal */}
            <div className="p-6 md:p-7 border-b" style={{ borderColor: '#E8E4DC', background: '#F8F6F2' }}>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: '#1E3A5F' }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                    <rect x="2" y="5" width="20" height="14" rx="2" stroke="white" strokeWidth="2.2" />
                    <circle cx="12" cy="12" r="2.5" fill="white" />
                  </svg>
                </div>
                <h3 className="font-bold text-xl md:text-2xl" style={{ color: '#1A1410' }}>
                  Confirmar Guardado
                </h3>
              </div>
              <p className="text-base md:text-lg font-medium mt-2 leading-snug" style={{ color: '#4A4238' }}>
                {isEdit ? (
                  <>¿Desea guardar los cambios de la orden <strong className="font-mono font-bold text-[#1E3A5F]">{nroOTVActual}</strong>?</>
                ) : (
                  <>¿Desea guardar la nueva orden? El número OTV se asignará al confirmar.</>
                )}
              </p>
            </div>

            {/* Resumen de la Orden */}
            <div className="p-6 md:p-7 space-y-3.5 max-h-[55vh] overflow-y-auto">
              <div className="bg-[#FAF9F6] p-4 rounded-xl border space-y-2.5 text-sm md:text-base" style={{ borderColor: '#E8E4DC' }}>
                <div className="flex justify-between border-b pb-2" style={{ borderColor: '#EFECE6' }}>
                  <span className="font-medium text-[#6B6057]">Tipo de Ingreso:</span>
                  <span
                    className="font-bold text-xs uppercase px-2.5 py-0.5 rounded-md"
                    style={{
                      background: tipo === 'garantia' ? '#EDE9FE' : tipo === 'reingreso' ? '#FEF3C7' : '#E0E7FF',
                      color: tipo === 'garantia' ? '#6D28D9' : tipo === 'reingreso' ? '#92400E' : '#1E3A5F',
                    }}
                  >
                    {getTipoLabel(tipo)}
                  </span>
                </div>
                <div className="flex justify-between border-b pb-2" style={{ borderColor: '#EFECE6' }}>
                  <span className="font-medium text-[#6B6057]">Empresa / Cliente:</span>
                  <span className="font-bold text-[#1A1410]">{cliente === 'Particular' ? (clienteParticular || 'Particular') : cliente}</span>
                </div>
                {nroEmpresa && (
                  <div className="flex justify-between border-b pb-2" style={{ borderColor: '#EFECE6' }}>
                    <span className="font-medium text-[#6B6057]">Nro. Orden Empresa:</span>
                    <span className="font-mono font-bold text-[#1A1410]">{nroEmpresa}</span>
                  </div>
                )}

                {telefono && (
                  <div className="flex justify-between border-b pb-2" style={{ borderColor: '#EFECE6' }}>
                    <span className="font-medium text-[#6B6057]">Teléfono:</span>
                    <span className="font-mono font-bold text-[#1A1410]">{telefono}</span>
                  </div>
                )}
                <div className="flex justify-between border-b pb-2" style={{ borderColor: '#EFECE6' }}>
                  <span className="font-medium text-[#6B6057]">Producto:</span>
                  <span className="font-bold text-[#1A1410]">{producto}</span>
                </div>
                {serie && (
                  <div className="flex justify-between border-b pb-2" style={{ borderColor: '#EFECE6' }}>
                    <span className="font-medium text-[#6B6057]">Número de Serie:</span>
                    <span className="font-mono text-[#1A1410]">{serie}</span>
                  </div>
                )}
                <div>
                  <span className="font-medium text-[#6B6057] block mb-0.5">Defecto Reportado:</span>
                  <span className="text-[#1A1410] font-medium leading-relaxed block">{defecto}</span>
                </div>
              </div>
            </div>

            {/* Acciones del Modal: guardado, impresión o cancelación del flujo. */}
            <div className="p-6 border-t flex flex-col sm:flex-row gap-3 justify-end items-center" style={{ borderColor: '#E8E4DC', background: '#F8F6F2' }}>
              <button
                type="button"
                onClick={cancelConfirmation}
                className="w-full sm:w-auto px-5 py-3 rounded-xl text-base font-semibold transition-all cursor-pointer text-center order-3 sm:order-1"
                style={{ color: '#5A5248', border: '1px solid #D1CBC0', background: 'white' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#F0EDE8')}
                onMouseLeave={e => (e.currentTarget.style.background = 'white')}
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={countdown > 0}
                onClick={() => ejecutarGuardado(false)}
                className="w-full sm:w-auto px-6 py-3 rounded-xl text-base font-bold transition-all shadow-xs text-center order-1 sm:order-2"
                style={{
                  background: countdown > 0 ? '#C5BEB3' : '#1E3A5F',
                  color: 'white',
                  cursor: countdown > 0 ? 'not-allowed' : 'pointer',
                }}
                onMouseEnter={e => { if (countdown === 0) e.currentTarget.style.background = '#2D5186' }}
                onMouseLeave={e => { if (countdown === 0) e.currentTarget.style.background = '#1E3A5F' }}
              >
                {countdown > 0 ? `Guardar (${countdown}s)` : 'Guardar'}
              </button>

              <button
                type="button"
                onClick={() => ejecutarGuardado(true)}
                className="w-full sm:w-auto px-6 py-3 rounded-xl text-base font-bold transition-all shadow-xs cursor-pointer text-center order-2 sm:order-3"
                style={{ background: '#2E5A3F', color: 'white' }}
                onMouseEnter={e => (e.currentTarget.style.background = '#234430')}
                onMouseLeave={e => (e.currentTarget.style.background = '#2E5A3F')}
              >
                Guardar e imprimir
              </button>
              {saveError && (
                <p className="w-full text-sm font-semibold text-red-600 sm:absolute sm:bottom-2 sm:left-6">
                  {saveError}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border p-4 sm:p-6 lg:p-8 shadow-xs" style={{ borderColor: '#E8E4DC' }}>
      <h3 className="text-sm font-bold uppercase tracking-wider mb-5 pb-3 border-b" style={{ color: '#5A5248', borderColor: '#F0EDE8' }}>
        {title}
      </h3>
      {children}
    </div>
  )
}
