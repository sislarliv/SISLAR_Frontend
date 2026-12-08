/**
 * Cliente HTTP único da API SISLAR.
 * - baseURL em VITE_API_URL (ex.: https://api-sislar.onrender.com)
 * - token JWT anexado automaticamente
 * - 401 limpa a sessão e avisa o app (evento `sislar:unauthorized`)
 * - timeout generoso: o plano gratuito do Render "dorme" e a 1ª chamada pode levar ~60 s
 */
const BASE = String(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')
const TOKEN_KEY = 'sislar.token'
const DEFAULT_TIMEOUT = 70_000

export interface TokenStatus {
  token: string | null
  expiresAt: number | null
  expired: boolean
}

export class ApiError extends Error {
  status: number
  details: unknown
  constructor(status: number, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details ?? null
  }
}

export function tokenExpiresAt(token: string): number | null {
  try {
    const encodedPayload = token.split('.')[1]
    if (!encodedPayload) return null
    const base64 = encodedPayload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as { exp?: unknown }
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp * 1000 : null
  } catch {
    return null
  }
}

export function getTokenStatus(): TokenStatus {
  let token: string | null
  try {
    token = localStorage.getItem(TOKEN_KEY)
  } catch {
    return { token: null, expiresAt: null, expired: false }
  }
  if (!token) return { token: null, expiresAt: null, expired: false }

  const expiresAt = tokenExpiresAt(token)
  if (expiresAt !== null && expiresAt <= Date.now()) {
    setToken(null)
    return { token: null, expiresAt, expired: true }
  }
  return { token, expiresAt, expired: false }
}

export function getToken(): string | null {
  return getTokenStatus().token
}
export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* navegador sem storage: a sessão dura até recarregar */
  }
}

export type Query = Record<string, string | number | boolean | undefined | null>
interface Options {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  query?: Query
  timeout?: number
  /** Não dispara logout automático em 401 (usado no próprio login) */
  skipAuthRedirect?: boolean
}

function buildUrl(path: string, query?: Query) {
  const url = `${BASE}${path.startsWith('/') ? path : `/${path}`}`
  if (!query) return url
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&')
  return qs ? `${url}?${qs}` : url
}

export async function api<T = unknown>(path: string, opts: Options = {}): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), opts.timeout ?? DEFAULT_TIMEOUT)
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`

  let res: Response
  let text: string
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
      signal: ctrl.signal,
    })
    text = await res.text()
  } catch (e) {
    const aborted = (e as Error)?.name === 'AbortError'
    throw new ApiError(0, aborted ? 'O servidor demorou demais para responder. Tente novamente em instantes.' : 'Não conseguimos falar com o servidor. Verifique a conexão e tente novamente.')
  } finally {
    clearTimeout(timer)
  }

  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }
  if (!res.ok) {
    const err = (data as { error?: { message?: string; details?: unknown } } | null)?.error
    const message = err?.message || messageFor(res.status)
    if (res.status === 401 && !opts.skipAuthRedirect && getToken() === token) {
      setToken(null)
      window.dispatchEvent(new Event('sislar:unauthorized'))
    }
    throw new ApiError(res.status, message, err?.details)
  }
  return data as T
}

function messageFor(status: number) {
  if (status === 401) return 'Sua sessão expirou. Entre novamente.'
  if (status === 403) return 'Seu perfil não tem permissão para esta ação.'
  if (status === 404) return 'Registro não encontrado.'
  if (status >= 500) return 'O servidor encontrou um erro. Tente novamente em instantes.'
  return 'Não foi possível concluir a operação.'
}

/** Mensagem amigável a partir de qualquer erro. */
export const errorMessage = (e: unknown) => (e instanceof ApiError || e instanceof Error ? e.message : 'Erro inesperado.')

/** Lê todas as páginas de um endpoint paginado `{ data, meta: { pages } }`. */
export async function fetchAllPages<T>(path: string, query: Query = {}, limit = 100): Promise<T[]> {
  const out: T[] = []
  for (let page = 1; page <= 50; page++) {
    const r = await api<{ data: T[]; meta?: { pages?: number } }>(path, { query: { ...query, page, limit } })
    out.push(...(r.data ?? []))
    if (!r.meta?.pages || page >= r.meta.pages) break
  }
  return out
}

/** `GET` que devolve `{ data: T[] }` → `T[]` */
export const list = async <T>(path: string, query?: Query) => (await api<{ data: T[] }>(path, { query })).data ?? []
