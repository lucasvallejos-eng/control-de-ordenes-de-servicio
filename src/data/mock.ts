export type Role = 'superadmin' | 'admin' | 'visitante' | 'admin_empresa_x' | 'tecnico'

export type OrderStatus =
  | 'finalizado'
  | 'en_proceso'

export type OrderType = 'presupuesto' | 'garantia' | 'reingreso'

export interface User {
  id: number
  name: string
  username: string
  role: Role
  nombres?: string
  apellidos?: string
  empresas?: Company[]
}

export interface Company {
  id: number
  nombre: string
}

export interface Product {
  id: number
  empresaId: number
  empresaNombre: string
  nombre: string
  costoVerif: number
  costoRep: number
  costoRepPresupuesto: number
  costoLimp: number
  descripcion: string
  activo: boolean
}

export interface Order {
  id: number
  nroOTV: string
  nroEmpresa: string
  fecha: string
  fechaFinalizacion?: string | null
  cliente: string
  empresaId?: number | null
  empresaNombre?: string
  clienteParticular: string
  producto: string
  productoId: number | null
  defecto: string
  tipo: OrderType
  estado: OrderStatus
  serie: string
  condicion: string
  accesorios: string
  costoVerif: number
  costoRep: number
  costoLimp: number
  informe: string
  telefono: string
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  finalizado: 'Finalizado',
  en_proceso: 'En proceso',
}

export const STATUS_COLORS: Record<OrderStatus, string> = {
  finalizado: 'bg-green-100 text-green-700',
  en_proceso: 'bg-amber-100 text-amber-700',
}

export const ROLE_LABELS: Record<Role, string> = {
  superadmin: 'Superadmin',
  admin: 'Administrador',
  visitante: 'Visitante',
  admin_empresa_x: 'Administrador Empresa X',
  tecnico: 'Técnico Empresa X',
}

export function formatCurrency(n: number): string {
  return '$ ' + n.toLocaleString('es-AR')
}
