import { useState, useEffect, type FormEvent } from 'react'
import type { User } from '../data/mock'



interface Props {
  onLogin: (user: User) => void
}

export default function Login({ onLogin }: Props) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [blocked, setBlocked] = useState(false)
  const [blockTimer, setBlockTimer] = useState(0)
  const [accessDenied, setAccessDenied] = useState(false)
  const [checkingAccess, setCheckingAccess] = useState(true)
  const [startupError, setStartupError] = useState('')
  const [startupAttempt, setStartupAttempt] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    const maxStartupWaitMs = 120_000
    const retryDelayMs = 2_500

    const wait = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds))

    async function fetchWithTimeout(path: string) {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 15_000)
      try {
        return await fetch(path, {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timeout)
      }
    }

    async function wakeBackendAndCheckAccess() {
      setCheckingAccess(true)
      setStartupError('')
      const deadline = Date.now() + maxStartupWaitMs


      while (active && Date.now() < deadline) {
        try {
          const healthResponse = await fetchWithTimeout('/database/api/health/')
          if (!healthResponse.ok) throw new Error('El backend todavía no está disponible')

          const sessionResponse = await fetchWithTimeout('/database/api/auth/sesion/')
          if (!active) return
          if (sessionResponse.status >= 500) throw new Error('El backend todavía está iniciando')
          if (sessionResponse.status === 403) {
            setAccessDenied(true)
          }
          setCheckingAccess(false)
          return
        } catch {
          if (active) await wait(retryDelayMs)
        }
      }

      if (active) {
        setCheckingAccess(false)
        setStartupError('El servidor está tardando más de lo esperado en iniciar.')
      }
    }

    void wakeBackendAndCheckAccess()
    return () => {
      active = false
    }
  }, [startupAttempt])

  useEffect(() => {
    if (blocked && blockTimer > 0) {
      const t = setTimeout(() => setBlockTimer(blockTimer - 1), 1000)
      return () => clearTimeout(t)
    }
    if (blocked && blockTimer === 0) setBlocked(false)
  }, [blocked, blockTimer])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (blocked || isSubmitting) return

    setIsSubmitting(true)
    try {
      const response = await fetch('/database/api/auth/login/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ username, password }),
      })
      if (response.ok) {
        onLogin(await response.json() as User)
        return
      }
      if (response.status === 403) {
        setAccessDenied(true)
        return
      }
      if (response.status === 429) {
        setBlocked(true)
        setBlockTimer(300)
        setError('Demasiados intentos fallidos. Acceso bloqueado por 5 minutos.')
        return
      }
      const next = attempts + 1
      setAttempts(next)
      if (next >= 3) {
        setBlocked(true)
        setBlockTimer(300)
        setError('Demasiados intentos fallidos. Acceso bloqueado por 5 minutos.')
      } else {
        setError(`Credenciales incorrectas. Quedan ${3 - next} intentos.`)
      }
    } catch {
      setError('No se pudo conectar con el servidor')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <h1 className="text-3xl md:text-5xl font-bold tracking-tight text-center text-black">
          ACCESO DENEGADO
        </h1>
      </div>
    )
  }

  if (checkingAccess) {
    return (
      <div className="min-h-screen flex flex-col gap-4 items-center justify-center bg-white px-6 text-center">
        <div className="h-10 w-10 rounded-full border-4 border-[#E8E4DC] border-t-[#1E3A5F] animate-spin" aria-label="Iniciando servidor" />
        <p className="font-semibold text-[#5A5248]">Iniciando servidor y verificando acceso...</p>
      </div>
    )
  }

  if (startupError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white px-6">
        <div className="max-w-md text-center">
          <p className="mb-5 font-semibold text-[#5A5248]">{startupError}</p>
          <button
            type="button"
            onClick={() => setStartupAttempt(current => current + 1)}
            className="px-6 py-3 rounded-xl font-semibold text-white bg-[#1E3A5F]"
          >
            Reintentar
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6" style={{ background: '#F5F3EF' }}>
      <div className="w-full max-w-md">
        {/* Logo / Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 shadow-md"
            style={{ background: '#1E3A5F' }}>
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
              <rect x="2" y="5" width="20" height="14" rx="2" stroke="white" strokeWidth="2" />
              <path d="M8 19v2M16 19v2M6 21h12" stroke="white" strokeWidth="2" strokeLinecap="round" />
              <circle cx="12" cy="12" r="2.5" fill="white" />
            </svg>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight" style={{ color: '#1A1410' }}>
            Empresa X
          </h1>
          <p className="text-base md:text-lg mt-1 font-medium" style={{ color: '#6B6057' }}>
            Sistema de ejemplo · demostración local
          </p>
        </div>

        <div role="note" className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-bold">Sistema de ejemplo</p>
          <p>Elige una cuenta según el rol que quieras probar:</p>
          <div className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 font-mono text-xs sm:text-sm">
            <span><strong>superadmin</strong></span><span>SuperDemo2026!</span>
            <span><strong>admin</strong></span><span>AdminDemo2026!</span>
            <span><strong>tecnico</strong></span><span>TecnicoDemo2026!</span>
          </div>
          <p className="mt-2">Usa únicamente estas cuentas ficticias locales.</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} aria-busy={isSubmitting} className="bg-white rounded-2xl p-6 sm:p-10 shadow-md border"
          style={{ borderColor: '#E8E4DC' }}>
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold mb-2 uppercase tracking-wider"
                style={{ color: '#5A5248' }}>
                Usuario
              </label>
              <input
                autoFocus
                type="text"
                value={username}
                onChange={e => { setUsername(e.target.value); setError('') }}
                className="w-full px-4 py-3.5 rounded-xl border text-base md:text-lg outline-none transition-all font-medium"
                style={{
                  borderColor: error ? '#DC2626' : '#D1CBC0',
                  background: '#FAFAF8',
                  color: '#1A1410',
                }}
                onFocus={e => e.target.style.borderColor = '#1E3A5F'}
                onBlur={e => e.target.style.borderColor = error ? '#DC2626' : '#D1CBC0'}
                disabled={blocked || isSubmitting}
                placeholder="Ingrese su usuario"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold mb-2 uppercase tracking-wider"
                style={{ color: '#5A5248' }}>
                Contraseña
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError('') }}
                  className="w-full px-4 pr-24 py-3.5 rounded-xl border text-base md:text-lg outline-none transition-all font-medium"
                  style={{
                    borderColor: error ? '#DC2626' : '#D1CBC0',
                    background: '#FAFAF8',
                    color: '#1A1410',
                  }}
                  onFocus={e => e.target.style.borderColor = '#1E3A5F'}
                  onBlur={e => e.target.style.borderColor = error ? '#DC2626' : '#D1CBC0'}
                  disabled={blocked || isSubmitting}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(current => !current)}
                  disabled={blocked || isSubmitting}
                  className="absolute inset-y-0 right-3 text-sm font-semibold text-[#1E3A5F] disabled:text-gray-400"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>

            {error && (
              <div className="text-sm md:text-base px-4 py-3 rounded-xl bg-red-50 text-red-700 border border-red-200 font-medium">
                {error}
                {blocked && blockTimer > 0 && (
                  <span className="ml-2 font-bold font-mono">
                    ({Math.floor(blockTimer / 60)}:{String(blockTimer % 60).padStart(2, '0')} restantes)
                  </span>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={blocked || isSubmitting}
              className="w-full py-3.5 rounded-xl text-base md:text-lg font-semibold transition-all shadow-sm"
              style={{
                background: blocked || isSubmitting ? '#9CA3AF' : '#1E3A5F',
                color: 'white',
                cursor: blocked || isSubmitting ? 'not-allowed' : 'pointer',
              }}
              onMouseEnter={e => { if (!blocked && !isSubmitting) (e.target as HTMLElement).style.background = '#2D5186' }}
              onMouseLeave={e => { if (!blocked && !isSubmitting) (e.target as HTMLElement).style.background = '#1E3A5F' }}
            >
              {isSubmitting ? 'Verificando…' : 'Iniciar sesión'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
