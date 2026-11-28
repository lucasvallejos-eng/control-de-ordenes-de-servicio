import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import type { Company, User, Role } from '../data/mock'
import { EmptyState, ErrorState, LoadingRows, type ToastKind } from './Feedback'

interface Props {
  onToast: (message: string, kind?: ToastKind) => void
}

const roles: Array<{ value: Exclude<Role, 'superadmin'>; label: string }> = [
  { value: 'admin', label: 'Admin' },
  { value: 'tecnico', label: 'Técnico' },
  { value: 'visitante', label: 'Visitante' },
]

type UserForm = {
  username: string
  nombres: string
  apellidos: string
  password: string
  role: Exclude<Role, 'superadmin'>
  empresaIds: number[]
}

const emptyUserForm = (): UserForm => ({
  username: '', nombres: '', apellidos: '', password: '', role: 'visitante', empresaIds: [],
})

export default function AdminManagement({ onToast }: Props) {
  const [companies, setCompanies] = useState<Company[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [companyName, setCompanyName] = useState('')
  const [form, setForm] = useState<UserForm>(emptyUserForm)
  const [editingUserId, setEditingUserId] = useState<number | null>(null)
  const [editingForm, setEditingForm] = useState<UserForm>(emptyUserForm)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showEditingPassword, setShowEditingPassword] = useState(false)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  async function load(showLoading = false) {
    if (showLoading) setStatus('loading')
    const [companiesResponse, usersResponse] = await Promise.all([
      fetch('/database/api/empresas/'),
      fetch('/database/api/usuarios/'),
    ])
    if (!companiesResponse.ok || !usersResponse.ok) throw new Error('No se pudo cargar la administración')
    setCompanies(await companiesResponse.json())
    setUsers(await usersResponse.json())
    setStatus('ready')
  }

  useEffect(() => {
    load(true).catch(() => setStatus('error'))
  }, [])

  async function createCompany() {
    const nombre = companyName.trim()
    if (!nombre) return
    const response = await fetch('/database/api/empresas/crear/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre }),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'No se pudo crear la empresa')
    setCompanyName('')
    await load()
    onToast('Empresa creada correctamente')
  }

  async function createUser() {
    const response = await fetch('/database/api/usuarios/crear/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'No se pudo crear el usuario')
    setForm(emptyUserForm())
    await load()
    onToast('Usuario creado correctamente')
  }

  async function removeCompany(id: number) {
    if (!window.confirm('¿Eliminar esta empresa?')) return
    const response = await fetch(`/database/api/empresas/${id}/`, { method: 'DELETE' })
    if (!response.ok) throw new Error('No se pudo eliminar la empresa')
    await load()
    onToast('Empresa eliminada correctamente')
  }

  async function editCompany(company: Company) {
    const nombre = window.prompt('Nombre de la empresa', company.nombre)?.trim()
    if (!nombre || nombre === company.nombre) return
    const response = await fetch(`/database/api/empresas/${company.id}/`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre }),
    })
    if (!response.ok) throw new Error('No se pudo modificar la empresa')
    await load()
    onToast('Empresa actualizada correctamente')
  }

  async function removeUser(id: number) {
    if (!window.confirm('¿Eliminar este usuario?')) return
    const response = await fetch(`/database/api/usuarios/${id}/`, { method: 'DELETE' })
    if (!response.ok) throw new Error('No se pudo eliminar el usuario')
    await load()
    onToast('Usuario eliminado correctamente')
  }

  function startEditUser(item: User) {
    if (item.role === 'superadmin') return
    setEditingUserId(item.id)
    setEditingForm({
      username: item.username,
      nombres: item.nombres || item.name,
      apellidos: item.apellidos || '',
      password: '',
      role: item.role as Exclude<Role, 'superadmin'>,
      empresaIds: item.empresas?.map(company => company.id) || [],
    })
    setShowEditingPassword(false)
  }

  async function saveUser() {
    if (editingUserId === null) return
    const response = await fetch(`/database/api/usuarios/${editingUserId}/`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editingForm),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'No se pudo modificar el usuario')
    setEditingUserId(null)
    await load()
    onToast('Usuario actualizado correctamente')
  }

  const updateForm = <T extends UserForm>(setter: Dispatch<SetStateAction<T>>, key: keyof T, value: string | number[]) => {
    setter(current => ({ ...current, [key]: value }))
  }

  const userFormFields = (
    value: UserForm,
    setter: Dispatch<SetStateAction<UserForm>>,
    showPassword: boolean,
    setShowPassword: Dispatch<SetStateAction<boolean>>,
  ) => (
    <>
      {(['username', 'nombres', 'apellidos', 'password'] as const).map(key => (
        key === 'password' ? (
          <div key={key} className="relative">
            <input
              className="w-full border border-[#D9D3C9] bg-[#FCFBF9] rounded-xl px-3 py-2 pr-20 text-sm transition focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15"
              type={showPassword ? 'text' : 'password'}
              placeholder="Contraseña"
              value={value[key]}
              minLength={8}
              pattern="^(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,}$"
              title="Mínimo 8 caracteres, un número y un carácter especial"
              onChange={e => updateForm(setter, key, e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword(current => !current)}
              className="absolute inset-y-0 right-3 text-sm font-semibold text-[#1E3A5F] hover:text-[#315783]"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
        ) : (
          <input
            key={key}
            className="border border-[#D9D3C9] bg-[#FCFBF9] rounded-xl px-3 py-2 text-sm transition placeholder:text-[#928A80] focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15"
            type="text"
            placeholder={key}
            value={value[key]}
            onChange={e => updateForm(setter, key, e.target.value)}
          />
        )
      ))}
      <select aria-label="Rol" className="border border-[#D9D3C9] bg-[#FCFBF9] rounded-xl px-3 py-2 text-sm transition focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15" value={value.role} onChange={e => updateForm(setter, 'role', e.target.value)}>
        {roles.map(role => <option key={role.value} value={role.value}>{role.label}</option>)}
      </select>
      {value.role === 'visitante' && (
        <select aria-label="Empresas asignadas" className="min-h-24 border border-[#D9D3C9] bg-[#FCFBF9] rounded-xl px-3 py-2 text-sm transition focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15" multiple value={value.empresaIds.map(String)} onChange={e => updateForm(setter, 'empresaIds', Array.from(e.target.selectedOptions, option => Number(option.value)))}>
          {companies.map(company => <option key={company.id} value={company.id}>{company.nombre}</option>)}
        </select>
      )}
    </>
  )

  if (status === 'error') {
    return <div className="min-h-full flex items-center justify-center p-5"><ErrorState title="No se pudo cargar la administración" description="No se realizó ningún cambio. Comprueba la conexión y vuelve a intentarlo." onAction={() => load(true).catch(() => setStatus('error'))} /></div>
  }

  return (
    <div className="p-4 sm:p-6 lg:p-10 space-y-6 sm:space-y-7 max-w-7xl mx-auto">
      <div className="pb-1">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A8176]">Configuración del sistema</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight" style={{ color: '#1A1410' }}>Administración</h1>
        <p className="mt-1 text-sm" style={{ color: '#6B6057' }}>Gestiona empresas y usuarios del sistema.</p>
      </div>
      <section className="bg-white rounded-2xl border p-5 sm:p-7 space-y-5 shadow-[0_2px_12px_rgba(35,30,24,0.035)]" style={{ borderColor: '#E8E4DC' }}>
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="text-lg font-bold">Empresas</h2><p className="mt-1 text-sm text-[#82796F]">Organizaciones con acceso al servicio.</p></div>
          <span className="rounded-full bg-[#F4F1EC] px-3 py-1 text-xs font-semibold text-[#6B6057]">{companies.length}</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input aria-label="Nombre de empresa" className="border border-[#D9D3C9] bg-[#FCFBF9] rounded-xl px-3 py-2 flex-1 text-sm placeholder:text-[#928A80] focus:border-[#1E3A5F] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/15" placeholder="Nombre de empresa" value={companyName} onChange={e => setCompanyName(e.target.value)} />
          <button className="px-5 py-2.5 rounded-xl bg-[#1E3A5F] text-white text-sm font-semibold shadow-sm transition hover:bg-[#294B75] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/30" onClick={() => createCompany().catch(e => onToast(e.message, 'error'))}>Crear empresa</button>
        </div>
        {status === 'loading' ? <LoadingRows rows={3} columns={2} /> : companies.length === 0 ? (
          <EmptyState title="No hay empresas" description="Crea una empresa para poder asignarla a nuevos usuarios y órdenes." />
        ) : <div className="flex flex-wrap gap-2">
          {companies.map(company => (
            <div key={company.id} className="border border-[#E8E4DC] bg-[#FCFBF9] rounded-xl px-3.5 py-2.5 flex items-center gap-3">
              <span className="text-sm font-medium">{company.nombre}</span>
              <button className="rounded-lg px-2 py-1 text-[#1E3A5F] text-xs font-semibold hover:bg-[#EAF0F7]" onClick={() => editCompany(company).catch(e => onToast(e.message, 'error'))}>Editar</button>
              <button className="rounded-lg px-2 py-1 text-[#A33A32] text-xs font-semibold hover:bg-[#FCEFED]" onClick={() => removeCompany(company.id).catch(e => onToast(e.message, 'error'))}>Eliminar</button>
            </div>
          ))}
        </div>}
      </section>
      <section className="bg-white rounded-2xl border p-5 sm:p-7 space-y-5 shadow-[0_2px_12px_rgba(35,30,24,0.035)]" style={{ borderColor: '#E8E4DC' }}>
        <div className="flex items-start justify-between gap-4">
          <div><h2 className="text-lg font-bold">Usuarios</h2><p className="mt-1 text-sm text-[#82796F]">Crea accesos y asigna permisos por empresa.</p></div>
          <span className="rounded-full bg-[#F4F1EC] px-3 py-1 text-xs font-semibold text-[#6B6057]">{users.length}</span>
        </div>
        <div className="rounded-xl bg-[#F7F6F3] px-4 py-3 text-sm text-[#645C52]">
          <span className="font-semibold text-[#39332D]">Nuevo usuario</span>
          <p className="mt-1 text-xs">La contraseña debe tener al menos 8 caracteres, un número y un carácter especial.</p>
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          {userFormFields(form, setForm, showNewPassword, setShowNewPassword)}
        </div>
        {form.role === 'visitante' && <p className="-mt-2 text-xs text-[#82796F]">Para asignar varias empresas, mantén presionada la tecla Ctrl al seleccionarlas.</p>}
        <button className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#1E3A5F] text-white text-sm font-semibold shadow-sm transition hover:bg-[#294B75] focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/30" onClick={() => createUser().catch(e => onToast(e.message, 'error'))}>Crear usuario</button>
        {editingUserId !== null && (
          <div className="border-t pt-5 space-y-3">
            <h3 className="font-bold">Editar usuario</h3>
            <div className="grid md:grid-cols-2 gap-3">{userFormFields(editingForm, setEditingForm, showEditingPassword, setShowEditingPassword)}</div>
            <p className="text-sm text-gray-500">Deja la contraseña vacía para conservar la actual.</p>
            <div className="flex gap-3">
              <button className="px-4 py-2 rounded-lg bg-[#1E3A5F] text-white font-semibold" onClick={() => saveUser().catch(e => onToast(e.message, 'error'))}>Guardar cambios</button>
              <button className="px-4 py-2 rounded-lg border font-semibold" onClick={() => setEditingUserId(null)}>Cancelar</button>
            </div>
          </div>
        )}
        {status === 'loading' ? <LoadingRows rows={5} columns={3} /> : users.length === 0 ? (
          <EmptyState title="No hay usuarios" description="Los usuarios creados aparecerán en esta sección." />
        ) : <div className="overflow-hidden rounded-xl border border-[#E8E4DC] divide-y divide-[#EEEAE4]">
          {users.map(item => (
            <div key={item.id} className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 hover:bg-[#FCFBF9]">
              <div className="min-w-0"><strong className="text-sm">{item.username}</strong><span className="ml-3 text-sm text-[#82796F]">{item.name}</span><span className="ml-2 inline-flex rounded-full bg-[#EEF2F6] px-2 py-0.5 text-xs font-medium capitalize text-[#405670]">{item.role}</span></div>
              {item.role !== 'superadmin' && <div className="flex gap-2"><button className="rounded-lg px-3 py-1.5 text-[#1E3A5F] text-sm font-semibold hover:bg-[#EAF0F7]" onClick={() => startEditUser(item)}>Editar</button><button className="rounded-lg px-3 py-1.5 text-[#A33A32] text-sm font-semibold hover:bg-[#FCEFED]" onClick={() => removeUser(item.id).catch(e => onToast(e.message, 'error'))}>Eliminar</button></div>}
            </div>
          ))}
        </div>}
      </section>
    </div>
  )
}
