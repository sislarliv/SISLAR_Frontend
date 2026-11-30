import { Badge, Tabs, type Tone } from '@/components/ui'
import { EVENT_STATUS_LABEL, type EventStatus } from '@/data/events'

export const EVENT_STATUS_TONE: Record<EventStatus, Tone> = {
  planejado: 'neutral',
  confirmado: 'petrol',
  realizado: 'ok',
  cancelado: 'danger',
}

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return <Badge tone={EVENT_STATUS_TONE[status]}>{EVENT_STATUS_LABEL[status]}</Badge>
}

export function EventTabs() {
  return (
    <Tabs
      label="Navegação de eventos institucionais"
      items={[
        { id: 'lista', label: 'Eventos', to: '/eventos', end: true },
        { id: 'calendario', label: 'Calendário', to: '/eventos/calendario' },
      ]}
      className="mb-5"
    />
  )
}
