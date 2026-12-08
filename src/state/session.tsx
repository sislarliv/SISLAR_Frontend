import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { ProfileId, Staff } from '@/lib/types'
import { STAFF } from '@/data/staff'
import { hasPermission, type Permission } from '@/lib/permissions'
import { ApiError, api, getTokenStatus, setToken } from '@/lib/api'
import { bootExpired, bootUser, setBootUser, toStaff, type ApiUser } from '@/services/bootstrap'

/**
 * Sessão REAL: login em POST /api/auth/login (JWT), usuário em GET /api/auth/eu.
 * As permissões vêm da API; só os códigos que a API ainda não define usam a matriz local.
 */
interface SessionValue {
  user: Staff | null
  staff: Staff[]
  setStaffProfiles: (id: string, profiles: ProfileId[]) => Promise<{ ok: true } | { ok: false; error: string }>
  addStaff: (s: Omit<Staff, 'id' | 'demo' | 'profile'> & { password: string }) => Promise<{ ok: true; staff: Staff } | { ok: false; error: string }>
  hasRole: (...roles: ProfileId[]) => boolean
  login: (email: string, password: string) => Promise<{ ok: true } | { ok: false; reason: 'credenciais' | 'bloqueado' | 'rede'; message: string }>
  logout: (reason?: 'manual' | 'expirada') => void
  can: (perm: Permission) => boolean
  logoutReason: 'manual' | 'expirada' | null
}
const Ctx = createContext<SessionValue | null>(null)

/** Permissões que ainda não existem na API: continuam pela matriz local de perfis. */
const FRONT_ONLY = new Set<string>([
  'acomodacao.manage', 'emergencia.manage', 'evento.manage', 'evento.participantes.manage', 'evento.participantes.view', 'evento.view',
  'idoso.manage', 'idoso.sensitive.view', 'idoso.signal.manage', 'idoso.signal.view', 'idoso.situation.manage', 'idoso.transfer',
  'relatorio.export', 'relatorio.generate', 'relatorio.manage', 'visita.manage',
])

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<ApiUser | null>(bootUser)
  const [staff, setStaff] = useState<Staff[]>(() => [...STAFF])
  const [logoutReason, setReason] = useState<'manual' | 'expirada' | null>(bootExpired ? 'expirada' : null)
  const user = useMemo(() => (me ? toStaff(me) : null), [me])

  const logout = useCallback((reason: 'manual' | 'expirada' = 'manual') => {
    setToken(null)
    setBootUser(null)
    setReason(reason)
    setMe(null)
  }, [])

  useEffect(() => {
    const onUnauthorized = () => logout('expirada')
    window.addEventListener('sislar:unauthorized', onUnauthorized)
    return () => window.removeEventListener('sislar:unauthorized', onUnauthorized)
  }, [logout])

  useEffect(() => {
    if (!me) return
    const { expiresAt } = getTokenStatus()
    if (expiresAt === null) return

    let timer = 0
    const expireWhenDue = () => {
      const remaining = expiresAt - Date.now()
      if (remaining <= 0) {
        logout('expirada')
        return
      }
      timer = window.setTimeout(expireWhenDue, Math.min(remaining, 2_147_483_647))
    }
    expireWhenDue()
    return () => window.clearTimeout(timer)
  }, [me, logout])

  const login = useCallback<SessionValue['login']>(async (email, password) => {
    try {
      const r = await api<{ token: string; user: ApiUser }>('/api/auth/login', { method: 'POST', body: { email: email.trim().toLowerCase(), password }, skipAuthRedirect: true })
      setToken(r.token)
      setReason(null)
      // Recarrega para o boot buscar profissionais e moradores reais antes de montar as telas.
      window.location.reload()
      return { ok: true }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return { ok: false, reason: 'credenciais', message: 'E-mail ou senha incorretos. Confira os dados e tente de novo.' }
      if (e instanceof ApiError && e.status === 403) return { ok: false, reason: 'bloqueado', message: 'Este acesso está bloqueado. Procure a administração da instituição.' }
      if (e instanceof ApiError && e.status === 429) return { ok: false, reason: 'bloqueado', message: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.' }
      return { ok: false, reason: 'rede', message: e instanceof ApiError && e.status === 0 ? e.message : 'Não conseguimos falar com o servidor agora. Tente novamente.' }
    }
  }, [])

  const can = useCallback(
    (perm: Permission) => {
      if (!me) return false
      if (me.permissions.includes(perm)) return true
      return FRONT_ONLY.has(perm) && hasPermission(me.profiles, perm)
    },
    [me],
  )
  const hasRole = useCallback((...roles: ProfileId[]) => !!me && me.profiles.some((p) => roles.includes(p)), [me])

  /** PATCH /api/usuarios/:id */
  const setStaffProfiles = useCallback<SessionValue['setStaffProfiles']>(async (id, profiles) => {
    try {
      await api(`/api/usuarios/${encodeURIComponent(id)}`, { method: 'PATCH', body: { profiles } })
      setStaff((list) => list.map((s) => (s.id === id ? { ...s, profiles, profile: profiles[0] } : s)))
      return { ok: true }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }, [])
  /** POST /api/usuarios */
  const addStaff = useCallback<SessionValue['addStaff']>(async (data) => {
    try {
      const created = await api<ApiUser | { user: ApiUser }>('/api/usuarios', {
        method: 'POST',
        body: { name: data.name, email: data.email, password: data.password, roleLabel: data.roleLabel, sector: data.sector, council: data.council ?? null, profiles: data.profiles },
      })
      const u = 'user' in created ? created.user : created
      const s = toStaff({ ...u, profiles: u.profiles ?? data.profiles })
      setStaff((list) => [...list, s])
      return { ok: true, staff: s }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }, [])

  const value = useMemo(() => ({ user, staff, setStaffProfiles, addStaff, hasRole, login, logout, can, logoutReason }), [user, staff, setStaffProfiles, addStaff, hasRole, login, logout, can, logoutReason])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export function useSession() {
  const c = useContext(Ctx)
  if (!c) throw new Error('SessionProvider ausente')
  return c
}
/** Atalho: `const can = useCan(); can('evolucao.create')` */
export const useCan = () => useSession().can
/** Usuário autenticado (nas rotas protegidas nunca é nulo) */
export function useUser() {
  const { user } = useSession()
  if (!user) throw new Error('Sem usuário autenticado')
  return user
}
