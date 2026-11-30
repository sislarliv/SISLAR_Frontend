import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Activity, CheckCircle2, Droplet, Info, Plus, TriangleAlert } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { Alert, BigNumberInput, Badge, Button, Card, DataTable, EmptyState, ErrorState, NoPermission, ReadOnlyNotice, SectionTitle, SegmentedControl, SelectInput, Sheet, SkeletonList, Stat, Textarea, TextInput, useToast } from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'
import { useCollection, usePatientRecords } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { DENIED_REASON } from '@/lib/permissions'
import { VITAL_REFERENCE, type VitalKind, type VitalRecord } from '@/lib/types'
import { formatDate, formatDateTime, formatTime, nowTimeInput, todayInput, toISO, uid } from '@/lib/format'
import { staffName } from '@/data/staff'
import { useFlagParam, useSaveFlow } from './_shared/recordsCommon'

type Period = '7' | '30' | '90' | 'all' | 'custom'
const PERIODS: { value: Period; label: string }[] = [
  { value: '7', label: '7 dias' },
  { value: '30', label: '30 dias' },
  { value: '90', label: '90 dias' },
  { value: 'all', label: 'Tudo' },
  { value: 'custom', label: 'Datas' },
]
const CONTEXTS = ['Em repouso', 'Antes da refeição', 'Após a refeição', 'Em jejum', 'Após atividade', 'Outro']
const R = VITAL_REFERENCE

const outOfRange = (v: VitalRecord) =>
  v.kind === 'pa'
    ? (v.systolic !== undefined && (v.systolic < R.systolic.min || v.systolic > R.systolic.max)) || (v.diastolic !== undefined && (v.diastolic < R.diastolic.min || v.diastolic > R.diastolic.max))
    : v.glucose !== undefined && (v.glucose < R.glucose.min || v.glucose > R.glucose.max)

function StatusBadge({ v }: { v: VitalRecord }) {
  return outOfRange(v) ? (
    <Badge tone="warn" icon={<TriangleAlert />}>
      Fora da faixa configurada
    </Badge>
  ) : (
    <Badge tone="ok" icon={<CheckCircle2 />}>
      Dentro da faixa configurada
    </Badge>
  )
}
const valueText = (v: VitalRecord) => (v.kind === 'pa' ? `${v.systolic}/${v.diastolic} mmHg${v.pulse ? ` · pulso ${v.pulse} bpm` : ''}` : `${v.glucose} mg/dL`)

interface FormState {
  kind: VitalKind
  sys: string
  dia: string
  pulse: string
  glucose: string
  date: string
  time: string
  context: string
  notes: string
}
const blank = (kind: VitalKind): FormState => ({ kind, sys: '', dia: '', pulse: '', glucose: '', date: todayInput(), time: nowTimeInput(), context: 'Em repouso', notes: '' })

function VitalForm({ open, onClose, patientId, defaultKind }: { open: boolean; onClose: () => void; patientId: string; defaultKind: VitalKind }) {
  const { user } = useSession()
  const toast = useToast()
  const [, setVitals] = useCollection('vitals')
  const [f, setF] = useState<FormState>(() => blank(defaultKind))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const { saving, failed, run, reset } = useSaveFlow()
  const [initial, setInitial] = useState(() => blank(defaultKind))

  useEffect(() => {
    if (open) {
      const b = blank(defaultKind)
      setF(b)
      setInitial(b)
      setErrors({})
      setSaved(false)
      reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const dirty = open && !saved && (f.sys !== '' || f.dia !== '' || f.pulse !== '' || f.glucose !== '' || f.notes !== '' || f.context !== initial.context)
  const guard = useUnsavedGuard(dirty)
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((p) => ({ ...p, [k]: v }))

  const validate = () => {
    const e: Record<string, string> = {}
    if (f.kind === 'pa') {
      const s = Number(f.sys)
      const d = Number(f.dia)
      if (!f.sys) e.sys = 'Informe a pressão sistólica (o número maior).'
      else if (s < 50 || s > 260) e.sys = 'Valor fora do esperado para digitação: use um número entre 50 e 260 mmHg. Confira a medição.'
      if (!f.dia) e.dia = 'Informe a pressão diastólica (o número menor).'
      else if (d < 30 || d > 160) e.dia = 'Valor fora do esperado para digitação: use um número entre 30 e 160 mmHg. Confira a medição.'
      if (!e.sys && !e.dia && s <= d) e.sys = 'A sistólica precisa ser maior que a diastólica. Confira se os valores não foram invertidos.'
      if (f.pulse && (Number(f.pulse) < 30 || Number(f.pulse) > 220)) e.pulse = 'Use um pulso entre 30 e 220 bpm ou deixe em branco.'
    } else {
      const g = Number(f.glucose)
      if (!f.glucose) e.glucose = 'Informe o valor da glicemia.'
      else if (g < 20 || g > 600) e.glucose = 'Valor fora do esperado para digitação: use um número entre 20 e 600 mg/dL. Confira a medição.'
    }
    if (!f.date) e.date = 'Informe a data da medição.'
    else if (f.date > todayInput()) e.date = 'A data não pode estar no futuro.'
    if (!f.time) e.time = 'Informe a hora da medição.'
    else if (f.date === todayInput() && f.time > nowTimeInput()) e.time = 'A hora não pode estar no futuro.'
    if (f.notes.length > 300) e.notes = 'A observação pode ter até 300 caracteres.'
    return e
  }

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length || !user) return
    const rec: VitalRecord = {
      id: uid('vt'),
      patientId,
      kind: f.kind,
      at: toISO(f.date, f.time),
      ...(f.kind === 'pa' ? { systolic: Number(f.sys), diastolic: Number(f.dia), ...(f.pulse ? { pulse: Number(f.pulse) } : {}) } : { glucose: Number(f.glucose) }),
      context: f.context,
      notes: f.notes.trim() || undefined,
      authorId: user.id,
    }
    run(
      () => setVitals((l) => [rec, ...l]),
      () => {
        setSaved(true)
        toast.success('Registro salvo', f.kind === 'pa' ? 'A medição de pressão já aparece no gráfico e na tabela.' : 'A medição de glicemia já aparece no gráfico e na tabela.')
        // aguarda o guard ver "saved" antes de fechar
        setTimeout(onClose, 0)
      },
    )
  }

  return (
    <>
      {guard}
      <Sheet
        open={open}
        onClose={() => !saving && onClose()}
        title="Registrar sinal"
        description="Pressão arterial ou glicemia do morador."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" form="vital-form" loading={saving}>
              {saving ? 'Salvando…' : failed ? 'Tentar salvar novamente' : 'Salvar registro'}
            </Button>
          </div>
        }
      >
        <form id="vital-form" onSubmit={submit} noValidate className="space-y-5">
          {failed && (
            <Alert tone="danger" title="Não foi possível salvar o registro">
              Houve um problema de comunicação e nada foi alterado. Confira os dados e tente novamente.
            </Alert>
          )}
          <div>
            <p className="mb-1.5 text-base font-semibold text-ink">Tipo de registro</p>
            <SegmentedControl<VitalKind>
              label="Tipo de registro"
              value={f.kind}
              onChange={(k) => {
                set('kind', k)
                setErrors({})
              }}
              options={[
                { value: 'pa', label: 'Pressão arterial' },
                { value: 'glicemia', label: 'Glicemia' },
              ]}
              className="w-full"
            />
          </div>
          {f.kind === 'pa' ? (
            <>
              <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
                <BigNumberInput label="Sistólica" unit="mmHg" value={f.sys} onChange={(v) => set('sys', v)} min={50} max={260} required error={errors.sys} placeholder="120" />
                <BigNumberInput label="Diastólica" unit="mmHg" value={f.dia} onChange={(v) => set('dia', v)} min={30} max={160} required error={errors.dia} placeholder="80" />
              </div>
              <TextInput label="Pulso" suffix="bpm" inputMode="numeric" value={f.pulse} onChange={(e) => set('pulse', e.target.value.replace(/\D/g, '').slice(0, 3))} error={errors.pulse} placeholder="Ex.: 72" />
            </>
          ) : (
            <BigNumberInput label="Glicemia" unit="mg/dL" value={f.glucose} onChange={(v) => set('glucose', v)} min={20} max={600} required error={errors.glucose} placeholder="100" />
          )}
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
            <TextInput label="Data" type="date" required value={f.date} max={todayInput()} onChange={(e) => set('date', e.target.value)} error={errors.date} />
            <TextInput label="Hora" type="time" required value={f.time} onChange={(e) => set('time', e.target.value)} error={errors.time} />
          </div>
          <SelectInput label="Contexto da medição" required value={f.context} onChange={(e) => set('context', e.target.value)} options={CONTEXTS.map((c) => ({ value: c, label: c }))} />
          <Textarea label="Observação" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} counter={{ value: f.notes.length, max: 300 }} error={errors.notes} placeholder="Algo que ajude a entender a medição, se necessário" />
          <TextInput label="Profissional" value={user?.name ?? ''} readOnly hint="Registro feito com o seu usuário." />
        </form>
      </Sheet>
    </>
  )
}

const fmtDay = (t: number) => {
  const d = new Date(t)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}
const avg = (a: number[]) => Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10

function Chart({ kind, rows }: { kind: VitalKind; rows: VitalRecord[] }) {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const h = () => setWide(mq.matches)
    mq.addEventListener('change', h)
    return () => mq.removeEventListener('change', h)
  }, [])
  const data = useMemo(
    () => [...rows].reverse().map((r) => ({ t: new Date(r.at).getTime(), sys: r.systolic, dia: r.diastolic, glu: r.glucose })),
    [rows],
  )
  const yDomain: [number, number] = kind === 'pa' ? [30, 200] : [40, 260]
  const axis = { fontSize: 12, fill: 'var(--ink-2)' }
  return (
    <div style={{ height: wide ? 320 : 240 }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -12 }}>
          <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" />
          {kind === 'pa' ? (
            <>
              <ReferenceArea y1={R.systolic.min} y2={R.systolic.max} fill="var(--primary)" fillOpacity={0.1} stroke="var(--primary)" strokeOpacity={0.35} strokeDasharray="4 3" ifOverflow="hidden" />
              <ReferenceArea y1={R.diastolic.min} y2={R.diastolic.max} fill="var(--teal)" fillOpacity={0.14} stroke="var(--teal)" strokeOpacity={0.5} strokeDasharray="4 3" ifOverflow="hidden" />
            </>
          ) : (
            <ReferenceArea y1={R.glucose.min} y2={R.glucose.max} fill="var(--teal)" fillOpacity={0.14} stroke="var(--teal)" strokeOpacity={0.5} strokeDasharray="4 3" ifOverflow="hidden" />
          )}
          <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={fmtDay} tick={axis} stroke="var(--line-strong)" padding={{ left: 8, right: 8 }} />
          <YAxis domain={yDomain} tick={axis} stroke="var(--line-strong)" width={48} allowDataOverflow />
          <RTooltip
            labelFormatter={(t) => formatDateTime(new Date(Number(t)))}
            formatter={(v, n) => [`${v} ${kind === 'pa' ? 'mmHg' : 'mg/dL'}`, n]}
            contentStyle={{ borderRadius: 12, border: '1px solid var(--line-strong)', background: 'var(--surface)', color: 'var(--ink)' }}
          />
          {kind === 'pa' ? (
            <>
              <Line type="monotone" dataKey="sys" name="Sistólica" stroke="var(--primary)" strokeWidth={3} dot={{ r: 4, fill: 'var(--primary)' }} activeDot={{ r: 6 }} isAnimationActive={false} />
              <Line type="monotone" dataKey="dia" name="Diastólica" stroke="var(--teal)" strokeWidth={3} strokeDasharray="6 3" dot={{ r: 4, fill: 'var(--teal)', strokeWidth: 0 }} activeDot={{ r: 6 }} isAnimationActive={false} />
            </>
          ) : (
            <Line type="monotone" dataKey="glu" name="Glicemia" stroke="var(--primary)" strokeWidth={3} dot={{ r: 4, fill: 'var(--primary)' }} activeDot={{ r: 6 }} isAnimationActive={false} />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export default function Vitais() {
  const patient = useParamPatient()
  const can = useCan()
  const { vitals } = usePatientRecords(patient?.id)
  const { status, retry } = useLoadState(`vitals:${patient?.id}`)
  const [kind, setKind] = useState<VitalKind>('pa')
  const [period, setPeriod] = useState<Period>('30')
  const [open, close, show] = useFlagParam('novo')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [ctx, setCtx] = useState('')
  const [situ, setSitu] = useState('')

  const ofKind = useMemo(() => vitals.filter((v) => v.kind === kind), [vitals, kind])
  const rows = useMemo(() => {
    const limit = period === '7' || period === '30' || period === '90' ? Date.now() - Number(period) * 86400000 : 0
    return ofKind.filter((v) => {
      const t = new Date(v.at).getTime()
      if (t < limit) return false
      if (period === 'custom') {
        if (from && t < new Date(`${from}T00:00:00`).getTime()) return false
        if (to && t > new Date(`${to}T23:59:59`).getTime()) return false
      }
      if (ctx && v.context !== ctx) return false
      if (situ && (situ === 'fora') !== outOfRange(v)) return false
      return true
    })
  }, [ofKind, period, from, to, ctx, situ])
  const filtered = period !== 'all' && period !== '30' ? true : !!ctx || !!situ
  const clearFilters = () => { setPeriod('all'); setFrom(''); setTo(''); setCtx(''); setSitu('') }

  if (!patient) return null
  if (!can('vitais.view')) return <NoPermission what="os sinais vitais deste prontuário" compact />

  const canCreate = can('vitais.create')
  const kindLabel = kind === 'pa' ? 'pressão' : 'glicemia'
  const newBtn = (
    <Button leftIcon={<Plus className="size-5" />} onClick={show} lockedReason={canCreate ? undefined : DENIED_REASON}>
      Registrar sinal
    </Button>
  )

  const summary = (() => {
    if (!rows.length) return null
    const sys = rows.map((r) => r.systolic!).filter((n) => n !== undefined)
    const dia = rows.map((r) => r.diastolic!).filter((n) => n !== undefined)
    const glu = rows.map((r) => r.glucose!).filter((n) => n !== undefined)
    const last = rows[0]
    return kind === 'pa'
      ? {
          last: `${last.systolic}/${last.diastolic}`,
          avg: `${avg(sys)}/${avg(dia)}`,
          min: `${Math.min(...sys)}/${Math.min(...dia)}`,
          max: `${Math.max(...sys)}/${Math.max(...dia)}`,
          unit: 'mmHg',
        }
      : { last: String(last.glucose), avg: String(avg(glu)), min: String(Math.min(...glu)), max: String(Math.max(...glu)), unit: 'mg/dL' }
  })()

  const periodLabel = period === 'custom' ? 'período escolhido' : PERIODS.find((p) => p.value === period)!.label.toLowerCase()
  const chartLabel = `Gráfico de evolução de ${kindLabel} de ${patient.treatment}, ${period === 'all' ? 'todo o período' : `últimos ${periodLabel}`}`
  const sr = summary
    ? `${rows.length} registros de ${kindLabel}. Último valor ${summary.last} ${summary.unit} em ${formatDateTime(rows[0].at)}. Média ${summary.avg}, mínimo ${summary.min}, máximo ${summary.max} ${summary.unit}.`
    : ''

  return (
    <div className="space-y-5">
      <SectionTitle level={2} title="Sinais vitais" description="Pressão arterial e glicemia" action={newBtn} />
      {!canCreate && <ReadOnlyNotice />}
      <p className="flex items-start gap-2 rounded-[var(--r-md)] bg-primary-soft px-3.5 py-2.5 text-sm text-ink">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>
          Faixas de referência configuradas pela instituição (dados demonstrativos): sistólica {R.systolic.min}–{R.systolic.max}, diastólica {R.diastolic.min}–{R.diastolic.max}, glicemia {R.glucose.min}–{R.glucose.max} mg/dL. O sistema apenas sinaliza registros fora da
          faixa configurada; não oferece interpretação clínica.
        </span>
      </p>

      {status === 'loading' && <SkeletonList count={3} />}
      {status === 'error' && <ErrorState title="Não foi possível carregar os sinais vitais" onRetry={retry} />}
      {status === 'ready' && (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedControl<VitalKind>
              label="Tipo de sinal"
              value={kind}
              onChange={setKind}
              options={[
                { value: 'pa', label: 'Pressão' },
                { value: 'glicemia', label: 'Glicemia' },
              ]}
            />
            <SegmentedControl<Period> label="Período" value={period} onChange={setPeriod} options={PERIODS} />
          </div>

          <section data-surface aria-label="Filtros dos registros" className="rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TextInput label="De" type="date" value={from} max={to || todayInput()} disabled={period !== 'custom'} onChange={(e) => setFrom(e.target.value)} hint={period !== 'custom' ? 'Escolha “Datas” no período.' : undefined} />
              <TextInput label="Até" type="date" value={to} min={from || undefined} max={todayInput()} disabled={period !== 'custom'} onChange={(e) => setTo(e.target.value)} />
              <SelectInput label="Contexto da medição" value={ctx} onChange={(e) => setCtx(e.target.value)} placeholder="Todos" options={CONTEXTS.map((c) => ({ value: c, label: c }))} />
              <SelectInput label="Situação" value={situ} onChange={(e) => setSitu(e.target.value)} placeholder="Todas" options={[{ value: 'dentro', label: 'Dentro da faixa configurada' }, { value: 'fora', label: 'Fora da faixa configurada' }]} />
            </div>
            {(filtered || period === 'custom') && (
              <div className="mt-3">
                <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar filtros</Button>
              </div>
            )}
          </section>

          {ofKind.length === 0 ? (
            <EmptyState
              icon={kind === 'pa' ? <Activity /> : <Droplet />}
              title={`Nenhum registro de ${kindLabel} para ${patient.treatment}`}
              description="Quando houver uma medição, ela aparecerá aqui no gráfico e na tabela."
              action={canCreate ? newBtn : undefined}
            />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={kind === 'pa' ? <Activity /> : <Droplet />}
              title={`Nenhum registro de ${kindLabel} com estes filtros`}
              description={`Há ${ofKind.length} registro(s) de ${kindLabel} fora dos filtros atuais. Ajuste ou limpe os filtros para vê-los.`}
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button variant="secondary" onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                  {canCreate && newBtn}
                </div>
              }
            />
          ) : (
            <>
              <Card>
                <SectionTitle level={3} title={kind === 'pa' ? 'Evolução da pressão arterial' : 'Evolução da glicemia'} description={period === 'all' ? 'Todo o período' : `Últimos ${periodLabel}`} />
                <figure aria-label={chartLabel} className="m-0">
                  <Chart kind={kind} rows={rows} />
                  <figcaption className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-ink-2">
                    {kind === 'pa' ? (
                      <>
                        <span className="inline-flex items-center gap-2">
                          <span aria-hidden className="h-1 w-6 rounded bg-primary" /> Linha contínua: sistólica (faixa {R.systolic.min}–{R.systolic.max})
                        </span>
                        <span className="inline-flex items-center gap-2">
                          <span aria-hidden className="h-1 w-6 rounded border-t-[3px] border-dashed border-teal" /> Linha tracejada: diastólica (faixa {R.diastolic.min}–{R.diastolic.max})
                        </span>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-2">
                        <span aria-hidden className="h-1 w-6 rounded bg-primary" /> Glicemia (faixa {R.glucose.min}–{R.glucose.max} mg/dL)
                      </span>
                    )}
                    <span className="inline-flex items-center gap-2">
                      <span aria-hidden className="size-3.5 rounded-sm border border-dashed border-teal bg-teal-soft" /> Área sombreada: faixa configurada pela instituição
                    </span>
                  </figcaption>
                  <p className="sr-only">{sr}</p>
                </figure>
              </Card>

              {summary && (
                <Card>
                  <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    <Stat label="Último valor" value={summary.last} hint={`${summary.unit} · ${formatDate(rows[0].at)}`} />
                    <Stat label="Média no período" value={summary.avg} hint={summary.unit} />
                    <Stat label="Mínimo" value={summary.min} hint={summary.unit} />
                    <Stat label="Máximo" value={summary.max} hint={summary.unit} />
                  </div>
                  <p className="mt-3 text-xs text-ink-3">Cálculos apenas aritméticos sobre {rows.length} registro(s) do período.</p>
                </Card>
              )}

              <div>
                <SectionTitle level={3} title="Registros" description={`${rows.length} no período selecionado`} />
                <DataTable
                  caption={`Registros de ${kindLabel}`}
                  rows={rows}
                  rowKey={(r) => r.id}
                  columns={[
                    {
                      key: 'at',
                      header: 'Data e hora',
                      cell: (r) => (
                        <span className="whitespace-nowrap font-semibold text-ink">
                          {formatDate(r.at)} <span className="text-ink-2">{formatTime(r.at)}</span>
                        </span>
                      ),
                    },
                    { key: 'v', header: 'Valores', cell: (r) => <span className="font-display font-bold tabular-nums text-ink">{valueText(r)}</span> },
                    { key: 'c', header: 'Contexto', cell: (r) => r.context },
                    { key: 'p', header: 'Profissional', cell: (r) => staffName(r.authorId) },
                    { key: 's', header: 'Situação', cell: (r) => <StatusBadge v={r} /> },
                    { key: 'n', header: 'Observação', cell: (r) => <span className="text-ink-2">{r.notes ?? '—'}</span>, className: 'max-w-64' },
                  ]}
                  renderCard={(r) => (
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <p className="font-display text-xl font-bold tabular-nums text-ink">{valueText(r)}</p>
                        <p className="shrink-0 text-right text-sm font-semibold text-ink-2">
                          {formatDate(r.at)}
                          <br />
                          {formatTime(r.at)}
                        </p>
                      </div>
                      <StatusBadge v={r} />
                      <p className="text-sm text-ink-2">
                        {r.context} · {staffName(r.authorId)}
                      </p>
                      {r.notes && <p className="break-words text-sm text-ink">{r.notes}</p>}
                    </div>
                  )}
                />
              </div>
            </>
          )}
        </>
      )}

      {canCreate && <VitalForm open={open} onClose={close} patientId={patient.id} defaultKind={kind} />}
    </div>
  )
}
