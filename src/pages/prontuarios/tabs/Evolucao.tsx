import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, FileText, Filter, FilterX, History, HeartPulse, Lock, NotebookPen, PencilLine, ShieldCheck, Stethoscope, Wrench } from 'lucide-react'
import type { DocumentItem, Evolution, EvolutionType, Occurrence, VitalRecord } from '@/lib/types'
import { VITAL_REFERENCE } from '@/lib/types'
import { DENIED_REASON } from '@/lib/permissions'
import { dayLabel, formatBytes, formatDate, formatDateTime, formatTime, startOfDay, todayInput } from '@/lib/format'
import { staffName } from '@/data/staff'
import { useCan } from '@/state/session'
import { usePatientRecords } from '@/state/store'
import { useLoadState } from '@/hooks/useLoadState'
import {
  Alert, Badge, Button, EmptyState, ErrorState, KeyValue, NoPermission, SegmentedControl, SelectInput, Sheet, SkeletonList, Tabs, TextInput, Timeline, TimelineDay, TimelineItem, type Tone,
} from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'

export const EVOLUTION_TYPE_LABEL: Record<EvolutionType, string> = {
  rotina: 'Rotina',
  intercorrencia: 'Intercorrência',
  cuidado: 'Cuidado',
  reavaliacao: 'Reavaliação',
  retorno: 'Retorno',
}

/** Campos estruturados opcionais com opções neutras (descrevem o que foi observado, sem interpretação). */
export const STRUCTURED_FIELDS: { key: keyof Evolution['structured']; label: string; options: string[] }[] = [
  { key: 'alimentacao', label: 'Alimentação', options: ['Aceitou toda a refeição', 'Aceitou parcialmente', 'Recusou a refeição', 'Necessitou auxílio para se alimentar'] },
  { key: 'hidratacao', label: 'Hidratação', options: ['Ingeriu líquidos conforme a rotina', 'Ingeriu pouco líquido', 'Recusou líquidos', 'Necessitou estímulo'] },
  { key: 'sono', label: 'Sono', options: ['Dormiu a noite toda', 'Despertou algumas vezes', 'Teve dificuldade para dormir', 'Cochilou durante o dia'] },
  { key: 'humor', label: 'Humor', options: ['Tranquilo(a)', 'Sociável', 'Quieto(a)', 'Agitado(a)', 'Choroso(a)'] },
  { key: 'mobilidade', label: 'Mobilidade', options: ['Deambulou com supervisão', 'Deambulou com apoio', 'Permaneceu no leito', 'Locomoveu-se em cadeira de rodas'] },
  { key: 'pele', label: 'Pele', options: ['Sem alterações observadas', 'Hidratada', 'Alteração observada, descrita nas observações'] },
]

type Period = '7' | '30' | '90' | 'all' | 'custom'
type View = 'evo' | 'all'
const DAYS_STEP = 10

const dayKey = (iso: string) => formatDate(iso)

function groupByDay<T extends { at: string }>(list: T[]) {
  const m = new Map<string, T[]>()
  list.forEach((i) => {
    const k = dayKey(i.at)
    m.set(k, [...(m.get(k) ?? []), i])
  })
  return [...m.values()]
}

export default function Evolucao() {
  const patient = useParamPatient()
  const can = useCan()
  const [view, setView] = useState<View>('evo')
  const { status, retry } = useLoadState(`evolucao:${patient?.id}`)
  if (!patient) return null
  if (!can('evolucao.view')) return <NoPermission what="a linha evolutiva" compact />

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedControl<View>
          label="Tipo de visualização"
          value={view}
          onChange={setView}
          options={[
            { value: 'evo', label: 'Evoluções de enfermagem' },
            { value: 'all', label: 'Linha do tempo consolidada' },
          ]}
          className="max-w-full"
        />
        <Button to={`/prontuarios/${patient.id}/evolucao/nova`} leftIcon={<NotebookPen className="size-5" />} lockedReason={can('evolucao.create') ? undefined : DENIED_REASON}>
          Registrar evolução
        </Button>
      </div>

      {status === 'loading' && <SkeletonList count={4} lines={3} />}
      {status === 'error' && <ErrorState title="Não foi possível carregar a linha evolutiva" onRetry={retry} />}
      {status === 'ready' && (view === 'evo' ? <Evolutions patientId={patient.id} /> : <Consolidated patientId={patient.id} />)}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* (a) Evoluções                                                              */
/* -------------------------------------------------------------------------- */

function Evolutions({ patientId }: { patientId: string }) {
  const can = useCan()
  const rec = usePatientRecords(patientId)
  const [period, setPeriod] = useState<Period>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [author, setAuthor] = useState('')
  const [type, setType] = useState('')
  const [sheet, setSheet] = useState(false)
  const [days, setDays] = useState(DAYS_STEP)

  const activeCount = (period !== 'all' ? 1 : 0) + (author ? 1 : 0) + (type ? 1 : 0)
  const clear = () => {
    setPeriod('all')
    setFrom('')
    setTo('')
    setAuthor('')
    setType('')
    setDays(DAYS_STEP)
  }

  const list = useMemo(() => {
    const now = new Date()
    return rec.evolutions.filter((e) => {
      const t = new Date(e.at).getTime()
      if (period === '7' || period === '30' || period === '90') {
        const limit = startOfDay(now)
        limit.setDate(limit.getDate() - (Number(period) - 1))
        if (t < limit.getTime()) return false
      }
      if (period === 'custom') {
        if (from && t < startOfDay(from).getTime()) return false
        if (to && t >= startOfDay(to).getTime() + 86400000) return false
      }
      if (author && e.authorId !== author) return false
      if (type && e.type !== type) return false
      return true
    })
  }, [rec.evolutions, period, from, to, author, type])

  const authors = useMemo(() => [...new Set(rec.evolutions.map((e) => e.authorId))].map((id) => ({ value: id, label: staffName(id) })), [rec.evolutions])

  const fields = (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SelectInput
        label="Período"
        value={period}
        onChange={(e) => setPeriod(e.target.value as Period)}
        options={[
          { value: 'all', label: 'Todo o histórico' },
          { value: '7', label: 'Últimos 7 dias' },
          { value: '30', label: 'Últimos 30 dias' },
          { value: '90', label: 'Últimos 90 dias' },
          { value: 'custom', label: 'Período personalizado' },
        ]}
      />
      <SelectInput label="Profissional" value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Todos os profissionais" options={authors} />
      <SelectInput label="Tipo de evolução" value={type} onChange={(e) => setType(e.target.value)} placeholder="Todos os tipos" options={Object.entries(EVOLUTION_TYPE_LABEL).map(([value, label]) => ({ value, label }))} />
      {period === 'custom' && (
        <>
          <TextInput label="De" type="date" value={from} max={to || todayInput()} onChange={(e) => setFrom(e.target.value)} />
          <TextInput label="Até" type="date" value={to} min={from || undefined} max={todayInput()} onChange={(e) => setTo(e.target.value)} />
        </>
      )}
    </div>
  )

  const groups = groupByDay(list)
  const shown = groups.slice(0, days)

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="md:hidden">
        <Button variant="secondary" block leftIcon={<Filter className="size-5" />} onClick={() => setSheet(true)}>
          Filtros ({activeCount})
        </Button>
        <Sheet
          open={sheet}
          onClose={() => setSheet(false)}
          title="Filtrar evoluções"
          footer={
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" onClick={clear}>
                Limpar
              </Button>
              <Button className="flex-1" onClick={() => setSheet(false)}>
                Ver {list.length} {list.length === 1 ? 'resultado' : 'resultados'}
              </Button>
            </div>
          }
        >
          <div className="space-y-3 [&>div]:grid-cols-1">{fields}</div>
        </Sheet>
      </div>
      <div className="hidden rounded-[var(--r-lg)] border border-line bg-surface p-4 md:block" data-surface>
        {fields}
        {activeCount > 0 && (
          <div className="mt-3">
            <Button variant="ghost" size="sm" leftIcon={<FilterX className="size-4" />} onClick={clear}>
              Limpar filtros
            </Button>
          </div>
        )}
      </div>

      {rec.evolutions.length === 0 ? (
        <EmptyState
          icon={<NotebookPen />}
          title="Nenhuma evolução registrada"
          description="Assim que a primeira evolução for registrada, ela aparecerá aqui, em ordem cronológica."
          action={
            can('evolucao.create') ? (
              <Button to={`/prontuarios/${patientId}/evolucao/nova`} leftIcon={<NotebookPen className="size-5" />}>
                Registrar evolução
              </Button>
            ) : undefined
          }
        />
      ) : list.length === 0 ? (
        <EmptyState icon={<FilterX />} title="Nenhuma evolução com estes filtros" description="Tente ampliar o período ou remover algum filtro." action={<Button variant="secondary" onClick={clear}>Limpar filtros</Button>} />
      ) : (
        <>
          <p className="text-sm font-semibold text-ink-2" aria-live="polite">
            {list.length} {list.length === 1 ? 'evolução' : 'evoluções'} em {groups.length} {groups.length === 1 ? 'dia' : 'dias'}
          </p>
          <Timeline>
            {shown.map((g) => (
              <DayBlock key={dayKey(g[0].at)} at={g[0].at} count={g.length}>
                {g.map((e, i) => (
                  <EvolutionItem key={e.id} e={e} patientId={patientId} last={i === g.length - 1} />
                ))}
              </DayBlock>
            ))}
          </Timeline>
          {groups.length > shown.length && (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={() => setDays((d) => d + DAYS_STEP)}>
                Carregar mais ({groups.length - shown.length} {groups.length - shown.length === 1 ? 'dia restante' : 'dias restantes'})
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

function DayBlock({ at, count, children }: { at: string; count: number; children: ReactNode }) {
  return (
    <>
      <TimelineDay label={dayLabel(at)} count={count} />
      {children}
    </>
  )
}

function EvolutionItem({ e, patientId, last }: { e: Evolution; patientId: string; last: boolean }) {
  const can = useCan()
  const base = `/prontuarios/${patientId}/evolucao`
  const structured = STRUCTURED_FIELDS.filter((f) => e.structured[f.key]).map((f) => ({ label: f.label, value: e.structured[f.key] }))
  const draft = e.status === 'rascunho'
  return (
    <TimelineItem
      last={last}
      icon={draft ? <PencilLine /> : <NotebookPen />}
      tone={draft ? 'warn' : 'petrol'}
      time={formatTime(e.at)}
      title={e.title}
      meta={`${staffName(e.authorId)} · ${EVOLUTION_TYPE_LABEL[e.type]}`}
      summary={e.description}
      badges={
        <>
          <Badge tone={draft ? 'warn' : 'ok'} icon={draft ? <PencilLine /> : <ShieldCheck />}>
            {draft ? 'Rascunho' : 'Finalizado'}
          </Badge>
          {e.type === 'intercorrencia' && (
            <Badge tone="orange" icon={<AlertTriangle />}>
              Intercorrência
            </Badge>
          )}
          {e.corrections.length > 0 && (
            <Badge tone="teal" icon={<History />}>
              Corrigido {e.corrections.length}x
            </Badge>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <h4 className="text-sm font-bold text-ink-3">Descrição</h4>
          <p className="mt-1 whitespace-pre-line text-base text-ink">{e.description}</p>
        </div>
        {e.notes && (
          <div>
            <h4 className="text-sm font-bold text-ink-3">Observações complementares</h4>
            <p className="mt-1 whitespace-pre-line text-base text-ink">{e.notes}</p>
          </div>
        )}
        {structured.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-bold text-ink-3">Informações estruturadas</h4>
            <KeyValue items={structured as { label: string; value: string }[]} cols={3} />
          </div>
        )}
        {e.corrections.length > 0 && (
          <div>
            <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-ink-3">
              <History className="size-4" aria-hidden /> Histórico de correções
            </h4>
            <ul className="space-y-3">
              {[...e.corrections].reverse().map((c) => (
                <li key={c.id} className="rounded-[var(--r-md)] border border-line bg-surface-2 p-3">
                  <p className="text-sm font-semibold text-ink">
                    {formatDateTime(c.at)} · {staffName(c.byId)}
                  </p>
                  <p className="text-sm text-ink-2">
                    <strong>Motivo:</strong> {c.reason}
                  </p>
                  <p className="mt-2 text-xs font-bold uppercase tracking-wide text-ink-3">Texto anterior</p>
                  <blockquote className="mt-1 border-l-4 border-line-strong pl-3 text-sm italic text-ink-2">{c.previousDescription}</blockquote>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="text-sm text-ink-3">Registrado por {staffName(e.authorId)} em {formatDateTime(e.at)}{e.closedAt ? ` · fechado em ${formatDateTime(e.closedAt)}` : ''}.</p>
        {draft ? (
          <Button size="sm" variant="secondary" to={`${base}/nova?rascunho=${e.id}`} leftIcon={<PencilLine className="size-4" />} lockedReason={can('evolucao.create') ? undefined : DENIED_REASON}>
            Continuar editando
          </Button>
        ) : (
          <div className="space-y-3">
            <p className="flex items-start gap-2 rounded-[var(--r-md)] bg-surface-2 px-3.5 py-2.5 text-sm text-ink-2">
              <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>Registro fechado — somente leitura. Alterações só são possíveis por correção rastreável, que preserva o texto original.</span>
            </p>
            <Button size="sm" variant="secondary" to={`${base}/${e.id}/corrigir`} leftIcon={<Wrench className="size-4" />} lockedReason={can('evolucao.correct') ? undefined : DENIED_REASON}>
              Solicitar correção
            </Button>
          </div>
        )}
      </div>
    </TimelineItem>
  )
}

/* -------------------------------------------------------------------------- */
/* (b) Consolidada                                                            */
/* -------------------------------------------------------------------------- */

type Kind = 'evolucao' | 'vital' | 'ocorrencia' | 'documento'
interface Entry {
  id: string
  kind: Kind
  at: string
  title: string
  summary: string
  tone: Tone
  icon: ReactNode
  details: ReactNode
  to: string
}
const KIND_LABEL: Record<Kind, string> = { evolucao: 'Evolução', vital: 'Sinal vital', ocorrencia: 'Ocorrência', documento: 'Documento' }
const KIND_ICON: Record<Kind, ReactNode> = { evolucao: <NotebookPen />, vital: <HeartPulse />, ocorrencia: <AlertTriangle />, documento: <FileText /> }
const KIND_TONE: Record<Kind, Tone> = { evolucao: 'petrol', vital: 'teal', ocorrencia: 'orange', documento: 'neutral' }

function vitalOut(v: VitalRecord) {
  if (v.kind === 'glicemia') return (v.glucose ?? 0) < VITAL_REFERENCE.glucose.min || (v.glucose ?? 0) > VITAL_REFERENCE.glucose.max
  const s = v.systolic ?? 0
  const d = v.diastolic ?? 0
  return s < VITAL_REFERENCE.systolic.min || s > VITAL_REFERENCE.systolic.max || d < VITAL_REFERENCE.diastolic.min || d > VITAL_REFERENCE.diastolic.max
}

function Consolidated({ patientId }: { patientId: string }) {
  const can = useCan()
  const rec = usePatientRecords(patientId)
  const base = `/prontuarios/${patientId}`
  const [kind, setKind] = useState<'todos' | Kind>('todos')
  const [days, setDays] = useState(DAYS_STEP)

  const entries = useMemo(() => {
    const out: Entry[] = []
    if (can('evolucao.view'))
      rec.evolutions.forEach((e) =>
        out.push({
          id: e.id, kind: 'evolucao', at: e.at, title: e.title, summary: `${staffName(e.authorId)}${e.status === 'rascunho' ? ' · Rascunho' : ''}`, tone: KIND_TONE.evolucao, icon: KIND_ICON.evolucao, to: `${base}/evolucao`,
          details: <p className="whitespace-pre-line text-base text-ink">{e.description}</p>,
        }),
      )
    if (can('vitais.view'))
      rec.vitals.forEach((v: VitalRecord) =>
        out.push({
          id: v.id, kind: 'vital', at: v.at, tone: KIND_TONE.vital, icon: KIND_ICON.vital, to: `${base}/sinais-vitais`,
          title: v.kind === 'pa' ? `Pressão arterial ${v.systolic}/${v.diastolic} mmHg` : `Glicemia ${v.glucose} mg/dL`,
          summary: `${v.context} · ${staffName(v.authorId)}`,
          details: (
            <div className="space-y-2 text-base text-ink">
              {v.kind === 'pa' && v.pulse !== undefined && <p>Pulso: {v.pulse} bpm</p>}
              <p>Contexto: {v.context}</p>
              {v.notes && <p>Observação: {v.notes}</p>}
              {vitalOut(v) && (
                <Badge tone="warn" icon={<AlertTriangle />}>
                  Fora da faixa configurada
                </Badge>
              )}
            </div>
          ),
        }),
      )
    if (can('ocorrencia.view'))
      rec.occurrences.forEach((o: Occurrence) =>
        out.push({
          id: o.id, kind: 'ocorrencia', at: o.at, tone: KIND_TONE.ocorrencia, icon: KIND_ICON.ocorrencia, to: `${base}/ocorrencias`, title: o.title,
          summary: `${o.category} · ${o.status === 'aberta' ? 'Aberta' : o.status === 'acompanhamento' ? 'Em acompanhamento' : 'Encerrada'}`,
          details: <p className="whitespace-pre-line text-base text-ink">{o.description}</p>,
        }),
      )
    if (can('documento.view'))
      rec.documents.forEach((d: DocumentItem) =>
        out.push({
          id: d.id, kind: 'documento', at: d.at, tone: KIND_TONE.documento, icon: KIND_ICON.documento, to: `${base}/documentos`, title: d.name,
          summary: `${d.type} · ${d.ext.toUpperCase()} · ${formatBytes(d.sizeKb)}`,
          details: <p className="text-base text-ink">{d.description ?? 'Sem descrição.'} Anexado por {staffName(d.authorId)}.</p>,
        }),
      )
    return out.sort((a, b) => +new Date(b.at) - +new Date(a.at))
  }, [can, rec, base])

  const filtered = kind === 'todos' ? entries : entries.filter((e) => e.kind === kind)
  const groups = groupByDay(filtered)
  const shown = groups.slice(0, days)
  const chips = [
    { id: 'todos', label: 'Todos' },
    ...(can('evolucao.view') ? [{ id: 'evolucao', label: 'Evoluções' }] : []),
    ...(can('vitais.view') ? [{ id: 'vital', label: 'Sinais vitais' }] : []),
    ...(can('ocorrencia.view') ? [{ id: 'ocorrencia', label: 'Ocorrências' }] : []),
    ...(can('documento.view') ? [{ id: 'documento', label: 'Documentos' }] : []),
  ]

  return (
    <div className="space-y-4">
      <Tabs variant="pills" label="Filtrar por tipo de registro" active={kind} onChange={(id) => { setKind(id as 'todos' | Kind); setDays(DAYS_STEP) }} items={chips} />
      {entries.length === 0 ? (
        <EmptyState icon={<Stethoscope />} title="Nenhum registro na linha do tempo" description="Evoluções, sinais vitais, ocorrências e documentos aparecem juntos aqui." />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<FilterX />} title="Nenhum registro deste tipo" description="Escolha outro tipo para ver mais registros." action={<Button variant="secondary" onClick={() => setKind('todos')}>Mostrar todos</Button>} />
      ) : (
        <>
          <Alert tone="info">Visão resumida de todos os registros. Toque em um item para ver os detalhes e use “Ver no módulo” para abrir a área completa.</Alert>
          <Timeline>
            {shown.map((g) => (
              <DayBlock key={dayKey(g[0].at)} at={g[0].at} count={g.length}>
                {g.map((e, i) => (
                  <TimelineItem
                    key={`${e.kind}-${e.id}`}
                    last={i === g.length - 1}
                    icon={e.icon}
                    tone={e.tone}
                    time={formatTime(e.at)}
                    title={e.title}
                    meta={e.summary}
                    badges={
                      <Badge tone={e.tone} icon={e.icon}>
                        {KIND_LABEL[e.kind]}
                      </Badge>
                    }
                  >
                    <div className="space-y-3">
                      {e.details}
                      <Link to={e.to} className="inline-flex min-h-[var(--tap)] items-center font-semibold text-primary underline-offset-4 hover:underline">
                        Ver no módulo
                      </Link>
                    </div>
                  </TimelineItem>
                ))}
              </DayBlock>
            ))}
          </Timeline>
          {groups.length > shown.length && (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={() => setDays((d) => d + DAYS_STEP)}>
                Carregar mais ({groups.length - shown.length} {groups.length - shown.length === 1 ? 'dia restante' : 'dias restantes'})
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
