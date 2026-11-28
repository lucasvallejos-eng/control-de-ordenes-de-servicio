interface Props {
  page: number
  pages: number
  total: number
  perPage: number
  onChange: (page: number) => void
}

export default function PaginationBar({ page, pages, total, perPage, onChange }: Props) {
  if (pages <= 1) return null

  const firstVisiblePage = Math.min(Math.max(page - 2, 1), Math.max(pages - 4, 1))
  const visiblePages = Array.from(
    { length: Math.min(5, pages) },
    (_, index) => firstVisiblePage + index,
  )

  return (
    <div className="px-3 sm:px-6 py-4 border-t flex flex-col lg:flex-row items-center justify-between gap-4"
      style={{ borderColor: '#E8E4DC', background: '#FAF9F6' }}>
      <span className="text-sm font-medium" style={{ color: '#5A5248' }}>
        Mostrando <span className="font-mono font-bold text-[#1A1410]">{(page - 1) * perPage + 1}–{Math.min(page * perPage, total)}</span> de{' '}
        <span className="font-mono font-bold text-[#1A1410]">{total}</span> registros
      </span>
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        <button disabled={page === 1} onClick={() => onChange(page - 1)}
          className="px-4 py-2 rounded-xl text-sm font-semibold transition-all disabled:opacity-40"
          style={{ color: '#4A4238', background: 'white', border: '1px solid #E8E4DC' }}>
          ← <span className="hidden sm:inline">Anterior</span>
        </button>
        {visiblePages.map(pageNumber => (
          <button key={pageNumber} onClick={() => onChange(pageNumber)}
            className="w-9 h-9 rounded-xl text-sm font-bold font-mono transition-all flex items-center justify-center"
            style={{
              background: page === pageNumber ? '#1E3A5F' : 'white',
              color: page === pageNumber ? 'white' : '#4A4238',
              border: page === pageNumber ? 'none' : '1px solid #E8E4DC',
            }}>
            {pageNumber}
          </button>
        ))}
        <button disabled={page === pages} onClick={() => onChange(page + 1)}
          className="px-4 py-2 rounded-xl text-sm font-semibold transition-all disabled:opacity-40"
          style={{ color: '#4A4238', background: 'white', border: '1px solid #E8E4DC' }}>
          <span className="hidden sm:inline">Siguiente</span> →
        </button>
      </div>
    </div>
  )
}
