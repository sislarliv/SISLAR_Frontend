import { useCallback, useMemo, useState } from 'react'
import { AlertTriangle, CalendarDays, ChevronLeft, ChevronRight, Plus, Search, X } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, EmptyState, ErrorState, IconButton, PageHeader, SegmentedControl, SelectInput, Skeleton, TextInput } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { cx, plural } from '@/lib/format'
import {
  LOGGED_PRO_ID, PROFESSIONALS, isOpen, STATUS_LABEL, addDays, dateKey, findConflicts, mondayOf, minToTime, parseKey,
  type Appt, type ApptStatus, type ApptType, type Professional,
} from '@/data/agenda'
import { COLORS, ConflictBadge, MONTHS, StatusBadge, StatusIcon, WEEKDAYS_LONG, WEEKDAYS_SHORT, norm, useAgenda } from './shared'
import { ApptDrawer, NewApptSheet } from './ApptSheets'

type View = 'dia' | 'semana' | 'mes'
const HOUR = 112
const FIRST_H = 7
const LAST_H = 19
const GRID_H = (LAST_H - FIRST_H) * HOUR

function layoutLanes(items: Appt[]) {
  const res = new Map<string, { lane: number; lanes: number }>()
  const sorted = [...items].sort((a, b) => a.start - b.start || a.duration - b.duration)
  let cluster: Appt[] = []
  let clusterEnd = -1
  const flush = () => {
    const ends: number[] = []
    const pos = new Map<string, number>()
    for (const a of cluster) {
      let i = ends.findIndex((e) => e <= a.start)
      if (i < 0) i = ends.length
      ends[i] = a.start + a.duration
      pos.set(a.id, i)
    }
    for (const a of cluster) res.set(a.id, { lane: pos.get(a.id)!, lanes: ends.length })
    cluster = []
  }
  for (const a of sorted) {
    if (cluster.length && a.start >= clusterEnd) flush()
    cluster.push(a)
    clusterEnd = Math.max(clusterEnd, a.start + a.duration)
  }
  if (cluster.length) flush()
  return res
}

export default function AgendaView({ mine = false }: { mine?: boolean }) {
  const { appts, types } = useAgenda()
  const defaultPro = mine ? LOGGED_PRO_ID : ''
  const [view, setView] = useState<View>(() => (typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches ? 'dia' : 'semana'))
  const [anchor, setAnchor] = useState(() => new Date())
  const [pro, setPro] = useState(defaultPro)
  const [typeId, setTypeId] = useState('')
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [onlyConflicts, setOnlyConflicts] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const closeDrawer = useCallback(() => setOpenId(null), [])
  const closeNew = useCallback(() => setNewOpen(false), [])
  const { status: load, retry } = useLoadState(`agenda:${mine ? 'minha' : 'geral'}`)

  const todayKey = dateKey(new Date())
  const typeOf = (id: string) => types.find((t) => t.id === id)
  const proOf = (id: string) => PROFESSIONALS.find((p) => p.id === id)

  const days = useMemo(() => {
    if (view === 'dia') return [anchor]
    if (view === 'semana') return Array.from({ length: 7 }, (_, i) => addDays(mondayOf(anchor), i))
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
    const last = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
    const start = mondayOf(first)
    const n = Math.ceil(((addDays(mondayOf(last), 6).getTime() - start.getTime()) / 86400000 + 1) / 7) * 7
    return Array.from({ length: n }, (_, i) => addDays(start, i))
  }, [view, anchor])
  const keys = useMemo(() => new Set(days.map(dateKey)), [days])

  const allow = useMemo(() => new Set(types.filter((t) => t.allowOverlap).map((t) => t.id)), [types])
  const conflicts = useMemo(() => findConflicts(appts, allow), [appts, allow])
  const weekAppts = useMemo(() => {
    const wk = new Set(Array.from({ length: 7 }, (_, i) => dateKey(addDays(mondayOf(anchor), i))))
    return appts.filter((a) => wk.has(a.date) && (!pro || a.proId === pro))
  }, [appts, anchor, pro])
  const weekConflicts = useMemo(() => findConflicts(weekAppts, allow), [weekAppts, allow])

  const nq = norm(q.trim())
  const inPeriod = useMemo(() => appts.filter((a) => keys.has(a.date)), [appts, keys])
  const visible = useMemo(
    () =>
      inPeriod.filter(
        (a) =>
          (!pro || a.proId === pro) && (!typeId || a.typeId === typeId) && (!status || a.status === status) && (!nq || norm(a.patient).includes(nq)) && (!onlyConflicts || conflicts.ids.has(a.id)),
      ),
    [inPeriod, pro, typeId, status, nq, onlyConflicts, conflicts],
  )
  const byDay = useMemo(() => {
    const m = new Map<string, Appt[]>()
    for (const a of visible) m.set(a.date, [...(m.get(a.date) ?? []), a])
    for (const l of m.values()) l.sort((a, b) => a.start - b.start)
    return m
  }, [visible])

  const dirty = pro !== defaultPro || !!typeId || !!status || !!q || onlyConflicts
  const clear = () => {
    setPro(defaultPro)
    setTypeId('')
    setStatus('')
    setQ('')
    setOnlyConflicts(false)
  }

  const shift = (dir: 1 | -1) =>
    setAnchor((a) => (view === 'dia' ? addDays(a, dir) : view === 'semana' ? addDays(a, 7 * dir) : new Date(a.getFullYear(), a.getMonth() + dir, 1, 12)))
  const label = () => {
    const f = days[0]
    if (view === 'dia') return `${WEEKDAYS_LONG[(f.getDay() + 6) % 7]}, ${f.getDate()} de ${MONTHS[f.getMonth()]} de ${f.getFullYear()}`
    if (view === 'mes') return `${MONTHS[anchor.getMonth()]} de ${anchor.getFullYear()}`
    const l = days[6]
    return f.getMonth() === l.getMonth() ? `${f.getDate()} a ${l.getDate()} de ${MONTHS[l.getMonth()]} de ${l.getFullYear()}` : `${f.getDate()} de ${MONTHS[f.getMonth()]} a ${l.getDate()} de ${MONTHS[l.getMonth()]} de ${l.getFullYear()}`
  }
  const unit = { dia: 'dia', semana: 'semana', mes: 'mês' }[view]

  const todayMine = appts.filter((a) => a.date === todayKey && a.proId === LOGGED_PRO_ID && a.status !== 'cancelado')
  const todayPending = todayMine.filter(isOpen).length
  const todayConf = findConflicts(todayMine, allow).pairs
  const loggedPro = proOf(LOGGED_PRO_ID)!
  const activeTypes = types.filter((t) => t.active)

  const body = () => {
    if (load === 'loading') return <CalendarSkeleton view={view} />
    if (load === 'error') {
      const offline = typeof navigator !== 'undefined' && !navigator.onLine
      return <ErrorState title={offline ? 'Sem conexão' : 'Não foi possível carregar a agenda'} description={offline ? 'Verifique sua conexão com a internet e tente novamente.' : 'Tente novamente.'} onRetry={retry} />
    }
    if (inPeriod.length === 0)
      return (
        <EmptyState
          icon={<CalendarDays />}
          title="Nenhum atendimento neste período"
          description="Não há atendimentos marcados para este período. Use as setas para navegar ou marque um novo atendimento."
          action={<Button leftIcon={<Plus className="size-5" />} onClick={() => setNewOpen(true)}>Novo atendimento</Button>}
        />
      )
    if (visible.length === 0)
      return (
        <EmptyState
          icon={<Search />}
          title="Nenhum atendimento encontrado"
          description="Nenhum atendimento corresponde aos filtros escolhidos neste período."
          action={<Button variant="secondary" leftIcon={<X className="size-5" />} onClick={clear}>Limpar filtros</Button>}
        />
      )
    const common = { byDay, conflictIds: conflicts.ids, onOpen: setOpenId, typeOf, proOf, todayKey }
    if (view === 'semana') return <WeekGrid days={days} {...common} />
    if (view === 'dia') return <DayList list={byDay.get(dateKey(days[0])) ?? []} {...common} />
    return (
      <MonthGrid
        days={days}
        month={anchor.getMonth()}
        {...common}
        onPick={(d) => {
          setAnchor(d)
          setView('dia')
        }}
      />
    )
  }

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader
        title={mine ? 'Minha agenda' : 'Agenda'}
        description={mine ? `Seus atendimentos como ${loggedPro.role.toLowerCase()}. Para ver a equipe toda, abra a agenda geral.` : 'Atendimentos de toda a equipe, por dia, semana ou mês.'}
        breadcrumbs={[{ label: 'Início', to: '/' }, { label: mine ? 'Minha agenda' : 'Agenda' }]}
        actions={
          <Button leftIcon={<Plus className="size-5" />} onClick={() => setNewOpen(true)}>
            Novo atendimento
          </Button>
        }
      >
        <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-3">
          <Button variant="secondary" onClick={() => setAnchor(new Date())}>
            Hoje
          </Button>
          <div className="flex items-center gap-1">
            <IconButton label={`Anterior: ${unit}`} onClick={() => shift(-1)} className="border-2 border-line bg-surface shadow-1">
              <ChevronLeft className="size-6" aria-hidden />
            </IconButton>
            <IconButton label={`Próximo: ${unit}`} onClick={() => shift(1)} className="border-2 border-line bg-surface shadow-1">
              <ChevronRight className="size-6" aria-hidden />
            </IconButton>
          </div>
          <h2 className="min-w-0 flex-1 basis-60 font-display text-xl font-extrabold first-letter:uppercase text-ink" aria-live="polite">
            {label()}
          </h2>
          <SegmentedControl<View>
            label="Visão da agenda"
            value={view}
            onChange={setView}
            options={[
              { value: 'dia', label: 'Dia' },
              { value: 'semana', label: 'Semana' },
              { value: 'mes', label: 'Mês' },
            ]}
          />
        </div>
      </PageHeader>

      {mine && (
        <Card className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Avatar name={loggedPro.name} size="lg" />
          <div className="min-w-0 flex-1 basis-64">
            <p className="font-display text-xl font-extrabold text-ink">
              Hoje: {plural(todayMine.length, 'atendimento', 'atendimentos')} · {plural(todayPending, 'pendente', 'pendentes')} · {plural(todayConf, 'conflito', 'conflitos')}
            </p>
            <p className="text-sm text-ink-2">
              {loggedPro.name} · {loggedPro.role}
            </p>
          </div>
          {todayConf > 0 && (
            <Badge tone="danger" icon={<AlertTriangle />}>
              Revise os horários de hoje
            </Badge>
          )}
        </Card>
      )}

      {load === 'ready' && weekConflicts.pairs > 0 && (
        <Alert
          tone="warn"
          title={`${plural(weekConflicts.pairs, 'conflito', 'conflitos')} de horário nesta semana`}
          action={
            onlyConflicts ? (
              <Button size="sm" variant="secondary" onClick={() => setOnlyConflicts(false)}>Mostrar todos os atendimentos</Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setView('semana')
                  setOnlyConflicts(true)
                }}
              >
                Ver conflitos
              </Button>
            )
          }
        >
          O mesmo profissional está com dois atendimentos ao mesmo tempo. Os cartões envolvidos aparecem com alerta e borda de atenção.
        </Alert>
      )}

      <div data-surface className="space-y-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
        <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SelectInput label="Profissional" value={pro} onChange={(e) => setPro(e.target.value)} placeholder="Todos os profissionais" options={PROFESSIONALS.map((p) => ({ value: p.id, label: `${p.name} — ${p.role}` }))} />
          <SelectInput label="Tipo de atendimento" value={typeId} onChange={(e) => setTypeId(e.target.value)} placeholder="Todos os tipos" options={types.map((t) => ({ value: t.id, label: t.active ? t.name : `${t.name} (inativo)` }))} />
          <SelectInput label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="Todos os status" options={(Object.keys(STATUS_LABEL) as ApptStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
          <TextInput label="Nome do idoso" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome" icon={<Search className="size-5" />} autoComplete="off" />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ul aria-label="Legenda dos tipos de atendimento" className="flex flex-wrap gap-x-4 gap-y-2">
            {activeTypes.map((t) => (
              <li key={t.id} className="flex items-center gap-2 text-sm font-semibold text-ink-2">
                <span aria-hidden className={cx('size-3.5 rounded-[4px]', COLORS[t.color].dot)} />
                {t.name}
              </li>
            ))}
            <li className="flex items-center gap-2 text-sm font-semibold text-danger-ink">
              <AlertTriangle className="size-4" aria-hidden /> Conflito de horário
            </li>
          </ul>
          {dirty && (
            <Button size="sm" variant="ghost" leftIcon={<X className="size-4" />} onClick={clear}>
              Limpar filtros
            </Button>
          )}
        </div>
      </div>

      {load === 'ready' && visible.length > 0 && (
        <p className="text-sm font-semibold text-ink-2" aria-live="polite">
          {plural(visible.length, 'atendimento', 'atendimentos')} {view === 'mes' ? 'no mês' : view === 'semana' ? 'na semana' : 'no dia'}
          {dirty && ' com os filtros atuais'}
        </p>
      )}

      {body()}

      <ApptDrawer apptId={openId} onClose={closeDrawer} conflictIds={conflicts.ids} />
      <NewApptSheet open={newOpen} onClose={closeNew} onCreated={setOpenId} defaultDate={dateKey(anchor)} defaultPro={pro || (mine ? LOGGED_PRO_ID : '')} />
      <Button className="fixed bottom-24 right-4 z-20 shadow-3 sm:hidden" size="lg" leftIcon={<Plus className="size-5" />} onClick={() => setNewOpen(true)}>
        Novo atendimento
      </Button>
    </div>
  )
}

/* ------------------------------ Semana ------------------------------ */
interface CommonProps {
  byDay: Map<string, Appt[]>
  conflictIds: Set<string>
  onOpen: (id: string) => void
  typeOf: (id: string) => ApptType | undefined
  proOf: (id: string) => Professional | undefined
  todayKey: string
}

function aria(a: Appt, c: CommonProps) {
  return `${minToTime(a.start)} às ${minToTime(a.start + a.duration)}, ${a.patient}, ${c.typeOf(a.typeId)?.name}, ${c.proOf(a.proId)?.name}, ${STATUS_LABEL[a.status]}${c.conflictIds.has(a.id) ? ', conflito de horário' : ''}`
}

function WeekGrid({ days, ...c }: { days: Date[] } & CommonProps) {
  const hours = Array.from({ length: LAST_H - FIRST_H + 1 }, (_, i) => FIRST_H + i)
  return (
    <div data-surface className="overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface shadow-1">
      <div className="max-h-[78vh] overflow-auto" tabIndex={0} role="region" aria-label="Calendário da semana, das 07h às 19h">
        <div className="min-w-[1180px]">
          <div className="sticky top-0 z-20 grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-line bg-surface-2">
            <div />
            {days.map((d) => {
              const k = dateKey(d)
              const on = k === c.todayKey
              const n = c.byDay.get(k)?.length ?? 0
              return (
                <div key={k} className="border-l border-line px-3 py-2.5">
                  <p className={cx('text-sm font-bold uppercase tracking-wide', on ? 'text-primary' : 'text-ink-3')}>{WEEKDAYS_SHORT[(d.getDay() + 6) % 7]}</p>
                  <div className="flex items-center gap-2">
                    <span className={cx('flex size-9 items-center justify-center rounded-full font-display text-lg font-extrabold', on ? 'bg-[image:var(--grad-primary)] text-primary-ink shadow-2' : 'text-ink')}>{d.getDate()}</span>
                    <span className="text-xs font-semibold text-ink-3">{n === 0 ? 'Livre' : plural(n, 'atend.', 'atend.')}</span>
                  </div>
                </div>
              )
            })}
          </div>
          <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] py-3">
            <div className="relative" style={{ height: GRID_H }} aria-hidden>
              {hours.map((h) => (
                <span key={h} className="absolute right-2 -translate-y-1/2 text-xs font-bold tabular-nums text-ink-3" style={{ top: (h - FIRST_H) * HOUR }}>
                  {String(h).padStart(2, '0')}h
                </span>
              ))}
            </div>
            {days.map((d) => {
              const k = dateKey(d)
              const list = c.byDay.get(k) ?? []
              const lanes = layoutLanes(list)
              const on = k === c.todayKey
              return (
                <div
                  key={k}
                  className={cx('relative border-b border-l border-line', on && 'bg-primary-soft/30')}
                  style={{ height: GRID_H, backgroundImage: 'linear-gradient(var(--line) 1px, transparent 1px)', backgroundSize: `100% ${HOUR}px` }}
                >
                  {list.map((a) => {
                    const { lane, lanes: n } = lanes.get(a.id)!
                    const top = Math.max(0, ((a.start - FIRST_H * 60) / 60) * HOUR)
                    const h = Math.max(30, (a.duration / 60) * HOUR - 3)
                    return (
                      <div key={a.id} className="absolute" style={{ top: top + 1, height: h, left: `calc(${(lane / n) * 100}% + 3px)`, width: `calc(${100 / n}% - 6px)` }}>
                        <ApptCard a={a} c={c} height={h} narrow={n > 1} />
                      </div>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

function ApptCard({ a, c, height, narrow }: { a: Appt; c: CommonProps; height: number; narrow: boolean }) {
  const t = c.typeOf(a.typeId)
  const color = COLORS[t?.color ?? 'cinza']
  const conflict = c.conflictIds.has(a.id)
  return (
    <button
      type="button"
      onClick={() => c.onOpen(a.id)}
      aria-label={aria(a, c)}
      title={aria(a, c)}
      className={cx(
        'relative flex h-full w-full flex-col gap-0.5 overflow-hidden rounded-[var(--r-sm)] border pl-3 pr-1.5 py-1 text-left leading-tight transition hover:shadow-2 hover:brightness-[0.98]',
        color.card,
        conflict ? 'border-2 border-danger ring-2 ring-danger/25' : 'border-line/70',
        a.status === 'cancelado' && 'opacity-70',
      )}
    >
      <span aria-hidden className={cx('absolute inset-y-0 left-0 w-1.5', color.bar)} />
      <span className="flex items-center justify-between gap-1">
        <span className="text-xs font-bold tabular-nums text-ink">
          {minToTime(a.start)}
          {!narrow && `–${minToTime(a.start + a.duration)}`}
        </span>
        <span className="flex items-center gap-1">
          {a.status !== 'agendado' && height < 84 && <span title={STATUS_LABEL[a.status]} className="flex"><StatusIcon status={a.status} /></span>}
          {conflict && <AlertTriangle className="size-4 shrink-0 text-danger-ink" aria-hidden />}
        </span>
      </span>
      <span className={cx('text-sm font-bold text-ink', height < 64 ? 'truncate' : 'line-clamp-2', a.status === 'cancelado' && 'line-through')}>{a.patient}</span>
      {height >= 64 && <span className={cx('truncate text-xs font-bold', color.ink)}>{t?.name}</span>}
      {height >= 84 && (a.status === 'agendado' || height >= 100) && <span className="truncate text-xs text-ink-2">{c.proOf(a.proId)?.name}</span>}
      {height >= 84 && (a.status !== 'agendado' || height >= 100) && (
        <span className="mt-auto pt-0.5">
          <StatusBadge status={a.status} />
        </span>
      )}
    </button>
  )
}

/* ------------------------------ Dia ------------------------------ */
function DayList({ list, ...c }: { list: Appt[] } & CommonProps) {
  return (
    <ul className="space-y-3" aria-label="Atendimentos do dia por horário">
      {list.map((a) => {
        const t = c.typeOf(a.typeId)
        const color = COLORS[t?.color ?? 'cinza']
        const conflict = c.conflictIds.has(a.id)
        return (
          <li key={a.id} className="flex items-stretch gap-3">
            <div className="w-16 shrink-0 pt-4 text-right sm:w-20">
              <p className="font-display text-lg font-extrabold tabular-nums text-ink">{minToTime(a.start)}</p>
              <p className="text-xs font-semibold tabular-nums text-ink-3">até {minToTime(a.start + a.duration)}</p>
            </div>
            <button
              type="button"
              onClick={() => c.onOpen(a.id)}
              aria-label={aria(a, c)}
              className={cx(
                'lift relative flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2 overflow-hidden rounded-[var(--r-lg)] border bg-surface py-3.5 pl-6 pr-4 text-left shadow-1',
                color.card,
                conflict ? 'border-2 border-danger' : 'border-line',
              )}
            >
              <span aria-hidden className={cx('absolute inset-y-0 left-0 w-2', color.bar)} />
              <div className="min-w-0 flex-1 basis-56">
                <p className={cx('text-lg font-bold text-ink', a.status === 'cancelado' && 'line-through')}>{a.patient}</p>
                <p className="text-sm text-ink-2">
                  <span className={cx('font-bold', color.ink)}>{t?.name}</span> · {c.proOf(a.proId)?.name} ({c.proOf(a.proId)?.role})
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {conflict && <ConflictBadge />}
                <StatusBadge status={a.status} />
              </div>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/* ------------------------------ Mês ------------------------------ */
function MonthGrid({ days, month, onPick, ...c }: { days: Date[]; month: number; onPick: (d: Date) => void } & CommonProps) {
  return (
    <div data-surface className="overflow-x-auto rounded-[var(--r-lg)] border border-line bg-surface shadow-1">
      <div className="min-w-[640px]">
        <div className="grid grid-cols-7 border-b border-line bg-surface-2" aria-hidden>
          {WEEKDAYS_SHORT.map((w) => (
            <p key={w} className="px-3 py-2.5 text-sm font-bold uppercase tracking-wide text-ink-3">
              {w}
            </p>
          ))}
        </div>
        <ul className="grid grid-cols-7" aria-label="Dias do mês com a quantidade de atendimentos">
          {days.map((d) => {
            const k = dateKey(d)
            const list = c.byDay.get(k) ?? []
            const out = d.getMonth() !== month
            const on = k === c.todayKey
            const hasConflict = list.some((a) => c.conflictIds.has(a.id))
            const colors = [...new Set(list.map((a) => c.typeOf(a.typeId)?.color ?? 'cinza'))]
            return (
              <li key={k} className="border-b border-l border-line first:border-l-0 [&:nth-child(7n+1)]:border-l-0">
                <button
                  type="button"
                  onClick={() => onPick(d)}
                  aria-label={`${d.getDate()} de ${MONTHS[d.getMonth()]}: ${list.length === 0 ? 'sem atendimentos' : plural(list.length, 'atendimento', 'atendimentos')}${hasConflict ? ', com conflito de horário' : ''}`}
                  className={cx('flex min-h-28 w-full flex-col items-start gap-1.5 p-2.5 text-left transition hover:bg-primary-soft/50', out && 'bg-surface-2/60 text-ink-3')}
                >
                  <span className="flex w-full items-center justify-between">
                    <span className={cx('flex size-8 items-center justify-center rounded-full font-display font-extrabold', on ? 'bg-[image:var(--grad-primary)] text-primary-ink shadow-2' : out ? 'text-ink-3' : 'text-ink')}>{d.getDate()}</span>
                    {hasConflict && <AlertTriangle className="size-5 text-danger-ink" aria-hidden />}
                  </span>
                  {list.length > 0 ? (
                    <>
                      <span className="font-display text-2xl font-extrabold leading-none text-ink tabular-nums">
                        {list.length} <span className="text-xs font-bold text-ink-2">{list.length === 1 ? 'atend.' : 'atends.'}</span>
                      </span>
                      <span className="flex gap-1" aria-hidden>
                        {colors.slice(0, 5).map((col) => (
                          <span key={col} className={cx('size-2.5 rounded-full', COLORS[col].dot)} />
                        ))}
                      </span>
                    </>
                  ) : (
                    <span className="text-xs font-semibold text-ink-3">—</span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/* ------------------------------ Carregando ------------------------------ */
function CalendarSkeleton({ view }: { view: View }) {
  return (
    <div role="status" aria-label="Carregando agenda" data-surface className="space-y-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
      <span className="sr-only">Carregando agenda…</span>
      {view === 'semana' ? (
        <div className="grid grid-cols-7 gap-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <Skeleton className="h-10" />
              {Array.from({ length: 2 + (i % 3) }).map((__, j) => (
                <Skeleton key={j} className={j % 2 ? 'h-24' : 'h-32'} />
              ))}
            </div>
          ))}
        </div>
      ) : view === 'dia' ? (
        Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />)
      ) : (
        <div className="grid grid-cols-7 gap-2">
          {Array.from({ length: 35 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      )}
    </div>
  )
}
