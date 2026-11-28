import type { ReactNode } from 'react'

export type ToastKind = 'success' | 'error' | 'info'

export function AppSkeleton() {
  return (
    <div className="min-h-full p-4 sm:p-6 lg:p-10" aria-busy="true" aria-label="Cargando contenido">
      <div className="max-w-7xl mx-auto animate-pulse">
        <div className="h-8 sm:h-10 w-52 sm:w-72 rounded-xl bg-[#E5E0D8]" />
        <div className="h-4 w-40 sm:w-56 rounded-lg bg-[#EEEAE4] mt-3" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mt-8">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-28 sm:h-32 rounded-2xl bg-white border border-[#E8E4DC] p-5">
              <div className="h-3 w-2/3 rounded bg-[#E5E0D8]" />
              <div className="h-8 w-1/3 rounded bg-[#EEEAE4] mt-5" />
            </div>
          ))}
        </div>
        <div className="mt-5 rounded-2xl bg-white border border-[#E8E4DC] overflow-hidden">
          <div className="h-14 bg-[#F3F0EB] border-b border-[#E8E4DC]" />
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-14 border-b border-[#F0EDE8] flex items-center gap-4 px-5">
              <div className="h-3 w-20 rounded bg-[#E5E0D8]" />
              <div className="h-3 flex-1 rounded bg-[#EEEAE4]" />
              <div className="h-3 w-16 rounded bg-[#E5E0D8]" />
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm font-semibold text-[#6B6057]">Verificando sesión y cargando información…</p>
      </div>
    </div>
  )
}

interface StateProps {
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  icon?: ReactNode
}

export function EmptyState({ title, description, actionLabel, onAction, icon }: StateProps) {
  return (
    <div className="px-5 py-12 sm:py-16 text-center flex flex-col items-center">
      <div className="w-12 h-12 rounded-2xl bg-[#F0EDE8] text-[#6B6057] flex items-center justify-center text-2xl" aria-hidden="true">
        {icon ?? '—'}
      </div>
      <h3 className="mt-4 text-lg font-bold text-[#1A1410]">{title}</h3>
      <p className="mt-1 max-w-md text-sm sm:text-base text-[#6B6057]">{description}</p>
      {actionLabel && onAction && (
        <button type="button" onClick={onAction} className="mt-5 px-5 py-2.5 rounded-xl bg-[#1E3A5F] text-white font-semibold">
          {actionLabel}
        </button>
      )}
    </div>
  )
}

export function ErrorState({ title, description, actionLabel = 'Reintentar', onAction }: StateProps) {
  return (
    <div className="px-5 py-12 sm:py-16 text-center flex flex-col items-center" role="alert">
      <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center text-xl font-bold" aria-hidden="true">!</div>
      <h3 className="mt-4 text-lg font-bold text-[#1A1410]">{title}</h3>
      <p className="mt-1 max-w-md text-sm sm:text-base text-[#6B6057]">{description}</p>
      {onAction && (
        <button type="button" onClick={onAction} className="mt-5 px-5 py-2.5 rounded-xl bg-[#1E3A5F] text-white font-semibold">
          {actionLabel}
        </button>
      )}
    </div>
  )
}

export function LoadingRows({ rows = 6, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Cargando registros">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="min-h-12 border-b border-[#F0EDE8] grid gap-3 px-5 py-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }, (_, column) => <div key={column} className="h-3 rounded bg-[#E9E5DE]" />)}
        </div>
      ))}
    </div>
  )
}
