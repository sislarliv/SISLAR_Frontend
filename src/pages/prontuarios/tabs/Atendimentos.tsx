import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Activity, CalendarDays, CalendarSearch, ClipboardCheck, FilterX, HandHeart, Lock, Pill, Smile, Stethoscope } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, KeyValue, Sheet, SelectInput, SkeletonList, TextInput, Timeline, TimelineDay, type Tone } from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'
import { useSession } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { cx, plural } from '@/lib/format'
import { STATUS_LABEL, minToTime, parseKey } from '@/data/agenda'
import { ATEND_STATUS, ATEND_TYPES, ORIGIN_LABEL, atendimentosOf, canSeeContent, type Atendimento } from '@/data/atendimentos'
import { MONTHS, StatusBadge, WEEKDAYS_LONG } from '@/pages/agenda/shared'

const PAGE = 12
const TYPE_VIEW: Record<string, { icon: ReactNode; tone: Tone }> = {
  't-consulta': { icon: <Stethoscope />, tone: 'petrol' },
  't-fisio': { icon: <Activity />, tone: 'orange' },
  't-odonto': { icon: <Smile />, tone: 'neutral' },
  't-cuidado': { icon: <HandHeart />, tone: 'ok' },
  't-farmacia': { icon: <Pill />, tone: 'teal' },
  't-avaliacao': { icon: <ClipboardCheck />, tone: 'warn' },
}
const typeName = (id: string) => ATEND_TYPES.find((t) => t.id === id)?.name ?? 'Atendimento'
const dmy = (k: string) => `${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`
const when = (a: Atendimento) => `${dmy(a.date)} às ${minToTime(a.start)}`
const monthOf = (k: string) => `${MONTHS[Number(k.slice(5, 7)) - 1]} de ${k.slice(0, 4)}`

function OriginTag({ origin }: { origin: Atendimento['origin'] }) {
  return (
    <Badge tone="neutral" className="!px-2 !py-0 !text-xs">
      {ORIGIN_LABEL[origin]}
    </Badge>
  )
}

function Item({ a, locked, last, onOpen }: { a: Atendimento; locked: boolean; last: boolean; onOpen: () => void }) {
  const v = TYPE_VIEW[a.typeId] ?? TYPE_VIEW['t-consulta']
  return (
    <li className="relative flex gap-3 pb-4 sm:gap-4">
      {!last && <span className="absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 bg-line" aria-hidden />}
      <span className={cx('relative z-[1] mt-1 flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-surface [&>svg]:size-5', locked ? 'bg-surface-2 text-ink-3' : `${toneCls[v.tone]}`)} aria-hidden>
        {locked ? <Lock /> : v.icon}
      </span>
      <div data-surface className={cx('min-w-0 flex-1 rounded-[var(--r-lg)] border border-line shadow-1 p-4', locked ? 'bg-surface-2' : 'bg-surface')}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-sm font-bold tabular-nums text-ink">{when(a)}</span>
          <StatusBadge status={a.status} />
          {!locked && <OriginTag origin={a.origin} />}
        </div>
        <p className="mt-1 font-display text-base font-bold text-ink">{typeName(a.typeId)}</p>
        {locked ? (
          <p className="mt-1.5 flex items-center gap-2 text-base font-semibold text-ink-2">
            <Lock className="size-4 shrink-0" aria-hidden /> Conteúdo restrito ao seu perfil
          </p>
        ) : (
          <>
            <p className="text-sm text-ink-3">
              {a.proName} · {a.proRole}
            </p>
            <p className="mt-1.5 line-clamp-2 text-base text-ink-2">{a.note}</p>
            <Button size="sm" variant="ghost" className="-ml-3 mt-1" onClick={onOpen} aria-label={`Ver detalhe do atendimento de ${typeName(a.typeId)} em ${when(a)}`}>
              Ver detalhe
            </Button>
          </>
        )}
      </div>
    </li>
  )
}
const toneCls: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-ink-2', petrol: 'bg-primary-soft text-primary', teal: 'bg-teal-soft text-teal-ink', ok: 'bg-ok-soft text-ok-ink', warn: 'bg-warn-soft text-warn-ink', orange: 'bg-orange-soft text-orange-ink', danger: 'bg-danger-soft text-danger-ink',
}

export default function Atendimentos() {
  const patient = useParamPatient()
  const { user } = useSession()
  const { status: load, retry } = useLoadState(`atend:${patient?.id}`)
  const all = useMemo(() => (patient ? atendimentosOf(patient.id) : []), [patient])
  const [f, setF] = useState({ from: '', to: '', typeId: '', pro: '', status: '' })
  const [shown, setShown] = useState(PAGE)
  const [openId, setOpenId] = useState<string | null>(null)
  const set = (k: keyof typeof f, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setShown(PAGE)
  }
  const dirty = Object.values(f).some(Boolean)
  const pros = useMemo(() => [...new Set(all.map((a) => a.proName))].sort(), [all])
  const rangeErr = f.from && f.to && f.from > f.to ? 'A data final deve ser igual ou posterior à inicial.' : undefined

  const list = useMemo(
    () => all.filter((a) => (!f.from || a.date >= f.from) && (!f.to || a.date <= f.to) && (!f.typeId || a.typeId === f.typeId) && (!f.pro || a.proName === f.pro) && (!f.status || a.status === f.status)),
    [all, f],
  )
  if (!patient) return null
  const profiles = user?.profiles ?? []
  const visible = rangeErr ? [] : list.slice(0, shown)
  const open = all.find((a) => a.id === openId)

  const body = () => {
    if (load === 'loading') return <SkeletonList count={4} lines={3} />
    if (load === 'error') return <ErrorState onRetry={retry} />
    if (all.length === 0) return <EmptyState icon={<CalendarDays />} title="Este idoso ainda não tem atendimentos registrados" description="Quando um atendimento for marcado na agenda ou registrado pela equipe, ele aparece aqui, do mais recente ao mais antigo." action={<Button to="/agenda">Abrir a agenda</Button>} />
    if (list.length === 0 || rangeErr)
      return (
        <EmptyState icon={<CalendarSearch />} title="Nenhum atendimento encontrado" description="Nenhum atendimento corresponde aos filtros escolhidos. Tente ampliar o período ou limpar os filtros." action={<Button variant="secondary" leftIcon={<FilterX className="size-5" />} onClick={() => (setF({ from: '', to: '', typeId: '', pro: '', status: '' }), setShown(PAGE))}>Limpar filtros</Button>} />
      )
    const groups: { month: string; items: Atendimento[] }[] = []
    for (const a of visible) {
      const m = monthOf(a.date)
      if (groups.at(-1)?.month === m) groups.at(-1)!.items.push(a)
      else groups.push({ month: m, items: [a] })
    }
    return (
      <>
        <Timeline>
          {groups.map((g, gi) => (
            <ListGroup key={g.month} g={g} lastGroup={gi === groups.length - 1} profiles={profiles} onOpen={setOpenId} />
          ))}
        </Timeline>
        {shown < list.length && (
          <div className="flex justify-center pt-2">
            <Button variant="secondary" onClick={() => setShown((n) => n + PAGE)}>
              Carregar mais ({Math.min(PAGE, list.length - shown)})
            </Button>
          </div>
        )}
      </>
    )
  }

  const d = open && parseKey(open.date)
  return (
    <div className="space-y-5">
      <div data-surface className="space-y-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
        <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <TextInput label="Data inicial" type="date" value={f.from} onChange={(e) => set('from', e.target.value)} />
          <TextInput label="Data final" type="date" value={f.to} min={f.from || undefined} error={rangeErr} onChange={(e) => set('to', e.target.value)} />
          <SelectInput label="Tipo de atendimento" value={f.typeId} onChange={(e) => set('typeId', e.target.value)} placeholder="Todos os tipos" options={ATEND_TYPES.map((t) => ({ value: t.id, label: t.name }))} />
          <SelectInput label="Profissional" value={f.pro} onChange={(e) => set('pro', e.target.value)} placeholder="Todos os profissionais" options={pros.map((p) => ({ value: p, label: p }))} />
          <SelectInput label="Status" value={f.status} onChange={(e) => set('status', e.target.value)} placeholder="Todos os status" options={ATEND_STATUS.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
        </div>
        {dirty && (
          <Button size="sm" variant="ghost" leftIcon={<FilterX className="size-4" />} onClick={() => (setF({ from: '', to: '', typeId: '', pro: '', status: '' }), setShown(PAGE))}>
            Limpar filtros
          </Button>
        )}
      </div>

      {load === 'ready' && all.length > 0 && !rangeErr && list.length > 0 && (
        <p className="text-sm font-semibold text-ink-2" aria-live="polite">
          Exibindo {visible.length} de {plural(list.length, 'atendimento', 'atendimentos')}
          {dirty && ' com os filtros atuais'}
        </p>
      )}

      {body()}

      <Sheet open={!!open} onClose={() => setOpenId(null)} variant="drawer" title="Detalhe do atendimento" description={open ? `${typeName(open.typeId)} · ${when(open)}` : undefined}
        footer={<div className="flex gap-2"><Button variant="secondary" onClick={() => setOpenId(null)}>Fechar</Button>{open?.origin === 'agenda' && <Button to="/agenda">Abrir na agenda</Button>}</div>}>
        {open && d && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={open.status} />
              <OriginTag origin={open.origin} />
            </div>
            <KeyValue
              cols={1}
              items={[
                { label: 'Idoso', value: patient.name },
                { label: 'Tipo de atendimento', value: typeName(open.typeId) },
                { label: 'Profissional', value: `${open.proName} — ${open.proRole}` },
                { label: 'Data e hora', value: `${WEEKDAYS_LONG[(d.getDay() + 6) % 7]}, ${when(open)}` },
              ]}
            />
            <div>
              <h3 className="text-base font-semibold text-ink">Observação</h3>
              <p className="mt-1 text-base text-ink-2">{open.note}</p>
            </div>
            <p className="text-sm text-ink-3">Dados demonstrativos. O histórico completo de alterações fica na agenda.</p>
          </div>
        )}
      </Sheet>
    </div>
  )
}

function ListGroup({ g, lastGroup, profiles, onOpen }: { g: { month: string; items: Atendimento[] }; lastGroup: boolean; profiles: Parameters<typeof canSeeContent>[0]; onOpen: (id: string) => void }) {
  return (
    <>
      <TimelineDay label={g.month} count={g.items.length} />
      {g.items.map((a, i) => (
        <Item key={a.id} a={a} locked={!canSeeContent(profiles, a.origin)} last={lastGroup && i === g.items.length - 1} onOpen={() => onOpen(a.id)} />
      ))}
    </>
  )
}
