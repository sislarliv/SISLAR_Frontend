import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { CalendarPlus, Save, UserPlus, X } from 'lucide-react'
import { Alert, Badge, Button, Card, IconButton, NoPermission, PageHeader, SearchSelect, SelectInput, Textarea, TextInput, useToast } from '@/components/ui'
import {
  EVENT_CATEGORY_LABEL,
  EVENT_STATUS_LABEL,
  newEventId,
  type EventCategory,
  type EventScheduleItem,
  type EventStatus,
  type InstitutionalEvent,
} from '@/data/events'
import { dateKey } from '@/data/agenda'
import { useDemo } from '@/state/demo'
import { useSession, useUser } from '@/state/session'
import { useCollection } from '@/state/store'

const scheduleText = (items: EventScheduleItem[]) => items.map((item) => `${item.time} - ${item.title}`).join('\n')
const parseSchedule = (value: string): EventScheduleItem[] =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const match = line.match(/^([0-2]\d:[0-5]\d)\s*[-–]\s*(.+)$/)
      return { id: `programacao-${Date.now()}-${index}`, time: match?.[1] ?? '', title: match?.[2]?.trim() ?? line }
    })

export default function EventoForm() {
  const { eventId } = useParams()
  const [events, setEvents] = useCollection('events')
  const { can, staff } = useSession()
  const user = useUser()
  const { forceError } = useDemo()
  const navigate = useNavigate()
  const toast = useToast()
  const current = events.find((event) => event.id === eventId)
  const editing = !!eventId
  const [responsibleToAdd, setResponsibleToAdd] = useState('')
  const [form, setForm] = useState(() => ({
    name: current?.name ?? '',
    description: current?.description ?? '',
    date: current?.date ?? '',
    start: current?.start ?? '',
    end: current?.end ?? '',
    location: current?.location ?? '',
    responsibleIds: current?.responsibleIds ?? [],
    category: current?.category ?? ('convivencia' as EventCategory),
    status: current?.status ?? ('planejado' as EventStatus),
    schedule: current ? scheduleText(current.schedule) : '',
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})

  const options = useMemo(
    () => staff.filter((person) => !form.responsibleIds.includes(person.id)).map((person) => ({ value: person.id, label: person.name, description: `${person.roleLabel} · ${person.sector}` })),
    [staff, form.responsibleIds],
  )
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: '' }))
  }
  const addResponsible = (id: string) => {
    if (!id || form.responsibleIds.includes(id)) return
    set('responsibleIds', [...form.responsibleIds, id])
    setResponsibleToAdd('')
  }
  const removeResponsible = (id: string) => set('responsibleIds', form.responsibleIds.filter((item) => item !== id))

  if (!can('evento.manage')) return <NoPermission what={editing ? 'a edição de eventos' : 'o cadastro de eventos'} />
  if (editing && !current) {
    return <Alert tone="warn" title="Evento não encontrado">Este evento não existe na sessão atual.</Alert>
  }

  const save = () => {
    const next: Record<string, string> = {}
    if (form.name.trim().length < 3) next.name = 'Informe um nome com pelo menos 3 caracteres.'
    if (!form.description.trim()) next.description = 'Informe a descrição do evento.'
    if (!form.date) next.date = 'Informe a data.'
    if (!form.start) next.start = 'Informe o horário de início.'
    if (!form.end) next.end = 'Informe o horário de término.'
    if (form.start && form.end && form.end <= form.start) next.end = 'O término deve ser posterior ao início.'
    if (!form.location.trim()) next.location = 'Informe o local.'
    if (!form.responsibleIds.length) next.responsibleIds = 'Adicione pelo menos uma pessoa responsável.'
    const schedule = parseSchedule(form.schedule)
    if (schedule.some((item) => !item.time || !item.title)) next.schedule = 'Use uma atividade por linha no formato HH:MM - Atividade.'
    if (schedule.some((item) => item.time < form.start || item.time > form.end)) next.schedule = 'Os horários da programação devem estar dentro do período do evento.'
    setErrors(next)
    if (Object.keys(next).length) return toast.error('Revise os campos destacados.', 'O evento ainda não foi salvo.')
    if (forceError) return toast.error('Não foi possível salvar o evento.', 'Os campos foram mantidos. Tente novamente.')

    const now = new Date().toISOString()
    const base = {
      name: form.name.trim(),
      description: form.description.trim(),
      date: form.date,
      start: form.start,
      end: form.end,
      location: form.location.trim(),
      responsibleIds: form.responsibleIds,
      category: form.category,
      status: form.status,
      schedule,
    }
    let savedId = current?.id
    if (current) {
      setEvents((list) => list.map((event) => event.id === current.id ? {
        ...event,
        ...base,
        history: [...event.history, { id: `${event.id}-h-${Date.now()}`, at: now, by: user.name, text: 'Informações do evento atualizadas.' }],
      } : event))
    } else {
      savedId = newEventId()
      const created: InstitutionalEvent = {
        ...base,
        id: savedId,
        participants: [],
        history: [{ id: `${savedId}-h-1`, at: now, by: user.name, text: 'Evento criado.' }],
        demo: true,
      }
      setEvents((list) => [created, ...list])
    }
    toast.success(current ? 'Evento atualizado.' : 'Evento criado.', 'As alterações já estão disponíveis na listagem e no calendário.')
    navigate(`/eventos/${savedId}`)
  }

  return (
    <>
      <PageHeader
        title={current ? 'Editar evento' : 'Novo evento'}
        description="Preencha as informações institucionais e a programação."
        breadcrumbs={[{ label: 'Eventos', to: '/eventos' }, ...(current ? [{ label: current.name, to: `/eventos/${current.id}` }] : []), { label: current ? 'Editar' : 'Novo evento' }]}
      />
      <Card className="mx-auto w-full max-w-4xl" pad="lg">
        <div className="space-y-5">
          <TextInput label="Nome do evento" required value={form.name} error={errors.name} onChange={(event) => set('name', event.target.value)} placeholder="Ex.: Tarde de convivência" />
          <Textarea label="Descrição" required rows={4} value={form.description} error={errors.description} onChange={(event) => set('description', event.target.value)} />
          <div className="grid gap-5 sm:grid-cols-3">
            <TextInput label="Data" type="date" min={editing ? undefined : dateKey(new Date())} required value={form.date} error={errors.date} onChange={(event) => set('date', event.target.value)} />
            <TextInput label="Início" type="time" required value={form.start} error={errors.start} onChange={(event) => set('start', event.target.value)} />
            <TextInput label="Término" type="time" required value={form.end} error={errors.end} onChange={(event) => set('end', event.target.value)} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextInput label="Local" required value={form.location} error={errors.location} onChange={(event) => set('location', event.target.value)} />
            <SelectInput label="Categoria" required value={form.category} onChange={(event) => set('category', event.target.value as EventCategory)} options={(Object.keys(EVENT_CATEGORY_LABEL) as EventCategory[]).map((value) => ({ value, label: EVENT_CATEGORY_LABEL[value] }))} />
          </div>
          <SelectInput label="Situação" required value={form.status} onChange={(event) => set('status', event.target.value as EventStatus)} options={(Object.keys(EVENT_STATUS_LABEL) as EventStatus[]).map((value) => ({ value, label: EVENT_STATUS_LABEL[value] }))} />

          <div>
            <SearchSelect
              label="Adicionar responsável"
              required
              hint="É possível vincular mais de uma pessoa."
              value={responsibleToAdd}
              onChange={(id) => {
                setResponsibleToAdd(id)
                addResponsible(id)
              }}
              options={options}
              placeholder="Buscar na equipe"
              error={errors.responsibleIds}
            />
            {form.responsibleIds.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {form.responsibleIds.map((id) => {
                  const person = staff.find((item) => item.id === id)
                  return (
                    <Badge key={id} tone="petrol" className="gap-2">
                      <UserPlus className="size-3.5" />
                      {person?.name ?? 'Pessoa não identificada'}
                      <IconButton label={`Remover ${person?.name ?? 'responsável'}`} onClick={() => removeResponsible(id)} className="size-7 min-h-0 text-primary">
                        <X className="size-3.5" />
                      </IconButton>
                    </Badge>
                  )
                })}
              </div>
            )}
          </div>

          <Textarea
            label="Programação"
            rows={5}
            value={form.schedule}
            error={errors.schedule}
            hint="Uma atividade por linha. Exemplo: 14:00 - Acolhida"
            onChange={(event) => set('schedule', event.target.value)}
          />

          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-5">
            <Button variant="secondary" to={current ? `/eventos/${current.id}` : '/eventos'}>Cancelar</Button>
            <Button onClick={save} leftIcon={current ? <Save className="size-5" /> : <CalendarPlus className="size-5" />}>{current ? 'Salvar alterações' : 'Criar evento'}</Button>
          </div>
        </div>
      </Card>
    </>
  )
}
