import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, FilterX } from 'lucide-react'
import { Badge, Button, Card, EmptyState, IconButton, PageHeader, SectionTitle, SelectInput } from '@/components/ui'
import { EVENT_CATEGORY_LABEL, type EventCategory } from '@/data/events'
import { dateKey } from '@/data/agenda'
import { useCollection } from '@/state/store'
import { EventStatusBadge } from './shared'

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export default function EventosCalendario() {
  const [events] = useCollection('events')
  const today = new Date()
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selectedDate, setSelectedDate] = useState(dateKey(today))
  const [category, setCategory] = useState('')

  const days = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
    const gridStart = new Date(first)
    gridStart.setDate(first.getDate() - first.getDay())
    return Array.from({ length: 42 }, (_, index) => {
      const value = new Date(gridStart)
      value.setDate(gridStart.getDate() + index)
      return value
    })
  }, [cursor])

  const visibleEvents = events.filter((event) => !category || event.category === category)
  const selectedEvents = visibleEvents.filter((event) => event.date === selectedDate).sort((a, b) => a.start.localeCompare(b.start))
  const moveMonth = (amount: number) => {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + amount, 1)
    setCursor(next)
    setSelectedDate(dateKey(next))
  }

  return (
    <>
      <PageHeader title="Calendário institucional" description="Navegue pelos eventos autorizados sem substituir a agenda de atendimentos." />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.65fr)]">
        <Card>
          <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink-3">Mês selecionado</p>
              <p className="font-display text-2xl font-extrabold capitalize text-ink">{MONTHS[cursor.getMonth()]} de {cursor.getFullYear()}</p>
            </div>
            <div className="flex items-center gap-2">
              <IconButton label="Mês anterior" onClick={() => moveMonth(-1)}><ChevronLeft className="size-5" /></IconButton>
              <Button variant="secondary" size="sm" onClick={() => { setCursor(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedDate(dateKey(today)) }}>Hoje</Button>
              <IconButton label="Próximo mês" onClick={() => moveMonth(1)}><ChevronRight className="size-5" /></IconButton>
            </div>
          </div>
          <SelectInput
            label="Filtrar categoria"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            options={[{ value: '', label: 'Todas as categorias' }, ...(Object.keys(EVENT_CATEGORY_LABEL) as EventCategory[]).map((value) => ({ value, label: EVENT_CATEGORY_LABEL[value] }))]}
            className="mb-5 max-w-sm"
          />
          <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`Calendário de ${MONTHS[cursor.getMonth()]} de ${cursor.getFullYear()}`}>
            {WEEKDAYS.map((weekday) => <span key={weekday} className="py-2 text-center text-xs font-bold uppercase text-ink-3">{weekday}</span>)}
            {days.map((day) => {
              const key = dateKey(day)
              const dayEvents = visibleEvents.filter((event) => event.date === key)
              const outside = day.getMonth() !== cursor.getMonth()
              const selected = key === selectedDate
              return (
                <Button
                  key={key}
                  variant={selected ? 'soft' : 'ghost'}
                  size="sm"
                  onClick={() => setSelectedDate(key)}
                  aria-label={`${day.getDate()} de ${MONTHS[day.getMonth()]}, ${dayEvents.length} evento(s)`}
                  className={`min-h-20 flex-col justify-start px-1 py-2 ${outside ? 'opacity-40' : ''}`}
                >
                  <span className="text-sm tabular-nums">{day.getDate()}</span>
                  {dayEvents.length > 0 && <Badge tone={dayEvents.some((event) => event.status === 'cancelado') ? 'neutral' : 'teal'}>{dayEvents.length}</Badge>}
                </Button>
              )
            })}
          </div>
        </Card>

        <Card>
          <SectionTitle title="Eventos do dia" description={new Date(`${selectedDate}T12:00:00`).toLocaleDateString('pt-BR', { dateStyle: 'long' })} icon={<CalendarDays />} />
          {selectedEvents.length === 0 ? (
            <EmptyState compact icon={<FilterX />} title="Nenhum evento nesta data" description={category ? 'Tente exibir todas as categorias.' : 'Selecione outra data no calendário.'} />
          ) : (
            <div className="space-y-3">
              {selectedEvents.map((event) => (
                <Card key={event.id} pad={false} className="overflow-hidden">
                  <div className="p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <EventStatusBadge status={event.status} />
                      <Badge tone="teal">{EVENT_CATEGORY_LABEL[event.category]}</Badge>
                    </div>
                    <p className="font-bold text-ink">{event.name}</p>
                    <p className="mt-1 text-sm text-ink-2">{event.start}–{event.end} · {event.location}</p>
                    <Button to={`/eventos/${event.id}`} variant="ghost" size="sm" className="mt-3">Abrir detalhes</Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
