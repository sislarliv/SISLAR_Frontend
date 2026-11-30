import { useMemo, useState } from 'react'
import { Ban, CheckCircle2, CircleDashed, Lock, Syringe, XCircle } from 'lucide-react'
import { Alert, Button, ChoiceGroup, EmptyState, ErrorState, ReadOnlyNotice, SegmentedControl, SelectInput, SearchSelect, Sheet, SkeletonList, Textarea, useToast } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useLoadState } from '@/hooks/useLoadState'
import { staffName } from '@/data/staff'
import { DENIED_REASON } from '@/lib/permissions'
import { dosesForToday, type DoseSlot } from '@/lib/supply'
import type { AdminStatus } from '@/lib/supply-types'
import { formatTime, plural } from '@/lib/format'
import { ControlledBadge, DOSE_LABEL, DoseBadge, PATIENT_FILTER_OPTIONS, checkerOptions, medLabel, patientName } from './shared'

type Shift = '' | 'manha' | 'tarde' | 'noite'
const shiftOf = (iso: string): Shift => {
  const h = new Date(iso).getHours()
  return h >= 6 && h < 13 ? 'manha' : h >= 13 && h < 19 ? 'tarde' : 'noite'
}

const STATUS_OPTIONS = [
  { value: 'administrada', label: 'Administrada', description: 'A dose foi dada ao morador.', icon: <CheckCircle2 className="size-5 text-ok-ink" aria-hidden /> },
  { value: 'recusada', label: 'Recusada', description: 'O morador não aceitou.', icon: <XCircle className="size-5 text-warn-ink" aria-hidden /> },
  { value: 'adiada', label: 'Adiada', description: 'Será feita em outro momento.', icon: <CircleDashed className="size-5 text-warn-ink" aria-hidden /> },
  { value: 'nao_administrada', label: 'Não administrada', description: 'Não foi possível dar a dose.', icon: <Ban className="size-5 text-ink-2" aria-hidden /> },
]

export default function Administracao() {
  const { status, retry } = useLoadState('farmacia:administracao')
  const [prescriptions] = useCollection('prescriptions')
  const [admins] = useCollection('administrations')
  const [items] = useCollection('stockItems')
  const can = useCan()
  const { user } = useSession()
  const supply = useSupply()
  const toast = useToast()
  const canAdmin = can('farmacia.administrar')

  const [shift, setShift] = useState<Shift>('')
  const [patientId, setPatientId] = useState('')
  const [state, setState] = useState('')
  const [group, setGroup] = useState<'horario' | 'idoso'>('horario')
  const [target, setTarget] = useState<DoseSlot | null>(null)
  const [adminStatus, setAdminStatus] = useState<AdminStatus>('administrada')
  const [reason, setReason] = useState('')
  const [checkerId, setCheckerId] = useState('')
  const [error, setError] = useState<{ reason?: string; checker?: string }>({})
  const [saving, setSaving] = useState(false)

  const doses = useMemo(() => dosesForToday(prescriptions, admins), [prescriptions, admins])
  const itemOf = (id: string) => items.find((i) => i.id === id)
  const filtered = useMemo(
    () => doses.filter((d) => (!shift || shiftOf(d.scheduledAt) === shift) && (!patientId || d.prescription.patientId === patientId) && (!state || d.state === state)),
    [doses, shift, patientId, state],
  )
  const groups = useMemo(() => {
    const map = new Map<string, DoseSlot[]>()
    for (const d of filtered) {
      const k = group === 'horario' ? formatTime(d.scheduledAt) : d.prescription.patientId
      map.set(k, [...(map.get(k) ?? []), d])
    }
    const arr = [...map.entries()]
    if (group === 'idoso') arr.sort((a, b) => patientName(a[0]).localeCompare(patientName(b[0]), 'pt-BR'))
    return arr
  }, [filtered, group])

  const open = (d: DoseSlot) => {
    setTarget(d)
    setAdminStatus('administrada')
    setReason('')
    setCheckerId('')
    setError({})
  }
  const close = () => !saving && setTarget(null)

  const targetItem = target ? itemOf(target.prescription.itemId) : undefined
  const needsChecker = !!targetItem?.controlled && adminStatus === 'administrada'

  const submit = () => {
    if (!target) return
    const e: typeof error = {}
    if (adminStatus !== 'administrada' && reason.trim().length < 5) e.reason = 'Informe o motivo (mínimo de 5 caracteres).'
    if (needsChecker && (!checkerId || checkerId === user?.id)) e.checker = 'Selecione outro profissional para conferir este medicamento controlado.'
    setError(e)
    if (e.reason || e.checker) return
    setSaving(true)
    const r = supply.recordAdministration({ prescriptionId: target.prescription.id, scheduledAt: target.scheduledAt, status: adminStatus, reason: adminStatus === 'administrada' ? undefined : reason, byId: user!.id, checkerId: needsChecker ? checkerId : undefined })
    setSaving(false)
    if (!r.ok) return toast.error('Não foi possível registrar', r.error)
    toast.success('Registro salvo', `${DOSE_LABEL[adminStatus]} · ${patientName(target.prescription.patientId)} às ${formatTime(target.scheduledAt)}. O registro não pode ser alterado.`)
    setTarget(null)
  }

  if (status === 'loading') return <SkeletonList count={5} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  const counts = { pendente: doses.filter((d) => d.state === 'pendente').length, atrasada: doses.filter((d) => d.state === 'atrasada').length }
  const filtering = !!(shift || patientId || state)

  return (
    <div className="min-w-0 space-y-5">
      {!canAdmin && <ReadOnlyNotice>Seu perfil pode consultar as doses, mas não registrar a administração.</ReadOnlyNotice>}

      <div className="rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1" data-surface>
        <p className="mb-3 text-sm text-ink-2">
          <strong className="text-ink">{plural(doses.length, 'dose prevista', 'doses previstas')} hoje</strong> · {counts.pendente} pendente(s) · {counts.atrasada} atrasada(s)
        </p>
        <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-3">
          <SelectInput label="Turno" value={shift} onChange={(e) => setShift(e.target.value as Shift)} options={[{ value: '', label: 'Todos os turnos' }, { value: 'manha', label: 'Manhã (06h–13h)' }, { value: 'tarde', label: 'Tarde (13h–19h)' }, { value: 'noite', label: 'Noite (19h–06h)' }]} />
          <SearchSelect label="Morador" options={PATIENT_FILTER_OPTIONS} value={patientId} onChange={setPatientId} placeholder="Todos os moradores" />
          <SelectInput label="Situação" value={state} onChange={(e) => setState(e.target.value)} options={[{ value: '', label: 'Todas as situações' }, ...Object.entries(DOSE_LABEL).map(([value, label]) => ({ value, label }))]} />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <SegmentedControl label="Agrupar por" value={group} onChange={setGroup} options={[{ value: 'horario', label: 'Horário' }, { value: 'idoso', label: 'Morador' }]} />
          {filtering && (
            <Button variant="ghost" size="sm" onClick={() => (setShift(''), setPatientId(''), setState(''))}>
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {doses.length === 0 ? (
        <EmptyState icon={<Syringe />} title="Nenhuma dose prevista para hoje" description="Não há prescrições ativas com horários para hoje." />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<Syringe />} title="Nenhuma dose com estes filtros" description="Ajuste ou limpe os filtros para ver as demais doses." action={<Button variant="secondary" onClick={() => (setShift(''), setPatientId(''), setState(''))}>Limpar filtros</Button>} />
      ) : (
        <div className="space-y-6">
          {groups.map(([key, list]) => (
            <section key={key} aria-label={group === 'horario' ? `Horário ${key}` : patientName(key)}>
              <h2 className="mb-2 font-display text-lg font-bold text-ink">
                {group === 'horario' ? <span className="tabular-nums">{key}</span> : patientName(key)} <span className="text-sm font-semibold text-ink-3">· {plural(list.length, 'dose', 'doses')}</span>
              </h2>
              <ul className="space-y-2">
                {list.map((d) => {
                  const item = itemOf(d.prescription.itemId)
                  const closed = !!d.administration
                  return (
                    <li key={d.key} data-surface className="min-w-0 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
                      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-ink">
                            {group === 'horario' ? patientName(d.prescription.patientId) : <span className="tabular-nums">{formatTime(d.scheduledAt)}</span>}
                          </p>
                          <p className="text-ink-2">
                            {item ? medLabel(item) : 'Medicamento'} · {d.prescription.dose} · {d.prescription.route}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {item?.controlled && <ControlledBadge />}
                          <DoseBadge state={d.state} />
                        </div>
                      </div>
                      {closed ? (
                        <div className="mt-3 flex min-w-0 items-start gap-2 rounded-[var(--r-md)] bg-surface-2 p-3 text-sm text-ink-2">
                          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
                          <p className="min-w-0">
                            Registro fechado por {staffName(d.administration!.byId)} às {formatTime(d.administration!.at)}
                            {d.administration!.checkerId ? `, conferido por ${staffName(d.administration!.checkerId)}` : ''}.
                            {d.administration!.reason ? <> Motivo: {d.administration!.reason}</> : null}
                          </p>
                        </div>
                      ) : (
                        <div className="mt-3">
                          <Button size="sm" leftIcon={<Syringe className="size-5" />} onClick={() => open(d)} lockedReason={canAdmin ? undefined : DENIED_REASON}>
                            Registrar administração
                          </Button>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Sheet
        open={!!target}
        onClose={close}
        title="Registrar administração"
        description={target ? `${patientName(target.prescription.patientId)} · ${formatTime(target.scheduledAt)}` : undefined}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={close} disabled={saving}>Cancelar</Button>
            <Button onClick={submit} loading={saving} leftIcon={<CheckCircle2 className="size-5" />}>Salvar registro</Button>
          </div>
        }
      >
        {target && (
          <div className="space-y-4">
            <div className="rounded-[var(--r-md)] bg-surface-2 p-3">
              <p className="font-semibold text-ink">{targetItem ? medLabel(targetItem) : 'Medicamento'}</p>
              <p className="text-sm text-ink-2">{target.prescription.dose} · via {target.prescription.route}</p>
              {targetItem?.controlled && (
                <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-orange-ink">
                  <ControlledBadge /> Exige conferência de outro profissional.
                </p>
              )}
            </div>
            <ChoiceGroup label="O que aconteceu?" required columns={2} options={STATUS_OPTIONS} value={adminStatus} onChange={(v) => setAdminStatus(v as AdminStatus)} />
            {adminStatus !== 'administrada' && (
              <Textarea label="Motivo" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} error={error.reason} hint="Descreva o que ocorreu. Fica no histórico." counter={{ value: reason.length, max: 300 }} maxLength={300} />
            )}
            {needsChecker && (
              <SelectInput label="Profissional conferente" required placeholder="Selecione quem conferiu" value={checkerId} onChange={(e) => setCheckerId(e.target.value)} options={checkerOptions(user!.id)} error={error.checker} hint="Deve ser diferente de você." />
            )}
            <Alert tone="info" title="Registro imutável">
              Depois de salvo, o registro não pode ser editado. Este é um registro informativo: confira sempre a prescrição original.
            </Alert>
          </div>
        )}
      </Sheet>
    </div>
  )
}
