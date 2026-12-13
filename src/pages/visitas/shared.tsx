import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { CalendarX2, DoorClosed, DoorOpen, UserX } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Tabs, Textarea, useToast, type Tone } from '@/components/ui'
import { MAX_PEOPLE_PER_ELDER, VISIT_STATUS_LABEL, peopleInSlot, visitPeople, type Visit, type VisitStatus } from '@/data/visits'
import { PATIENTS } from '@/data/patients'
import { dateKey } from '@/data/agenda'
import { errorMessage } from '@/lib/api'
import { useCan } from '@/state/session'
import { useCollection } from '@/state/store'
import { useDemo } from '@/state/demo'
import { cancelVisit, checkInVisit, checkOutVisit, markVisitNoShow } from '@/services/visits'

export const VISIT_TONE: Record<VisitStatus, Tone> = { agendada: 'petrol', presente: 'teal', realizada: 'ok', cancelada: 'neutral', nao_compareceu: 'warn' }
export const VisitStatusBadge = ({ status }: { status: VisitStatus }) => <Badge tone={VISIT_TONE[status]}>{VISIT_STATUS_LABEL[status]}</Badge>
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
    </div>
  )
}

/** Ações da portaria sobre uma visita. Cada ação grava um item no histórico da visita. */
export function VisitActions({ visit, size = 'sm', onUpdated }: { visit: Visit; size?: 'sm' | 'md'; onUpdated?: () => void }) {
  const [, setVisits] = useCollection('visits')
  const [visits] = useCollection('visits')
  const can = useCan()
  const toast = useToast()
  const { forceError } = useDemo()
  const [dialog, setDialog] = useState<null | 'cancel' | 'noshow' | 'checkout'>(null)
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const closeDialog = useCallback(() => {
    setDialog(null)
    setReason('')
    setErr('')
  }, [])
  if (!can('visita.manage')) return null

  const apply = async (action: () => Promise<Visit>, ok: string) => {
    if (forceError) return toast.error('Não foi possível salvar a alteração.', 'Nada foi alterado. Tente novamente.')
    setSaving(true)
    try {
      const updated = await action()
      setVisits((list) => list.map((item) => item.id === visit.id ? { ...updated, patient: updated.patient ?? item.patient } : item))
      onUpdated?.()
      toast.success(ok)
      setDialog(null)
      setReason('')
      setErr('')
    } catch (error) {
      toast.error('Não foi possível salvar a alteração.', errorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  const checkIn = () => {
    if (visit.date !== todayKey()) return toast.error('Entrada só é registrada no dia da visita.')
    const present = visits.filter((v) => v.patientId === visit.patientId && v.status === 'presente' && v.id !== visit.id).reduce((n, v) => n + visitPeople(v), 0)
    if (present + visitPeople(visit) > MAX_PEOPLE_PER_ELDER) return toast.error('Limite de visitantes atingido.', `Já há ${present} pessoa(s) com ${visit.patient?.name ?? patientOf(visit.patientId)?.name ?? 'este idoso'}. O máximo é ${MAX_PEOPLE_PER_ELDER} ao mesmo tempo.`)
    if (patientOf(visit.patientId)?.status === 'hospital') return toast.error('Idoso está hospitalizado.', 'Cancele ou reagende a visita.')
    return apply(() => checkInVisit(visit.id), `Entrada de ${visit.visitorName} registrada.`)
  }
  const checkOut = () => apply(() => checkOutVisit(visit.id), `Saída de ${visit.visitorName} registrada.`)
  const needReason = (kind: 'cancel' | 'noshow') => {
    if (reason.trim().length < 5) return setErr('Descreva o motivo (mínimo de 5 letras).')
    if (kind === 'cancel') return apply(() => cancelVisit(visit.id, reason.trim()), 'Visita cancelada.')
    return apply(() => markVisitNoShow(visit.id, reason.trim()), 'Ausência registrada.')
  }

  const btn = size === 'sm' ? 'sm' : 'md'
  return (
    <div className="flex flex-wrap gap-2" data-no-row>
      {visit.status === 'agendada' && (
        <>
          <Button size={btn} loading={saving} leftIcon={<DoorOpen className="size-4" />} onClick={checkIn}>Registrar entrada</Button>
          {visit.date <= todayKey() && <Button size={btn} variant="secondary" disabled={saving} leftIcon={<UserX className="size-4" />} onClick={() => setDialog('noshow')}>Não compareceu</Button>}
          <Button size={btn} variant="secondary" to={`/modulos/visitas/${visit.id}/editar`}>Reagendar</Button>
          <Button size={btn} variant="ghost" disabled={saving} leftIcon={<CalendarX2 className="size-4" />} onClick={() => setDialog('cancel')}>Cancelar</Button>
        </>
      )}
      {visit.status === 'presente' && <Button size={btn} variant="secondary" disabled={saving} leftIcon={<DoorClosed className="size-4" />} onClick={() => setDialog('checkout')}>Registrar saída</Button>}

      <ConfirmDialog open={dialog === 'checkout'} loading={saving} title="Registrar saída?" description={`${visit.visitorName} deixa a instituição e a visita será concluída.`} confirmLabel="Registrar saída" onCancel={closeDialog} onConfirm={checkOut} />
      <ConfirmDialog
        open={dialog === 'cancel' || dialog === 'noshow'}
        loading={saving}
        tone="warn"
        title={dialog === 'cancel' ? 'Cancelar visita?' : 'Registrar ausência?'}
        description={dialog === 'cancel' ? 'A visita fica no histórico como cancelada. Nada é apagado.' : 'A visita fica no histórico como não comparecimento.'}
        confirmLabel={dialog === 'cancel' ? 'Cancelar visita' : 'Registrar ausência'}
        cancelLabel="Voltar"
        onCancel={closeDialog}
        onConfirm={() => needReason(dialog === 'cancel' ? 'cancel' : 'noshow')}
      >
        <Textarea label={dialog === 'cancel' ? 'Motivo do cancelamento' : 'Observação'} required rows={3} value={reason} onChange={(e) => (setReason(e.target.value), setErr(''))} error={err} />
      </ConfirmDialog>
    </div>
  )
}

export const PatientLink = ({ id, name, className }: { id: string; name?: string; className?: string }) => <Link to={`/prontuarios/${id}`} className={className}>{patientOf(id)?.name ?? name ?? 'Idoso não identificado'}</Link>
export { peopleInSlot }
