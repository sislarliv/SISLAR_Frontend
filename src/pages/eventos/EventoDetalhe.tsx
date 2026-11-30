import { useMemo, useState } from 'react'
import { CalendarDays, CalendarX2, Clock3, MapPin, Pencil, Plus, Trash2, UserRound, UsersRound } from 'lucide-react'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, KeyValue, PageHeader, SearchSelect, SectionTitle, SelectInput, Sheet, TextInput, Timeline, TimelineItem, useToast } from '@/components/ui'
import { buildSeedMembers } from '@/data/equipe'
import { EVENT_CATEGORY_LABEL, PARTICIPANT_KIND_LABEL, type InstitutionalEvent, type EventParticipant, type ParticipantKind } from '@/data/events'
import { PATIENTS } from '@/data/patients'
import { formatDate, formatDateTime } from '@/lib/format'
import { useDemo } from '@/state/demo'
import { useSession, useUser } from '@/state/session'
import { useCollection } from '@/state/store'
import { useParams } from 'react-router'
import { EventStatusBadge } from './shared'

const MEMBERS = buildSeedMembers()

export default function EventoDetalhe() {
  const { eventId } = useParams()
  const [events, setEvents] = useCollection('events')
  const { can, staff } = useSession()
  const user = useUser()
  const { forceError } = useDemo()
  const toast = useToast()
  const event = events.find((item) => item.id === eventId)
  const [participantOpen, setParticipantOpen] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<EventParticipant | null>(null)
  const [kind, setKind] = useState<ParticipantKind>('idoso')
  const [referenceId, setReferenceId] = useState('')
  const [guestName, setGuestName] = useState('')
  const [participantError, setParticipantError] = useState('')

  const participantOptions = useMemo(() => {
    if (kind === 'idoso') return PATIENTS.map((person) => ({ value: person.id, label: person.name, description: `${person.wing} · Quarto ${person.room}` }))
    if (kind === 'funcionario') return MEMBERS.filter((person) => person.kind === 'funcionario' && person.active).map((person) => ({ value: person.id, label: person.name, description: `${person.role} · ${person.area}` }))
    if (kind === 'voluntario') return MEMBERS.filter((person) => person.kind === 'voluntario' && person.active).map((person) => ({ value: person.id, label: person.name, description: person.role }))
    return []
  }, [kind])

  if (!event) {
    return <EmptyState title="Evento não encontrado" description="Este evento não existe na sessão atual." action={<Button to="/eventos">Voltar aos eventos</Button>} />
  }

  const responsibleNames = event.responsibleIds.map((id) => staff.find((person) => person.id === id)?.name).filter(Boolean).join(', ') || 'Não informado'
  const updateEvent = (updater: (current: InstitutionalEvent) => InstitutionalEvent) => setEvents((list) => list.map((item) => item.id === event.id ? updater(item) : item))

  const cancelEvent = () => {
    if (forceError) return toast.error('Não foi possível cancelar o evento.', 'Nenhuma informação foi alterada.')
    const now = new Date().toISOString()
    updateEvent((current) => ({
      ...current,
      status: 'cancelado',
      history: [...current.history, { id: `${current.id}-h-${Date.now()}`, at: now, by: user.name, text: 'Evento cancelado.' }],
    }))
    setCancelOpen(false)
    toast.success('Evento cancelado.', 'O registro foi mantido no histórico e no calendário.')
  }

  const addParticipant = () => {
    const name = kind === 'convidado' ? guestName.trim() : participantOptions.find((option) => option.value === referenceId)?.label
    if (!name) {
      setParticipantError(kind === 'convidado' ? 'Informe o nome do convidado.' : 'Selecione uma pessoa.')
      return
    }
    const duplicate = event.participants.some((participant) =>
      kind === 'convidado'
        ? participant.kind === kind && participant.name.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR')
        : participant.kind === kind && participant.referenceId === referenceId,
    )
    if (duplicate) {
      setParticipantError('Esta pessoa já está vinculada ao evento.')
      return
    }
    if (forceError) return toast.error('Não foi possível adicionar o participante.', 'A lista não foi alterada.')
    const now = new Date().toISOString()
    const participant: EventParticipant = {
      id: `${event.id}-participante-${Date.now()}`,
      kind,
      referenceId: kind === 'convidado' ? undefined : referenceId,
      name,
    }
    updateEvent((current) => ({
      ...current,
      participants: [...current.participants, participant],
      history: [...current.history, { id: `${current.id}-h-${Date.now()}`, at: now, by: user.name, text: `Participante adicionado: ${PARTICIPANT_KIND_LABEL[kind]}.` }],
    }))
    setReferenceId('')
    setGuestName('')
    setParticipantError('')
    setParticipantOpen(false)
    toast.success('Participante adicionado.', 'A lista do evento foi atualizada.')
  }

  const removeParticipant = () => {
    if (!removeTarget) return
    if (forceError) return toast.error('Não foi possível remover o participante.', 'A lista não foi alterada.')
    const now = new Date().toISOString()
    updateEvent((current) => ({
      ...current,
      participants: current.participants.filter((participant) => participant.id !== removeTarget.id),
      history: [...current.history, { id: `${current.id}-h-${Date.now()}`, at: now, by: user.name, text: `Participante removido: ${PARTICIPANT_KIND_LABEL[removeTarget.kind]}.` }],
    }))
    setRemoveTarget(null)
    toast.success('Participante removido.', 'A alteração ficou registrada no histórico.')
  }

  return (
    <>
      <PageHeader
        title={event.name}
        description={event.description}
        breadcrumbs={[{ label: 'Eventos', to: '/eventos' }, { label: event.name }]}
        actions={
          can('evento.manage') ? (
            <>
              {event.status !== 'cancelado' && <Button variant="secondary" to={`/eventos/${event.id}/editar`} leftIcon={<Pencil className="size-5" />}>Editar</Button>}
              {event.status !== 'cancelado' && <Button variant="danger" onClick={() => setCancelOpen(true)} leftIcon={<CalendarX2 className="size-5" />}>Cancelar evento</Button>}
            </>
          ) : undefined
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(20rem,0.75fr)]">
        <div className="space-y-5">
          <Card pad="lg">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <EventStatusBadge status={event.status} />
              <Badge tone="teal">{EVENT_CATEGORY_LABEL[event.category]}</Badge>
              {event.demo && <Badge tone="neutral">Demonstração</Badge>}
            </div>
            <KeyValue
              cols={2}
              items={[
                { label: 'Data', value: formatDate(`${event.date}T12:00:00`) },
                { label: 'Horário', value: `${event.start} às ${event.end}` },
                { label: 'Local', value: <span className="inline-flex items-center gap-2"><MapPin className="size-4 text-ink-3" />{event.location}</span> },
                { label: 'Responsáveis', value: responsibleNames },
                { label: 'Categoria', value: EVENT_CATEGORY_LABEL[event.category] },
                { label: 'Participantes vinculados', value: event.participants.length },
              ]}
            />
          </Card>

          <Card>
            <SectionTitle title="Programação" description="Atividades previstas para o evento." icon={<Clock3 />} />
            {event.schedule.length === 0 ? (
              <EmptyState compact title="Programação ainda não informada" />
            ) : (
              <Timeline className="mt-4">
                {event.schedule.map((item, index) => (
                  <TimelineItem key={item.id} time={item.time} title={item.title} icon={<CalendarDays />} tone="teal" last={index === event.schedule.length - 1} />
                ))}
              </Timeline>
            )}
          </Card>
        </div>

        <Card>
          <SectionTitle
            title="Participantes"
            description={can('evento.participantes.view') ? 'Lista nominal protegida por permissão específica.' : 'Informações pessoais protegidas.'}
            icon={<UsersRound />}
            action={can('evento.participantes.manage') ? <Button size="sm" onClick={() => setParticipantOpen(true)} leftIcon={<Plus className="size-4" />}>Adicionar</Button> : undefined}
          />
          {!can('evento.participantes.view') ? (
            <Alert tone="info" title={`${event.participants.length} participante(s) vinculado(s)`}>
              Seu perfil pode consultar as informações institucionais do evento, mas não a lista nominal ou dados dos participantes.
            </Alert>
          ) : event.participants.length === 0 ? (
            <EmptyState compact title="Nenhum participante vinculado" description="A lista pode ser preenchida pela Administração ou Gestão assistencial." />
          ) : (
            <ul className="divide-y divide-line">
              {event.participants.map((participant) => (
                <li key={participant.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary" aria-hidden><UserRound className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{participant.name}</p>
                    <p className="text-sm text-ink-3">{PARTICIPANT_KIND_LABEL[participant.kind]}</p>
                  </div>
                  {can('evento.participantes.manage') && (
                    <Button size="sm" variant="ghost" onClick={() => setRemoveTarget(participant)} leftIcon={<Trash2 className="size-4" />}>Remover</Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Sheet
        open={participantOpen && can('evento.participantes.manage')}
        onClose={() => setParticipantOpen(false)}
        title="Adicionar participante"
        description="Vincule um cadastro existente ou registre um convidado."
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setParticipantOpen(false)}>Cancelar</Button><Button onClick={addParticipant}>Adicionar</Button></div>}
      >
        <div className="space-y-4">
          <SelectInput
            label="Tipo de participante"
            value={kind}
            onChange={(input) => {
              setKind(input.target.value as ParticipantKind)
              setReferenceId('')
              setGuestName('')
              setParticipantError('')
            }}
            options={(Object.keys(PARTICIPANT_KIND_LABEL) as ParticipantKind[]).map((value) => ({ value, label: PARTICIPANT_KIND_LABEL[value] }))}
          />
          {kind === 'convidado' ? (
            <TextInput label="Nome do convidado" required value={guestName} error={participantError} onChange={(input) => { setGuestName(input.target.value); setParticipantError('') }} />
          ) : (
            <SearchSelect
              label={PARTICIPANT_KIND_LABEL[kind]}
              required
              value={referenceId}
              onChange={(value) => { setReferenceId(value); setParticipantError('') }}
              options={participantOptions}
              error={participantError}
              placeholder="Buscar cadastro"
            />
          )}
        </div>
      </Sheet>

      <ConfirmDialog
        open={cancelOpen && can('evento.manage')}
        onCancel={() => setCancelOpen(false)}
        onConfirm={cancelEvent}
        title="Cancelar este evento?"
        description="O evento não será apagado. A situação mudará para cancelado e a alteração ficará registrada."
        confirmLabel="Cancelar evento"
        tone="danger"
      />
      <ConfirmDialog
        open={!!removeTarget && can('evento.participantes.manage')}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={removeParticipant}
        title="Remover participante?"
        description={removeTarget ? `${removeTarget.name} deixará de aparecer na lista deste evento.` : undefined}
        confirmLabel="Remover"
        tone="danger"
      />
    </>
  )
}
