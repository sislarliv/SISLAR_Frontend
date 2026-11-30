import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { ProfileId, Staff } from '@/lib/types'
import { STAFF } from '@/data/staff'
import { hasPermission, type Permission } from '@/lib/permissions'

/**
 * Sessão DEMONSTRATIVA. Nenhuma credencial é validada: em produção, `login` chamará a API
 * de autenticação e `user` virá do token/endpoint de sessão (Grupo 1).
 * Guardamos apenas o id do perfil de demonstração em sessionStorage para sobreviver a recargas.
 */
interface SessionValue {
  user: Staff | null
  staff: Staff[]
  setStaffProfiles: (id: string, profiles: ProfileId[]) => void
  addStaff: (s: Omit<Staff, 'id' | 'demo' | 'profile'>) => Staff
  hasRole: (...roles: ProfileId[]) => boolean
  login: (email: string, password: string) => Promise<{ ok: true } | { ok: false; reason: 'credenciais' | 'bloqueado' | 'rede'; message: string }>
  loginAs: (staffId: string) => void
  logout: (reason?: 'manual' | 'expirada') => void
  switchProfile: (staffId: string) => void
  can: (perm: Permission) => boolean
  logoutReason: 'manual' | 'expirada' | null
}
const Ctx = createContext<SessionValue | null>(null)
const KEY = 'sislar.demo.user'

export function SessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(KEY)
    } catch {
      return null
    }
  })
  const [logoutReason, setReason] = useState<'manual' | 'expirada' | null>(null)
  const persist = (id: string | null) => {
    setUserId(id)
    try {
      if (id) sessionStorage.setItem(KEY, id)
      else sessionStorage.removeItem(KEY)
    } catch {
      /* ignore */
    }
  }
  const [staff, setStaff] = useState<Staff[]>(STAFF)
  const user = staff.find((s) => s.id === userId) ?? null

  const login = useCallback<SessionValue['login']>(async (email, password) => {
    await new Promise((r) => setTimeout(r, 900))
    const e = email.trim().toLowerCase()
    if (e.startsWith('bloqueado')) return { ok: false, reason: 'bloqueado', message: 'Este acesso está temporariamente bloqueado. Procure a administração da instituição.' }
    if (e.startsWith('rede')) return { ok: false, reason: 'rede', message: 'Não conseguimos falar com o servidor agora. Verifique a conexão e tente novamente.' }
    const found = staff.find((s) => s.email === e && s.demo)
    if (!found || password.length < 4 || password.toLowerCase() === 'errada') {
      return { ok: false, reason: 'credenciais', message: 'E-mail ou senha incorretos. Confira os dados e tente de novo, ou escolha um perfil de demonstração abaixo.' }
    }
    setReason(null)
    persist(found.id)
    return { ok: true }
  }, [staff])
  const loginAs = useCallback((id: string) => {
    setReason(null)
    persist(id)
  }, [])
  const logout = useCallback((reason: 'manual' | 'expirada' = 'manual') => {
    setReason(reason)
    persist(null)
  }, [])
  const switchProfile = useCallback((id: string) => persist(id), [])
  const can = useCallback((perm: Permission) => (user ? hasPermission(user.profiles, perm) : false), [user])
  const hasRole = useCallback((...roles: ProfileId[]) => !!user && user.profiles.some((p) => roles.includes(p)), [user])
  /** Em memória: em produção, PATCH /api/usuarios/:id/funcoes */
  const setStaffProfiles = useCallback((id: string, profiles: ProfileId[]) => {
    setStaff((list) => list.map((s) => (s.id === id ? { ...s, profiles, profile: profiles[0] } : s)))
  }, [])
  const addStaff = useCallback<SessionValue['addStaff']>((data) => {
    const created: Staff = { ...data, id: `s${String(Date.now()).slice(-6)}`, demo: false, profile: data.profiles[0] }
    setStaff((list) => [...list, created])
    return created
  }, [])

  const value = useMemo(() => ({ user, staff, setStaffProfiles, addStaff, hasRole, login, loginAs, logout, switchProfile, can, logoutReason }), [user, staff, setStaffProfiles, addStaff, hasRole, login, loginAs, logout, switchProfile, can, logoutReason])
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
