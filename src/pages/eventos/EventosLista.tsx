import { useMemo, useState } from 'react'
import { CalendarHeart, CalendarPlus, FilterX, MapPin, Search } from 'lucide-react'
import { Badge, Button, DataTable, EmptyState, ErrorState, PageHeader, SelectInput, SkeletonList, TextInput, type Column } from '@/components/ui'
import { EVENT_CATEGORY_LABEL, EVENT_STATUS_LABEL, type EventCategory, type EventStatus, type InstitutionalEvent } from '@/data/events'
import { useLoadState } from '@/hooks/useLoadState'
import { formatDate } from '@/lib/format'
import { useSession } from '@/state/session'
import { useCollection } from '@/state/store'
import { EventStatusBadge } from './shared'

type PeriodFilter = 'todos' | 'proximos' | '30dias' | 'realizados'

export default function EventosLista() {
  const { can, staff } = useSession()
  const [events] = useCollection('events')
  const { status, retry } = useLoadState('eventos:listagem')
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState<PeriodFilter>('todos')
  const [eventStatus, setEventStatus] = useState('')
  const [category, setCategory] = useState('')
  const today = new Date().toISOString().slice(0, 10)
  const in30 = new Date()
  in30.setDate(in30.getDate() + 30)
  const in30Key = in30.toISOString().slice(0, 10)

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR')
    return events
      .filter((event) => {
        if (term && !`${event.name} ${event.location} ${event.description}`.toLocaleLowerCase('pt-BR').includes(term)) return false
        if (eventStatus && event.status !== eventStatus) return false
        if (category && event.category !== category) return false
        if (period === 'proximos' && (event.date < today || event.status === 'cancelado')) return false
        if (period === '30dias' && (event.date < today || event.date > in30Key || event.status === 'cancelado')) return false
        if (period === 'realizados' && event.status !== 'realizado') return false
        return true
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start))
  }, [events, search, period, eventStatus, category, today, in30Key])

  const responsibleNames = (event: InstitutionalEvent) =>
    event.responsibleIds.map((id) => staff.find((person) => person.id === id)?.name).filter(Boolean).join(', ') || 'Não informado'

  const columns: Column<InstitutionalEvent>[] = [
    {
      key: 'evento',
      header: 'Evento',
      cell: (event) => (
        <div>
          <p className="font-bold text-ink">{event.name}</p>
          <p className="mt-0.5 line-clamp-1 text-sm text-ink-3">{event.description}</p>
        </div>
      ),
    },
    { key: 'data', header: 'Data e horário', cell: (event) => <span className="font-medium text-ink">{formatDate(`${event.date}T12:00:00`)} · {event.start}–{event.end}</span> },
    { key: 'local', header: 'Local', cell: (event) => event.location },
    { key: 'responsavel', header: 'Responsável', cell: responsibleNames },
    { key: 'situacao', header: 'Situação', cell: (event) => <EventStatusBadge status={event.status} /> },
  ]

  const hasFilters = !!search || period !== 'todos' || !!eventStatus || !!category
  const clear = () => {
    setSearch('')
    setPeriod('todos')
    setEventStatus('')
    setCategory('')
  }

  return (
    <>
      <PageHeader
        title="Eventos institucionais"
        description="Cadastre e acompanhe atividades coletivas sem misturá-las à agenda de atendimentos."
        actions={can('evento.manage') ? <Button to="/eventos/novo" leftIcon={<CalendarPlus className="size-5" />}>Novo evento</Button> : undefined}
      />

      {status === 'loading' ? (
        <SkeletonList count={5} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<CalendarHeart />}
          title="Nenhum evento cadastrado"
          description="Os eventos institucionais aparecerão aqui quando forem cadastrados."
          action={can('evento.manage') ? <Button to="/eventos/novo">Cadastrar primeiro evento</Button> : undefined}
        />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <TextInput label="Pesquisar" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome, local ou descrição" icon={<Search className="size-5" />} />
            <SelectInput
              label="Período"
              value={period}
              onChange={(event) => setPeriod(event.target.value as PeriodFilter)}
              options={[
                { value: 'todos', label: 'Todos os períodos' },
                { value: 'proximos', label: 'Próximos eventos' },
                { value: '30dias', label: 'Próximos 30 dias' },
                { value: 'realizados', label: 'Eventos realizados' },
              ]}
            />
            <SelectInput
              label="Situação"
              value={eventStatus}
              onChange={(event) => setEventStatus(event.target.value)}
              options={[{ value: '', label: 'Todas' }, ...(Object.keys(EVENT_STATUS_LABEL) as EventStatus[]).map((value) => ({ value, label: EVENT_STATUS_LABEL[value] }))]}
            />
            <SelectInput
              label="Categoria"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              options={[{ value: '', label: 'Todas' }, ...(Object.keys(EVENT_CATEGORY_LABEL) as EventCategory[]).map((value) => ({ value, label: EVENT_CATEGORY_LABEL[value] }))]}
            />
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              icon={<FilterX />}
              title="Nenhum resultado encontrado"
              description="Tente alterar os filtros ou limpar a pesquisa."
              action={hasFilters ? <Button variant="secondary" onClick={clear}>Limpar filtros</Button> : undefined}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-ink-2"><strong>{filtered.length}</strong> evento(s) encontrado(s)</p>
                <Badge tone="neutral">Dados demonstrativos</Badge>
              </div>
              <DataTable
                caption="Eventos institucionais"
                rows={filtered}
                rowKey={(event) => event.id}
                href={(event) => `/eventos/${event.id}`}
                columns={columns}
                renderCard={(event) => (
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-ink">{event.name}</p>
                        <p className="mt-1 line-clamp-2 text-sm text-ink-2">{event.description}</p>
                      </div>
                      <EventStatusBadge status={event.status} />
                    </div>
                    <div className="space-y-1 text-sm text-ink-2">
                      <p>{formatDate(`${event.date}T12:00:00`)} · {event.start}–{event.end}</p>
                      <p className="flex items-center gap-1.5"><MapPin className="size-4" aria-hidden />{event.location}</p>
                      <p>Responsável: {responsibleNames(event)}</p>
                    </div>
                  </div>
                )}
              />
            </>
          )}
        </div>
      )}
    </>
  )
}
