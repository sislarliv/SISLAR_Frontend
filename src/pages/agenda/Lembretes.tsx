import { useEffect } from 'react'
import { Link } from 'react-router'
import { errorMessage } from '@/lib/api'
import { useNotifications, notificationPath } from '@/state/notifications'
import { relativeTime } from '@/lib/format'
import { EmptyState } from '@/components/ui'
import { BellOff } from 'lucide-react'

export default function Lembretes() {
  const { notifications, pending, error, refresh, mark } = useNotifications()
  useEffect(() => { void refresh() }, [refresh])
  return <section className="space-y-4">
    <h1 className="text-2xl font-bold">Lembretes e alertas</h1>
    {pending && <p role="status">Carregando notificações…</p>}
    {error != null && <p role="alert">{errorMessage(error)} <button className="underline" onClick={() => void refresh()}>Tentar novamente</button></p>}
    {!pending && !error && !notifications.length && <EmptyState icon={<BellOff />} title="Nenhuma notificação" />}
    <ul className="space-y-2">{notifications.map((n) => <li key={n.id} className="rounded-lg border border-line bg-surface p-3">
      <Link className="font-semibold text-primary underline" to={notificationPath(n.link)} onClick={() => { if (!n.read) void mark([n.id]) }}>{n.title}</Link>
      <p>{n.body}</p><p className="text-sm text-ink-3">{relativeTime(n.at)}</p>
    </li>)}</ul>
  </section>
}
