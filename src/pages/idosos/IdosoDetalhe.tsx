import type { ElderRecord } from '@/data/elders'
import { useState } from 'react'
import { AlertTriangle, Bed, BellPlus, Building2, Clock3, Mail, MapPin, Pencil, Phone, RefreshCw, ShieldCheck, UserRound, UsersRound } from 'lucide-react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  KeyValue,
  PageHeader,
  SectionTitle,
  SelectInput,
  Sheet,
  Textarea,
  TextInput,
  Timeline,
  TimelineItem,
  useToast,
} from '@/components/ui'
import {
  ELDER_ALERT_CATEGORY_LABEL,
  ELDER_ALERT_PRIORITY_LABEL,
  ELDER_SITUATION_LABEL,
  type ElderAlertCategory,
  type ElderAlertPriority,
  type ElderSituation,
} from '@/data/elders'
import { ageFrom, formatDate, formatDateTime } from '@/lib/format'
import { useDemo } from '@/state/demo'
import { useSession, useUser } from '@/state/session'
import { useCollection } from '@/state/store'
import { useParams } from 'react-router'
import { ElderSituationBadge, RegistrationBadge, SignalPriorityBadge, SignalStatusBadge } from './shared'

const localNow = () => {
  const value = new Date()
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset())
  return value.toISOString().slice(0, 16)
}

export default function IdosoDetalhe() {
  const { elderId } = useParams()
  const [elders, setElders] = useCollection('elders')
  const [rooms] = useCollection('rooms')
  const { can } = useSession()
  const user = useUser()
  const { forceError } = useDemo()
  const toast = useToast()
  const elder = elders.find((item) => item.id === elderId)
  const [situationOpen, setSituationOpen] = useState(false)
  const [signalOpen, setSignalOpen] = useState(false)
  const [situationForm, setSituationForm] = useState({ situation: elder?.situation ?? ('no_leito' as ElderSituation), at: localNow(), note: '' })
  const [signalForm, setSignalForm] = useState({ title: '', category: 'outro' as ElderAlertCategory, description: '', priority: 'media' as ElderAlertPriority, at: localNow() })
  const [errors, setErrors] = useState<Record<string, string>>({})

  if (!elder) return <EmptyState title="Idoso não encontrado" description="Este cadastro não existe na sessão atual." action={<Button to="/modulos/idosos">Voltar aos cadastros</Button>} />

  const room = rooms.find((item) => item.id === elder.roomId)
  const bed = room?.beds.find((item) => item.id === elder.bedId)
  const roomName = room && bed ? `${room.wing} · Quarto ${room.code} · Leito ${bed.label}` : 'Sem acomodação atribuída'
  const activeSignals = elder.signals.filter((signal) => signal.status === 'ativa')
  const roomText = (roomId?: string, bedId?: string) => {
    const targetRoom = rooms.find((item) => item.id === roomId)
    const targetBed = targetRoom?.beds.find((item) => item.id === bedId)
    return targetRoom && targetBed ? `${targetRoom.wing} · Quarto ${targetRoom.code} · Leito ${targetBed.label}` : 'Sem acomodação anterior'
  }
  const update = (fn: (current: ElderRecord) => ElderRecord) => setElders((list) => list.map((item) => item.id === elder.id ? fn(item) : item))

  const saveSituation = () => {
    if (!situationForm.at) return setErrors({ situationAt: 'Informe a data e hora.' })
    if (forceError) return toast.error('Não foi possível atualizar a situação.', 'A situação anterior foi mantida.')
    const at = new Date(situationForm.at).toISOString()
    update((current) => ({
      ...current,
      situation: situationForm.situation,
      situationUpdatedAt: at,
      situationHistory: [...current.situationHistory, {
        id: `${current.id}-situacao-${Date.now()}`,
        situation: situationForm.situation,
        at,
        note: situationForm.note.trim() || undefined,
        by: user.name,
      }],
    }))
    setSituationOpen(false)
    setSituationForm({ situation: situationForm.situation, at: localNow(), note: '' })
    toast.success('Situação atualizada.', 'A alteração foi registrada no histórico.')
  }

  const addSignal = () => {
    const next: Record<string, string> = {}
    if (signalForm.title.trim().length < 3) next.signalTitle = 'Informe um título.'
    if (!signalForm.description.trim()) next.signalDescription = 'Informe a descrição.'
    if (!signalForm.at) next.signalAt = 'Informe a data e hora.'
    setErrors(next)
    if (Object.keys(next).length) return
    if (forceError) return toast.error('Não foi possível registrar a sinalização.', 'Os campos foram mantidos.')
    update((current) => ({
      ...current,
      signals: [...current.signals, {
        id: `${current.id}-sinal-${Date.now()}`,
        title: signalForm.title.trim(),
        category: signalForm.category,
        description: signalForm.description.trim(),
        priority: signalForm.priority,
        at: new Date(signalForm.at).toISOString(),
        by: user.name,
        status: 'ativa',
      }],
    }))
    setSignalOpen(false)
    setSignalForm({ title: '', category: 'outro', description: '', priority: 'media', at: localNow() })
    toast.success('Sinalização registrada.', 'A informação já aparece no cadastro do idoso.')
  }

  const resolveSignal = (signalId: string) => {
    if (forceError) return toast.error('Não foi possível resolver a sinalização.', 'Nenhuma informação foi alterada.')
    update((current) => ({ ...current, signals: current.signals.map((signal) => signal.id === signalId ? { ...signal, status: 'resolvida' } : signal) }))
    toast.success('Sinalização resolvida.')
  }

  return (
    <>
      <PageHeader
        title={elder.socialName || elder.name}
        description={`${elder.code} · ${ageFrom(elder.birthDate)} anos`}
        breadcrumbs={[{ label: 'Cadastro de idosos', to: '/modulos/idosos' }, { label: elder.socialName || elder.name }]}
        actions={
          <>
            {(can('agenda.visualizar') || can('atendimento-clinico.visualizar') || can('fisioterapia.visualizar')) && <Button variant="secondary" to={`/modulos/idosos/${elder.id}/atendimentos`}>Histórico de atendimentos</Button>}
            {can('idoso.manage') && <Button to={`/modulos/idosos/${elder.id}/editar`} leftIcon={<Pencil className="size-5" />}>Editar cadastro</Button>}
          </>
        }
      />

      <Card className="mb-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {elder.photoUrl ? <img src={elder.photoUrl} alt="" className="size-24 shrink-0 rounded-full object-cover ring-2 ring-surface shadow-1" /> : <Avatar name={elder.socialName || elder.name} size="xl" />}
          <div className="min-w-0 flex-1">
            <p className="font-display text-2xl font-extrabold text-ink">{elder.socialName || elder.name}</p>
            {elder.socialName && <p className="text-ink-2">Nome civil: {elder.name}</p>}
            <p className="mt-1 flex items-center gap-2 text-ink-2"><Bed className="size-5" aria-hidden />{roomName}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <ElderSituationBadge situation={elder.situation} />
              <RegistrationBadge status={elder.registrationStatus} />
              {activeSignals.length > 0 && can('idoso.signal.view') && <Badge tone="warn" icon={<AlertTriangle />}>{activeSignals.length} sinalização(ões) ativa(s)</Badge>}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card>
          <SectionTitle title="Dados pessoais" icon={<UserRound />} />
          <KeyValue cols={2} items={[
            { label: 'Nome completo', value: elder.name },
            { label: 'Nome social', value: elder.socialName || 'Não informado' },
            { label: 'Data de nascimento', value: formatDate(`${elder.birthDate}T12:00:00`) },
            { label: 'Idade', value: `${ageFrom(elder.birthDate)} anos` },
            { label: 'Documento', value: can('idoso.sensitive.view') ? elder.document || 'Não informado' : 'Acesso restrito' },
            { label: 'Endereço', value: can('idoso.sensitive.view') ? elder.address || 'Não informado' : 'Acesso restrito' },
          ]} />
        </Card>

        <Card>
          <SectionTitle title="Informações institucionais" icon={<Building2 />} />
          <KeyValue cols={2} items={[
            { label: 'Identificador interno', value: elder.code },
            { label: 'Data de entrada', value: formatDate(`${elder.admissionDate}T12:00:00`) },
            { label: 'Situação cadastral', value: <RegistrationBadge status={elder.registrationStatus} /> },
            { label: 'Observações gerais', value: elder.notes || 'Nenhuma observação' },
          ]} />
        </Card>

        <Card>
          <SectionTitle title="Responsáveis e contatos" icon={<UsersRound />} />
          {!can('idoso.sensitive.view') ? (
            <Alert tone="info" title="Informações protegidas">Seu perfil pode consultar o cadastro geral, mas não os dados pessoais dos contatos.</Alert>
          ) : elder.contacts.length === 0 ? (
            <EmptyState compact title="Nenhum contato vinculado" />
          ) : (
            <div className="space-y-3">
              {elder.contacts.map((contact) => (
                <div key={contact.id} className="rounded-[var(--r-md)] bg-surface-2 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-ink">{contact.name}</p>
                      <p className="text-sm text-ink-3">{contact.relation}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {contact.legalResponsible && <Badge tone="petrol">Responsável legal</Badge>}
                      {contact.emergencyContact && <Badge tone="orange">Emergência</Badge>}
                    </div>
                  </div>
                  <p className="mt-2 flex items-center gap-2 text-sm text-ink-2"><Phone className="size-4" />{contact.phone}{contact.alternatePhone ? ` · ${contact.alternatePhone}` : ''}</p>
                  {contact.email && <p className="mt-1 flex items-center gap-2 text-sm text-ink-2"><Mail className="size-4" />{contact.email}</p>}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle
            title="Acomodação"
            description="A ocupação do leito é independente da situação atual do idoso."
            icon={<Bed />}
            action={can('idoso.transfer') ? <Button size="sm" variant="secondary" to={`/modulos/idosos/transferir/${elder.id}`} leftIcon={<RefreshCw className="size-4" />}>Transferir</Button> : undefined}
          />
          <KeyValue cols={1} items={[
            { label: 'Acomodação atual', value: roomName },
            { label: 'Situação da ocupação', value: room && bed ? <Badge tone="petrol">Ocupado por este idoso</Badge> : <Badge tone="neutral">Sem vínculo</Badge> },
          ]} />
          <div className="mt-5 border-t border-line pt-4">
            <p className="mb-3 font-display font-bold text-ink">Histórico de transferências</p>
            {elder.transferHistory.length === 0 ? (
              <p className="text-sm text-ink-3">Nenhuma transferência registrada.</p>
            ) : (
              <Timeline>
                {[...elder.transferHistory].reverse().map((transfer, index, list) => (
                  <TimelineItem
                    key={transfer.id}
                    title={`${roomText(transfer.fromRoomId, transfer.fromBedId)} → ${roomText(transfer.toRoomId, transfer.toBedId)}`}
                    time={formatDateTime(transfer.at)}
                    meta={`${transfer.reason} · ${transfer.by}${transfer.notes ? ` · ${transfer.notes}` : ''}`}
                    icon={<Bed />}
                    tone="teal"
                    last={index === list.length - 1}
                  />
                ))}
              </Timeline>
            )}
          </div>
        </Card>

        <Card>
          <SectionTitle
            title="Situação atual"
            description={`Última atualização em ${formatDateTime(elder.situationUpdatedAt)}.`}
            icon={<Clock3 />}
            action={can('idoso.situation.manage') ? <Button size="sm" variant="secondary" onClick={() => setSituationOpen(true)}>Atualizar situação</Button> : undefined}
          />
          <ElderSituationBadge situation={elder.situation} />
          <div className="mt-5 border-t border-line pt-4">
            <Timeline>
              {[...elder.situationHistory].reverse().map((item, index, list) => (
                <TimelineItem key={item.id} title={ELDER_SITUATION_LABEL[item.situation]} time={formatDateTime(item.at)} meta={`${item.by}${item.note ? ` · ${item.note}` : ''}`} icon={<Clock3 />} tone="petrol" last={index === list.length - 1} />
              ))}
            </Timeline>
          </div>
        </Card>

        <Card>
          <SectionTitle
            title="Alertas e sinalizações"
            description="Informações administrativas, de convivência, segurança e cuidado."
            icon={<AlertTriangle />}
            action={can('idoso.signal.manage') ? <Button size="sm" onClick={() => setSignalOpen(true)} leftIcon={<BellPlus className="size-4" />}>Nova sinalização</Button> : undefined}
          />
          {!can('idoso.signal.view') ? (
            <Alert tone="info" title="Acesso restrito">Seu perfil não possui acesso às sinalizações deste cadastro.</Alert>
          ) : elder.signals.length === 0 ? (
            <EmptyState compact title="Nenhuma sinalização registrada" />
          ) : (
            <div className="space-y-3">
              {[...elder.signals].reverse().map((signal) => (
                <div key={signal.id} className="rounded-[var(--r-md)] border border-line p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-ink">{signal.title}</p>
                      <p className="text-sm text-ink-3">{ELDER_ALERT_CATEGORY_LABEL[signal.category]} · {formatDateTime(signal.at)}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5"><SignalPriorityBadge priority={signal.priority} /><SignalStatusBadge status={signal.status} /></div>
                  </div>
                  <p className="mt-2 text-ink-2">{signal.description}</p>
                  <p className="mt-2 text-xs text-ink-3">Registrado por {signal.by}</p>
                  {signal.status === 'ativa' && can('idoso.signal.manage') && <Button size="sm" variant="ghost" className="mt-2" onClick={() => resolveSignal(signal.id)} leftIcon={<ShieldCheck className="size-4" />}>Marcar como resolvida</Button>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Sheet
        open={situationOpen && can('idoso.situation.manage')}
        onClose={() => setSituationOpen(false)}
        title="Atualizar situação do idoso"
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setSituationOpen(false)}>Cancelar</Button><Button onClick={saveSituation}>Salvar situação</Button></div>}
      >
        <div className="space-y-4">
          <SelectInput label="Nova situação" required value={situationForm.situation} onChange={(event) => setSituationForm({ ...situationForm, situation: event.target.value as ElderSituation })} options={(Object.keys(ELDER_SITUATION_LABEL) as ElderSituation[]).map((value) => ({ value, label: ELDER_SITUATION_LABEL[value] }))} />
          <TextInput label="Data e hora" type="datetime-local" required value={situationForm.at} error={errors.situationAt} onChange={(event) => setSituationForm({ ...situationForm, at: event.target.value })} />
          <Textarea label="Observação" rows={4} value={situationForm.note} onChange={(event) => setSituationForm({ ...situationForm, note: event.target.value })} />
        </div>
      </Sheet>

      <Sheet
        open={signalOpen && can('idoso.signal.manage')}
        onClose={() => setSignalOpen(false)}
        title="Nova sinalização"
        description="Registre somente informações necessárias para a rotina institucional."
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setSignalOpen(false)}>Cancelar</Button><Button onClick={addSignal}>Registrar sinalização</Button></div>}
      >
        <div className="space-y-4">
          <TextInput label="Título" required value={signalForm.title} error={errors.signalTitle} onChange={(event) => setSignalForm({ ...signalForm, title: event.target.value })} />
          <SelectInput label="Categoria" required value={signalForm.category} onChange={(event) => setSignalForm({ ...signalForm, category: event.target.value as ElderAlertCategory })} options={(Object.keys(ELDER_ALERT_CATEGORY_LABEL) as ElderAlertCategory[]).map((value) => ({ value, label: ELDER_ALERT_CATEGORY_LABEL[value] }))} />
          <SelectInput label="Prioridade" required value={signalForm.priority} onChange={(event) => setSignalForm({ ...signalForm, priority: event.target.value as ElderAlertPriority })} options={(Object.keys(ELDER_ALERT_PRIORITY_LABEL) as ElderAlertPriority[]).map((value) => ({ value, label: ELDER_ALERT_PRIORITY_LABEL[value] }))} />
          <TextInput label="Data e hora" type="datetime-local" required value={signalForm.at} error={errors.signalAt} onChange={(event) => setSignalForm({ ...signalForm, at: event.target.value })} />
          <Textarea label="Descrição" required rows={5} value={signalForm.description} error={errors.signalDescription} onChange={(event) => setSignalForm({ ...signalForm, description: event.target.value })} />
        </div>
      </Sheet>
    </>
  )
}
