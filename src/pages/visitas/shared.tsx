import { useState } from 'react'
import { Link } from 'react-router'
import { CalendarX2, DoorClosed, DoorOpen, ShieldCheck, ShieldX, UserX } from 'lucide-react'
import { Badge, Button, ConfirmDialog, SelectInput, Tabs, Textarea, useToast, type Tone } from '@/components/ui'
import { GUARDIAN_CHANNELS, GUARDIAN_LABEL, MAX_PEOPLE_PER_ELDER, VISIT_STATUS_LABEL, peopleInSlot, visitPeople, type GuardianStatus, type Visit, type VisitStatus } from '@/data/visits'
import { PATIENTS } from '@/data/patients'
import { dateKey } from '@/data/agenda'
import { useCan, useUser } from '@/state/session'
import { useCollection } from '@/state/store'
import { useDemo } from '@/state/demo'
import { uid } from '@/lib/format'

export const VISIT_TONE: Record<VisitStatus, Tone> = { agendada: 'petrol', presente: 'teal', realizada: 'ok', cancelada: 'neutral', nao_compareceu: 'warn' }
export const VisitStatusBadge = ({ status }: { status: VisitStatus }) => <Badge tone={VISIT_TONE[status]}>{VISIT_STATUS_LABEL[status]}</Badge>
export const GUARDIAN_TONE: Record<GuardianStatus, Tone> = { pendente: 'warn', confirmada: 'ok', recusada: 'neutral' }
/** Mostra a confirmação do responsável legal somente para visitas agendadas ou com confirmação registrada. */
export const GuardianBadge = ({ visit }: { visit: Visit }) =>
  visit.guardianStatus && (visit.status === 'agendada' || visit.guardianStatus === 'recusada') ? <Badge tone={GUARDIAN_TONE[visit.guardianStatus]}>{GUARDIAN_LABEL[visit.guardianStatus]}</Badge> : null
export const patientOf = (id: string) => PATIENTS.find((p) => p.id === id)
export const todayKey = () => dateKey(new Date())

export function VisitTabs() {
  return (
    <Tabs
      label="Navegação de visitas"
      items={[
        { id: 'hoje', label: 'Portaria de hoje', to: '/modulos/visitas', end: true },
        { id: 'todas', label: 'Todas as visitas', to: '/modulos/visitas/todas' },
      ]}
      className="mb-5"
    />
  )
}

export function VisitorCell({ visit }: { visit: Visit }) {
  return (
    <div>
      <p className="font-bold text-ink">{visit.visitorName}</p>
      <p className="text-sm text-ink-3">
        {visit.relation}
        {visit.companions > 0 && ` · +${visit.companions} acompanhante${visit.companions > 1 ? 's' : ''}`}
      </p>
      <div className="mt-1"><GuardianBadge visit={visit} /></div>
    </div>
  )
}

/** Ações da portaria sobre uma visita. Cada ação grava um item no histórico da visita. */
export function VisitActions({ visit, size = 'sm' }: { visit: Visit; size?: 'sm' | 'md' }) {
  const [, setVisits] = useCollection('visits')
  const [visits] = useCollection('visits')
  const can = useCan()
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [dialog, setDialog] = useState<null | 'cancel' | 'noshow' | 'checkout' | 'guardian' | 'refuse'>(null)
  const [channel, setChannel] = useState<string>(GUARDIAN_CHANNELS[0])
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  if (!can('visita.manage')) return null

  const apply = (patch: Partial<Visit>, text: string, ok: string) => {
    if (forceError) return toast.error('Não foi possível salvar a alteração.', 'Nada foi alterado. Tente novamente.')
    const now = new Date().toISOString()
    setVisits((l) => l.map((v) => (v.id === visit.id ? { ...v, ...patch, history: [...v.history, { id: uid('vh'), at: now, by: user.name, text }] } : v)))
    toast.success(ok)
    setDialog(null)
    setReason('')
    setErr('')
  }

  const confirmGuardian = () => {
    const who = visit.guardian?.name ?? 'responsável legal'
    apply({ guardianStatus: 'confirmada', guardianChannel: channel, guardianAt: new Date().toISOString() }, `Visita confirmada pelo responsável legal ${who} (${channel}).`, 'Confirmação do responsável registrada.')
  }
  const refuseGuardian = () => {
    if (reason.trim().length < 5) return setErr('Descreva o motivo informado pelo responsável (mínimo de 5 letras).')
    const who = visit.guardian?.name ?? 'responsável legal'
    apply({ guardianStatus: 'recusada', guardianChannel: channel, guardianAt: new Date().toISOString(), guardianNote: reason.trim(), status: 'cancelada', cancelReason: `Responsável legal não autorizou: ${reason.trim()}` }, `Visita não autorizada pelo responsável legal ${who} (${channel}). Motivo: ${reason.trim()}`, 'Visita cancelada por decisão do responsável.')
  }
  const checkIn = () => {
    if (visit.guardianStatus && visit.guardianStatus !== 'confirmada') return toast.error('Aguardando o responsável legal.', 'Registre a confirmação do responsável antes da entrada.')
    if (visit.date !== todayKey()) return toast.error('Entrada só é registrada no dia da visita.')
    const present = visits.filter((v) => v.patientId === visit.patientId && v.status === 'presente' && v.id !== visit.id).reduce((n, v) => n + visitPeople(v), 0)
    if (present + visitPeople(visit) > MAX_PEOPLE_PER_ELDER) return toast.error('Limite de visitantes atingido.', `Já há ${present} pessoa(s) com ${patientOf(visit.patientId)?.name}. O máximo é ${MAX_PEOPLE_PER_ELDER} ao mesmo tempo.`)
    if (patientOf(visit.patientId)?.status === 'hospital') return toast.error('Idoso está hospitalizado.', 'Cancele ou reagende a visita.')
    const now = new Date().toISOString()
    apply({ status: 'presente', checkInAt: now }, 'Entrada registrada na portaria.', `Entrada de ${visit.visitorName} registrada.`)
  }
  const checkOut = () => apply({ status: 'realizada', checkOutAt: new Date().toISOString() }, 'Saída registrada na portaria. Visita concluída.', `Saída de ${visit.visitorName} registrada.`)
  const needReason = (kind: 'cancel' | 'noshow') => {
    if (reason.trim().length < 5) return setErr('Descreva o motivo (mínimo de 5 letras).')
    if (kind === 'cancel') apply({ status: 'cancelada', cancelReason: reason.trim() }, `Visita cancelada. Motivo: ${reason.trim()}`, 'Visita cancelada.')
    else apply({ status: 'nao_compareceu', notes: [visit.notes, `Ausência: ${reason.trim()}`].filter(Boolean).join(' · ') }, `Visitante não compareceu. Observação: ${reason.trim()}`, 'Ausência registrada.')
  }

  const btn = size === 'sm' ? 'sm' : 'md'
  return (
    <div className="flex flex-wrap gap-2" data-no-row>
      {visit.status === 'agendada' && (
        <>
          {visit.guardianStatus === 'pendente' && <Button size={btn} leftIcon={<ShieldCheck className="size-4" />} onClick={() => setDialog('guardian')}>Registrar confirmação do responsável</Button>}
          {visit.guardianStatus === 'pendente' && <Button size={btn} variant="secondary" leftIcon={<ShieldX className="size-4" />} onClick={() => setDialog('refuse')}>Responsável não autorizou</Button>}
          <Button size={btn} variant={visit.guardianStatus === 'pendente' ? 'secondary' : 'primary'} leftIcon={<DoorOpen className="size-4" />} onClick={checkIn}>Registrar entrada</Button>
          {visit.date <= todayKey() && <Button size={btn} variant="secondary" leftIcon={<UserX className="size-4" />} onClick={() => setDialog('noshow')}>Não compareceu</Button>}
          <Button size={btn} variant="secondary" to={`/modulos/visitas/${visit.id}/editar`}>Reagendar</Button>
          <Button size={btn} variant="ghost" leftIcon={<CalendarX2 className="size-4" />} onClick={() => setDialog('cancel')}>Cancelar</Button>
        </>
      )}
      {visit.status === 'presente' && <Button size={btn} variant="secondary" leftIcon={<DoorClosed className="size-4" />} onClick={() => setDialog('checkout')}>Registrar saída</Button>}

      <ConfirmDialog open={dialog === 'guardian'} title="Responsável legal confirmou a visita?" description={`Registre que ${visit.guardian?.name ?? 'o responsável legal'}${visit.guardian?.phone ? ` (${visit.guardian.phone})` : ''} autorizou a visita de ${visit.visitorName}.`} confirmLabel="Registrar confirmação" cancelLabel="Voltar" onCancel={() => setDialog(null)} onConfirm={confirmGuardian}>
        <SelectInput label="Como o responsável confirmou" value={channel} onChange={(e) => setChannel(e.target.value)} options={GUARDIAN_CHANNELS.map((c) => ({ value: c, label: c }))} />
      </ConfirmDialog>
      <ConfirmDialog open={dialog === 'refuse'} tone="warn" title="Responsável não autorizou?" description="A visita será cancelada e o motivo fica no histórico. Nada é apagado." confirmLabel="Cancelar visita" cancelLabel="Voltar" onCancel={() => (setDialog(null), setErr(''), setReason(''))} onConfirm={refuseGuardian}>
        <SelectInput label="Como o responsável informou" value={channel} onChange={(e) => setChannel(e.target.value)} options={GUARDIAN_CHANNELS.map((c) => ({ value: c, label: c }))} />
        <Textarea label="Motivo informado" required rows={3} value={reason} onChange={(e) => (setReason(e.target.value), setErr(''))} error={err} />
      </ConfirmDialog>
      <ConfirmDialog open={dialog === 'checkout'} title="Registrar saída?" description={`${visit.visitorName} deixa a instituição e a visita será concluída.`} confirmLabel="Registrar saída" onCancel={() => setDialog(null)} onConfirm={checkOut} />
      <ConfirmDialog
        open={dialog === 'cancel' || dialog === 'noshow'}
        tone="warn"
        title={dialog === 'cancel' ? 'Cancelar visita?' : 'Registrar ausência?'}
        description={dialog === 'cancel' ? 'A visita fica no histórico como cancelada. Nada é apagado.' : 'A visita fica no histórico como não comparecimento.'}
        confirmLabel={dialog === 'cancel' ? 'Cancelar visita' : 'Registrar ausência'}
        cancelLabel="Voltar"
        onCancel={() => (setDialog(null), setErr(''), setReason(''))}
        onConfirm={() => needReason(dialog === 'cancel' ? 'cancel' : 'noshow')}
      >
        <Textarea label={dialog === 'cancel' ? 'Motivo do cancelamento' : 'Observação'} required rows={3} value={reason} onChange={(e) => (setReason(e.target.value), setErr(''))} error={err} />
      </ConfirmDialog>
    </div>
  )
}

export const PatientLink = ({ id, className }: { id: string; className?: string }) => <Link to={`/prontuarios/${id}`} className={className}>{patientOf(id)?.name}</Link>
export { peopleInSlot }
