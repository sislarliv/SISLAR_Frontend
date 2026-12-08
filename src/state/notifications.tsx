import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { api } from '@/lib/api'
import { useSession } from './session'

type Notification = { id: string; title: string; body: string; at: string; read: boolean; link?: string | null }

export function notificationPath(link: string | null | undefined) {
  if (!link?.startsWith('/') || /^[/][\\/]|[\\]/.test(link)) return '/'
  if (link.startsWith('/agenda/agendamentos/')) return link.replace('/agenda/agendamentos/', '/agenda/')
  if (link.startsWith('/tarefas/')) return `/equipe${link}`
  if (link.startsWith('/odontologia/pendencias')) return link.replace('/odontologia/pendencias', '/medicina/odontologia')
  return link
}

type Context = {
  notifications: Notification[]; pending: boolean; error: unknown; saving: boolean;
  refresh: () => Promise<void>; mark: (ids: string[]) => Promise<void>
  addLocal: (notification: Notification) => void
}
const Notifications = createContext<Context | null>(null)

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useSession()
  return <NotificationSession key={user?.id} enabled={!!user}>{children}</NotificationSession>
}

function NotificationSession({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [local, setLocal] = useState<Notification[]>([])
  const [pending, setPending] = useState(enabled)
  const [error, setError] = useState<unknown>()
  const [saving, setSaving] = useState(false)
  const request = useRef(0)
  const marking = useRef(false)
  const refresh = useCallback(async () => {
    if (!enabled) return
    const revision = ++request.current
    setError(undefined)
    try {
      const { data } = await api<{ data: Notification[] }>('/api/notificacoes')
      if (request.current === revision) setNotifications(data)
    } catch (failure) {
      if (request.current === revision) setError(failure)
    } finally {
      if (request.current === revision) setPending(false)
    }
  }, [enabled])
  useEffect(() => {
    void refresh()
    const refreshOnFocus = () => { void refresh() }
    window.addEventListener('focus', refreshOnFocus)
    return () => {
      request.current++
      window.removeEventListener('focus', refreshOnFocus)
    }
  }, [refresh])
  const mark = async (ids: string[]) => {
    if (!enabled || marking.current || !ids.length) return
    const remoteIds = ids.filter((id) => !local.some((item) => item.id === id))
    setLocal((items) => items.map((item) => ids.includes(item.id) ? { ...item, read: true } : item))
    if (!remoteIds.length) return
    marking.current = true
    setSaving(true)
    try {
      const results = await Promise.allSettled(remoteIds.map((id) => api<Notification>(`/api/notificacoes/${encodeURIComponent(id)}/ler`, { method: 'POST' })))
      await refresh()
      const failed = results.find((result) => result.status === 'rejected')
      if (failed) setError(failed.reason)
    } finally {
      marking.current = false
      setSaving(false)
    }
  }
  const addLocal = (notification: Notification) => setLocal((items) => [notification, ...items])
  return <Notifications.Provider value={{ notifications: [...local, ...notifications], pending, error, saving, refresh, mark, addLocal }}>{children}</Notifications.Provider>
}

export function useNotifications() {
  const value = useContext(Notifications)
  if (!value) throw new Error('NotificationProvider ausente')
  return value
}
