import { useMemo, useState } from 'react'
import { Ban, ClipboardList, Pencil, PauseCircle, Play, Plus, Search, Trash2 } from 'lucide-react'
import { Alert, Button, DataTable, EmptyState, ErrorState, SectionTitle, Pagination, ReadOnlyNotice, SearchSelect, SelectInput, Sheet, SkeletonList, Textarea, TextInput, ConfirmDialog, useToast, type Column } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useSupplyLoad } from '@/state/store'
import { staffName } from '@/data/staff'
import { DENIED_REASON } from '@/lib/permissions'
import type { Prescription } from '@/lib/supply-types'
import { formatDate, plural, todayInput } from '@/lib/format'
import { ControlledBadge, PATIENT_FILTER_OPTIONS, PATIENT_OPTIONS, ROUTES, RxStatusBadge, medLabel, norm, patientName, staffOptions } from './shared'

const PAGE = 10
interface Form {
  id?: string
  patientId: string
  itemId: string
  dose: string
  unitsPerDose: string
  route: string
  times: string[]
  startDate: string
  endDate: string
  prescriberId: string
  notes: string
}
type Errors = Partial<Record<'patientId' | 'itemId' | 'dose' | 'unitsPerDose' | 'times' | 'endDate' | 'prescriberId', string>>
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

export default function Prescricoes() {
  const { status, retry } = useSupplyLoad('farmacia')
  const [prescriptions, setPrescriptions] = useCollection('prescriptions')
  const [items] = useCollection('stockItems')
  const can = useCan()
  const { user } = useSession()
  const supply = useSupply()
  const toast = useToast()
  const canWrite = can('farmacia.prescrever')

  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [patientId, setPatientId] = useState('')
  const [page, setPage] = useState(1)
  const [form, setForm] = useState<Form | null>(null)
  const [errors, setErrors] = useState<Errors>({})
  const [saving, setSaving] = useState(false)
  const [change, setChange] = useState<{ rx: Prescription; to: 'suspensa' | 'encerrada' } | null>(null)
  const [why, setWhy] = useState('')
  const [whyError, setWhyError] = useState('')

  const itemOf = (id: string) => items.find((i) => i.id === id)
  const meds = useMemo(() => items.filter((i) => i.kind === 'medicamento' && i.active), [items])
  const medOptions = useMemo(() => meds.map((i) => ({ value: i.id, label: medLabel(i), description: [i.form, i.controlled ? 'Controlado' : ''].filter(Boolean).join(' · ') })), [meds])

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    return prescriptions
      .filter((p) => {
        const it = items.find((i) => i.id === p.itemId)
        if (st && p.status !== st) return false
        if (patientId && p.patientId !== patientId) return false
        if (nq && !norm(`${patientName(p.patientId)} ${it ? medLabel(it) : ''}`).includes(nq)) return false
        return true
      })
      .sort((a, b) => patientName(a.patientId).localeCompare(patientName(b.patientId), 'pt-BR'))
  }, [prescriptions, items, q, st, patientId])
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE))
  const cur = Math.min(page, pageCount)
  const visible = rows.slice((cur - 1) * PAGE, cur * PAGE)
  const filtering = !!(q || st || patientId)
  const clear = () => (setQ(''), setSt(''), setPatientId(''), setPage(1))

  const openNew = () => {
    setErrors({})
    setForm({ patientId: '', itemId: '', dose: '', unitsPerDose: '1', route: 'Oral', times: ['08:00'], startDate: todayInput(), endDate: '', prescriberId: staffOptions.some((s) => s.value === user?.id) ? user!.id : '', notes: '' })
  }
  const openEdit = (p: Prescription) => {
    setErrors({})
    setForm({ id: p.id, patientId: p.patientId, itemId: p.itemId, dose: p.dose, unitsPerDose: String(p.unitsPerDose), route: p.route, times: [...p.times], startDate: p.startDate, endDate: p.endDate ?? '', prescriberId: p.prescriberId, notes: p.notes ?? '' })
  }
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const save = async () => {
    if (!form) return
    const e: Errors = {}
    const units = Number(form.unitsPerDose)
    if (!form.patientId) e.patientId = 'Selecione o morador.'
    if (!form.itemId) e.itemId = 'Selecione o medicamento.'
    if (!form.dose.trim()) e.dose = 'Informe a dose conforme a prescrição.'
    if (!(units > 0)) e.unitsPerDose = 'Informe um número maior que zero.'
    if (!form.prescriberId) e.prescriberId = 'Selecione o prescritor.'
    const times = form.times.filter(Boolean)
    if (times.length === 0 || times.some((t) => !HHMM.test(t))) e.times = 'Informe ao menos um horário válido (HH:mm).'
    else if (new Set(times).size !== times.length) e.times = 'Há horários repetidos.'
    if (form.endDate && form.endDate < form.startDate) e.endDate = 'O término não pode ser anterior ao início.'
    setErrors(e)
    if (Object.keys(e).length) return
    const sorted = [...times].sort()
    setSaving(true)
    if (form.id) {
      setPrescriptions((list) => list.map((p) => (p.id === form.id ? { ...p, dose: form.dose.trim(), unitsPerDose: units, route: form.route, times: sorted, startDate: form.startDate, endDate: form.endDate || undefined, prescriberId: form.prescriberId, notes: form.notes.trim() || undefined } : p)))
      setSaving(false)
      toast.success('Prescrição atualizada', 'As alterações valem para as próximas doses.')
      return setForm(null)
    }
    const r = await supply.savePrescription({ patientId: form.patientId, itemId: form.itemId, dose: form.dose, unitsPerDose: units, route: form.route, times: sorted, startDate: form.startDate, endDate: form.endDate || undefined, prescriberId: form.prescriberId, notes: form.notes.trim() || undefined })
    setSaving(false)
    if (!r.ok) return toast.error('Não foi possível salvar', r.error)
    toast.success('Prescrição cadastrada', `${patientName(form.patientId)} · ${plural(sorted.length, 'horário', 'horários')}.`)
    setForm(null)
  }

  const applyChange = async () => {
    if (!change) return
    if (why.trim().length < 5) return setWhyError('Informe o motivo (mínimo de 5 caracteres).')
    const r = await supply.setPrescriptionStatus(change.rx.id, change.to, why)
    if (!r.ok) return toast.error('Não foi possível alterar', r.error)
    toast.success(change.to === 'suspensa' ? 'Prescrição suspensa' : 'Prescrição encerrada', 'As próximas doses deixam de aparecer na administração do dia.')
    setChange(null)
  }
  const reactivate = async (p: Prescription) => {
    const r = await supply.setPrescriptionStatus(p.id, 'ativa', '')
    if (!r.ok) return toast.error('Não foi possível reativar', r.error)
    toast.success('Prescrição reativada')
  }

  const actions = (p: Prescription) => (
    <div className="grid w-full max-w-48 gap-2 [&>*]:w-full">
      {p.status === 'ativa' && (
        <>
          <Button size="sm" variant="secondary" leftIcon={<Pencil className="size-4" />} onClick={() => openEdit(p)} lockedReason={canWrite ? undefined : DENIED_REASON}>Editar</Button>
          <Button size="sm" variant="secondary" leftIcon={<PauseCircle className="size-4" />} onClick={() => (setChange({ rx: p, to: 'suspensa' }), setWhy(''), setWhyError(''))} lockedReason={canWrite ? undefined : DENIED_REASON}>Suspender</Button>
          <Button size="sm" variant="secondary" leftIcon={<Ban className="size-4" />} onClick={() => (setChange({ rx: p, to: 'encerrada' }), setWhy(''), setWhyError(''))} lockedReason={canWrite ? undefined : DENIED_REASON}>Encerrar</Button>
        </>
      )}
      {p.status === 'suspensa' && (
        <>
          <Button size="sm" variant="secondary" leftIcon={<Play className="size-4" />} onClick={() => reactivate(p)} lockedReason={canWrite ? undefined : DENIED_REASON}>Reativar</Button>
          <Button size="sm" variant="secondary" leftIcon={<Ban className="size-4" />} onClick={() => (setChange({ rx: p, to: 'encerrada' }), setWhy(''), setWhyError(''))} lockedReason={canWrite ? undefined : DENIED_REASON}>Encerrar</Button>
        </>
      )}
    </div>
  )

  const med = (p: Prescription) => {
    const it = itemOf(p.itemId)
    return it ? medLabel(it) : 'Medicamento'
  }
  const period = (p: Prescription) => `${formatDate(p.startDate + 'T12:00:00')}${p.endDate ? ` a ${formatDate(p.endDate + 'T12:00:00')}` : ' · sem término'}`

  const columns: Column<Prescription>[] = [
    { key: 'pt', header: 'Morador', cell: (p) => <span className="font-semibold text-ink">{patientName(p.patientId)}</span> },
    { key: 'med', header: 'Medicamento', cell: (p) => <span className="flex flex-wrap items-center gap-1.5 text-ink">{med(p)}{itemOf(p.itemId)?.controlled && <ControlledBadge />}</span> },
    { key: 'dose', header: 'Dose e via', cell: (p) => <span className="text-ink-2">{p.dose} · {p.route}</span> },
    { key: 'times', header: 'Horários', cell: (p) => <span className="tabular-nums text-ink-2">{p.times.join(', ')}</span> },
    { key: 'per', header: 'Período', cell: (p) => <span className="text-ink-2">{period(p)}</span> },
    { key: 'st', header: 'Situação', cell: (p) => <RxStatusBadge status={p.status} /> },
    { key: 'act', header: 'Ações', cell: actions },
  ]

  const renderCard = (p: Prescription) => (
    <div className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-ink">{patientName(p.patientId)}</p>
          <p className="text-ink">{med(p)}</p>
        </div>
        <RxStatusBadge status={p.status} />
      </div>
      <p className="text-sm text-ink-2">{p.dose} · {p.route} · <span className="tabular-nums">{p.times.join(', ')}</span></p>
      <p className="text-sm text-ink-3">{period(p)} · {staffName(p.prescriberId)}</p>
      {p.statusReason && <p className="text-sm text-ink-2">Motivo: {p.statusReason}</p>}
      {actions(p)}
    </div>
  )

  if (status === 'loading') return <SkeletonList count={5} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle title="Prescrições" description="Registro informativo das prescrições dos moradores." />
        <Button leftIcon={<Plus className="size-5" />} onClick={openNew} lockedReason={canWrite ? undefined : DENIED_REASON}>Nova prescrição</Button>
      </div>
      {!canWrite && <ReadOnlyNotice>Seu perfil pode consultar as prescrições, mas não cadastrá-las.</ReadOnlyNotice>}
      <Alert tone="info" title="Apenas registro informativo">
        O sistema não verifica interações, alergias nem doses. A conferência clínica é responsabilidade do profissional.
      </Alert>

      <div className="grid grid-cols-1 min-w-0 gap-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 md:grid-cols-3" data-surface>
        <TextInput label="Buscar" type="search" icon={<Search className="size-5" />} value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder="Morador ou medicamento" autoComplete="off" />
        <SelectInput label="Situação" value={st} onChange={(e) => (setSt(e.target.value), setPage(1))} options={[{ value: '', label: 'Todas' }, { value: 'ativa', label: 'Ativas' }, { value: 'suspensa', label: 'Suspensas' }, { value: 'encerrada', label: 'Encerradas' }]} />
        <SearchSelect label="Morador" options={PATIENT_FILTER_OPTIONS} value={patientId} onChange={(v) => (setPatientId(v), setPage(1))} placeholder="Todos os moradores" />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<ClipboardList />}
          title={filtering ? 'Nenhuma prescrição encontrada' : 'Nenhuma prescrição cadastrada'}
          description={filtering ? 'Tente outro termo ou limpe os filtros.' : 'Cadastre a primeira prescrição para gerar as doses do dia.'}
          action={filtering ? <Button variant="secondary" onClick={clear}>Limpar filtros</Button> : undefined}
        />
      ) : (
        <>
          <p className="text-sm text-ink-2" aria-live="polite">{plural(rows.length, 'prescrição', 'prescrições')}</p>
          <DataTable caption="Prescrições" columns={columns} rows={visible} rowKey={(p) => p.id} renderCard={renderCard} />
          <Pagination page={cur} pageCount={pageCount} onChange={setPage} total={rows.length} pageSize={PAGE} />
        </>
      )}

      <Sheet
        open={!!form}
        onClose={() => !saving && setForm(null)}
        title={form?.id ? 'Editar prescrição' : 'Nova prescrição'}
        description="Preencha conforme a prescrição original."
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setForm(null)} disabled={saving}>Cancelar</Button>
            <Button onClick={save} loading={saving}>{form?.id ? 'Salvar alterações' : 'Cadastrar prescrição'}</Button>
          </div>
        }
      >
        {form && (
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              {form.id ? (
                <div className="rounded-[var(--r-md)] bg-surface-2 p-3">
                  <p className="font-semibold text-ink">{patientName(form.patientId)}</p>
                  <p className="text-sm text-ink-2">{med({ itemId: form.itemId } as Prescription)}. Para trocar morador ou medicamento, encerre esta prescrição e cadastre outra.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <SearchSelect label="Morador" required options={PATIENT_OPTIONS} value={form.patientId} onChange={(v) => set('patientId', v)} error={errors.patientId} placeholder="Buscar morador" />
                  <SearchSelect label="Medicamento" required options={medOptions} value={form.itemId} onChange={(v) => set('itemId', v)} error={errors.itemId} placeholder="Buscar medicamento" />
                </div>
              )}
            </div>
            <TextInput label="Dose" required value={form.dose} onChange={(e) => set('dose', e.target.value)} error={errors.dose} placeholder="Ex.: 1 comprimido" />
            <TextInput label="Unidades de estoque por dose" required type="number" inputMode="decimal" min={0} step="any" value={form.unitsPerDose} onChange={(e) => set('unitsPerDose', e.target.value)} error={errors.unitsPerDose} hint="Quanto sai do estoque a cada administração." />
            <SelectInput label="Via de administração" required value={form.route} onChange={(e) => set('route', e.target.value)} options={ROUTES} />
            <SelectInput label="Prescritor" required placeholder="Selecione" value={form.prescriberId} onChange={(e) => set('prescriberId', e.target.value)} options={staffOptions} error={errors.prescriberId} />
            <fieldset className="min-w-0 sm:col-span-2">
              <legend className="mb-1.5 flex w-full items-baseline justify-between text-base font-semibold text-ink">
                Horários <span className="text-xs font-semibold text-danger-ink">Obrigatório</span>
              </legend>
              <ul className="space-y-2">
                {form.times.map((t, i) => (
                  <li key={i} className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <TextInput label={`Horário ${i + 1}`} type="time" value={t} onChange={(e) => set('times', form.times.map((x, j) => (j === i ? e.target.value : x)))} />
                    </div>
                    <Button variant="secondary" aria-label={`Remover horário ${i + 1}`} disabled={form.times.length === 1} onClick={() => set('times', form.times.filter((_, j) => j !== i))}>
                      <Trash2 className="size-5" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
              {errors.times && <p className="mt-2 text-sm font-semibold text-danger-ink" role="alert">{errors.times}</p>}
              <Button variant="ghost" size="sm" className="mt-2" leftIcon={<Plus className="size-4" />} onClick={() => set('times', [...form.times, ''])}>Adicionar horário</Button>
            </fieldset>
            <TextInput label="Início" required type="date" value={form.startDate} onChange={(e) => set('startDate', e.target.value)} />
            <TextInput label="Término" type="date" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} error={errors.endDate} hint="Deixe em branco se for uso contínuo." />
            <div className="sm:col-span-2">
              <Textarea label="Observações" rows={3} value={form.notes} onChange={(e) => set('notes', e.target.value)} counter={{ value: form.notes.length, max: 300 }} maxLength={300} />
            </div>
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={!!change}
        tone={change?.to === 'encerrada' ? 'danger' : 'warn'}
        title={change?.to === 'suspensa' ? 'Suspender prescrição?' : 'Encerrar prescrição?'}
        description={change ? `${patientName(change.rx.patientId)} · ${med(change.rx)}. Novas doses deixam de ser geradas.` : undefined}
        confirmLabel={change?.to === 'suspensa' ? 'Suspender' : 'Encerrar'}
        onCancel={() => setChange(null)}
        onConfirm={applyChange}
      >
        <Textarea label="Motivo" required rows={3} value={why} onChange={(e) => (setWhy(e.target.value), setWhyError(''))} error={whyError} />
      </ConfirmDialog>
    </div>
  )
}
