/** Todas las llamadas se mantienen en el mismo origen local. */
const origin = ''
const nativeFetch = window.fetch.bind(window)

function csrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)
  return match ? decodeURIComponent(match[1]) : ''
}

export function apiUrl(path: string) {
  return `${origin}${path}`
}

export function apiFetch(path: string, init: RequestInit = {}) {
  const method = (init.method || 'GET').toUpperCase()
  const headers = new Headers(init.headers)
  if (!['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)) {
    const token = csrfToken()
    if (token) headers.set('X-CSRFToken', token)
  }
  return nativeFetch(apiUrl(path), {
    ...init,
    headers,
    credentials: origin ? 'include' : 'same-origin',
  })
}

/** Mantiene los componentes existentes usando `fetch('/database/...')`. */
export function installApiFetch() {
  window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && input.startsWith('/')) return apiFetch(input, init)
    return nativeFetch(input, init)
  }) as typeof window.fetch
}
