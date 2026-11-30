import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, CirclePlus, Pencil, TriangleAlert } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, ErrorState, IconButton, PageHeader, SectionTitle, SegmentedControl, SkeletonList, type Tone } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { addDays, dateKey, fmtDM, mondayOf, minToTime, parseKey } from '@/data/agenda'
import { PLACE_LABEL, SHIFT_LABEL, gapText, gapsFor, hLabel, needText, type Gap, type Shift, type ShiftStatus } from '@/data/medicina'
import { cx, plural } from '@/lib/format'
import { MONTHS, WEEKDAYS_SHORT } from '@/pages/agenda/shared'
import NeedsModal from './NeedsModal'
import ShiftModal, { type ShiftSeed } from './ShiftModal'
import { BondBadge, useMed } from './shared'
import { useCanManage } from './MedLista'

type View = 'semana' | 'mes'
const TONE_OF: Record<ShiftStatus, Tone> = { confirmada: 'ok', pendente: 'warn', cancelada: 'neutral' }
const HATCH = 'bg-[repeating-linear-gradient(135deg,var(--warn-soft)_0_8px,var(--surface)_8px_16px)]'

export default function MedEscala() {
  const { pros, shifts, needs } = useMed()
  const manage = useCanManage()
  const { status, retry } = useLoadState('med:escala')
  const [view, setView] = useState<View>('semana')
  const [anchor, setAnchor] = useState(() => dateKey(new Date()))
  const [modal, setModal] = useState<{ initial?: Shift | null; seed?: ShiftSeed | null } | null>(null)
  const [needsOpen, setNeedsOpen] = useState(false)

  const today = dateKey(new Date())
  const a = parseKey(anchor)
  const days = useMemo(() => {
    if (view === 'semana') { const m = mondayOf(a); return Array.from({ length: 7 }, (_, i) => addDays(m, i)) }
    const first = new Date(a.getFullYear(), a.getMonth(), 1)
    const start = mondayOf(first)
    const last = new Date(a.getFullYear(), a.getMonth() + 1, 0)
    const n = Math.ceil(((+mondayOf(addDays(last, 6)) - +start) / 864e5) / 7) * 7
    return Array.from({ length: Math.min(n, 42) }, (_, i) => addDays(start, i))
  }, [view, anchor]) // eslint-disable-line react-hooks/exhaustive-deps
  const keys = days.map(dateKey)
  const inMonth = (d: Date) => view === 'semana' || d.getMonth() === a.getMonth()
  const gaps = useMemo(() => gapsFor(keys.filter((_, i) => inMonth(days[i])), needs, shifts), [keys.join(), needs, shifts]) // eslint-disable-line react-hooks/exhaustive-deps
  const proName = (id: string) => pros.find((p) => p.id === id)?.name ?? '—'
  const lock = manage ? undefined : 'Somente o gestor altera a escala'

  const step = (n: number) => setAnchor(dateKey(view === 'semana' ? addDays(a, n * 7) : new Date(a.getFullYear(), a.getMonth() + n, 1)))
  const label = view === 'semana' ? `${fmtDM(keys[0])} a ${fmtDM(keys[6])}` : `${MONTHS[a.getMonth()]} de ${a.getFullYear()}`
  const openGap = (g: Gap) => setModal({ seed: { date: g.date, from: g.from, to: g.to, place: g.place } })
  const newBtn = <Button leftIcon={<CirclePlus className="size-5" />} onClick={() => setModal({ seed: { date: view === 'semana' && keys.includes(today) ? today : keys[0], from: 480, to: 720 } })} lockedReason={lock}>Nova escala</Button>

  const itemsOf = (k: string) => {
    const s = shifts.filter((x) => x.date === k).map((x) => ({ t: 's' as const, from: x.from, s: x }))
    const g = gaps.filter((x) => x.date === k).map((x) => ({ t: 'g' as const, from: x.from, g: x }))
    return [...s, ...g].sort((x, y) => x.from - y.from)
  }

  return (
    <div className="min-w-0">
      <PageHeader title="Escala de atendimento" description="Quem atende em cada consultório, e quais períodos ainda estão sem cobertura." actions={newBtn} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setAnchor(today)}>Hoje</Button>
        <IconButton label={view === 'semana' ? 'Semana anterior' : 'Mês anterior'} onClick={() => step(-1)}><ChevronLeft className="size-5" /></IconButton>
        <IconButton label={view === 'semana' ? 'Próxima semana' : 'Próximo mês'} onClick={() => step(1)}><ChevronRight className="size-5" /></IconButton>
        <h2 className="font-display text-lg font-bold capitalize text-ink">{label}</h2>
        <div className="ml-auto"><SegmentedControl<View> label="Visualização" value={view} onChange={setView} options={[{ value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mês' }]} /></div>
      </div>

      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : (
        <>
          {gaps.length > 0 ? (
            <Alert tone="warn" title={`${plural(gaps.length, 'lacuna', 'lacunas')} ${view === 'semana' ? 'nesta semana' : 'neste mês'}`}>Períodos sem profissional estão hachurados. Clique em um deles para criar a escala.</Alert>
          ) : (
            <Alert tone="ok" title={`Nenhuma lacuna ${view === 'semana' ? 'nesta semana' : 'neste mês'}`}>Todas as necessidades de cobertura estão atendidas.</Alert>
          )}
          <div className="mt-4 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div data-surface className="min-w-0 overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface shadow-1">
              <div className="overflow-auto" tabIndex={0} role="region" aria-label={view === 'semana' ? 'Escala da semana' : 'Escala do mês'}>
                {view === 'semana' ? (
                  <div className="grid min-w-[1100px] grid-cols-7">
                    {days.map((d, i) => {
                      const k = keys[i]
                      const items = itemsOf(k)
                      return (
                        <div key={k} className={cx('border-l border-line first:border-l-0', k === today && 'bg-primary-soft/30')}>
                          <p className={cx('border-b border-line bg-surface-2 px-3 py-2 text-sm font-bold uppercase tracking-wide', k === today ? 'text-primary' : 'text-ink-3')}>{WEEKDAYS_SHORT[i]} {d.getDate()}</p>
                          <div className="min-h-[220px] space-y-2 p-2">
                            {items.length === 0 && <p className="p-2 text-sm text-ink-3">Sem escala</p>}
                            {items.map((it) =>
                              it.t === 'g' ? (
                                <button key={it.g.key} type="button" disabled={!manage} title={lock} onClick={() => openGap(it.g)} className={cx('block w-full rounded-[var(--r-md)] border-2 border-dashed border-warn p-2 text-left text-sm font-bold text-warn-ink hover:border-warn-ink disabled:cursor-not-allowed', HATCH)}>
                                  <span className="flex items-start gap-1.5"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{gapText(it.g)}</span>
                                  <span className="mt-0.5 block text-xs font-semibold">{PLACE_LABEL[it.g.place]}{manage ? ' · escalar' : ''}</span>
                                </button>
                              ) : (
                                <button key={it.s.id} type="button" onClick={() => manage && setModal({ initial: it.s })} className={cx('block w-full rounded-[var(--r-md)] border border-line border-l-4 bg-surface p-2 text-left text-sm shadow-1', it.s.status === 'cancelada' ? 'border-l-ink-3 opacity-70' : it.s.status === 'pendente' ? 'border-l-warn' : 'border-l-ok', manage && 'hover:border-line-strong')}>
                                  <span className="block text-xs font-bold tabular-nums text-ink-2">{minToTime(it.s.from)}–{minToTime(it.s.to)}</span>
                                  <span className={cx('block font-bold text-ink', it.s.status === 'cancelada' && 'line-through')}>{proName(it.s.proId)}</span>
                                  <span className="block text-xs text-ink-3">{PLACE_LABEL[it.s.place]}</span>
                                  <span className="mt-1 block"><Badge tone={TONE_OF[it.s.status]}>{SHIFT_LABEL[it.s.status]}</Badge></span>
                                </button>
                              ),
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="min-w-[760px]">
                    <div className="grid grid-cols-7 border-b border-line bg-surface-2">
                      {WEEKDAYS_SHORT.map((w) => <p key={w} className="px-3 py-2 text-sm font-bold uppercase tracking-wide text-ink-3">{w}</p>)}
                    </div>
                    <div className="grid grid-cols-7">
                      {days.map((d, i) => {
                        const k = keys[i]
                        const on = inMonth(d)
                        const ss = shifts.filter((x) => x.date === k && x.status !== 'cancelada').length
                        const gg = gaps.filter((x) => x.date === k)
                        return (
                          <button key={k} type="button" onClick={() => { setAnchor(k); setView('semana') }} aria-label={`${fmtDM(k)}: ${plural(ss, 'escala', 'escalas')}, ${plural(gg.length, 'lacuna', 'lacunas')}. Abrir semana`} className={cx('min-h-[96px] border-b border-l border-line p-2 text-left align-top hover:bg-primary-soft/40', !on && 'bg-surface-2 opacity-50', gg.length > 0 && on && HATCH)}>
                            <span className={cx('flex size-7 items-center justify-center rounded-full text-sm font-bold', k === today ? 'bg-[image:var(--grad-primary)] text-primary-ink' : 'text-ink')}>{d.getDate()}</span>
                            {on && ss > 0 && <span className="mt-1 block text-xs font-semibold text-ink-2">{plural(ss, 'escala', 'escalas')}</span>}
                            {on && gg.length > 0 && <span className="mt-1 block text-xs font-bold text-warn-ink">{plural(gg.length, 'lacuna', 'lacunas')}</span>}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <Card as="section" aria-label="Necessidade de cobertura">
              <SectionTitle title="Necessidade de cobertura" level={3} />
              {needs.length === 0 ? (
                <div className="mt-3"><EmptyState compact title="Nenhuma regra definida" description="Defina as necessidades para o sistema apontar lacunas." /></div>
              ) : (
                <ul className="mt-3 divide-y divide-line">
                  {needs.map((n) => (
                    <li key={n.id} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="font-semibold text-ink">{n.label}</p>
                      <p className="text-sm text-ink-2">{needText(n)}</p>
                      <p className="text-sm text-ink-3">{PLACE_LABEL[n.place]}</p>
                    </li>
                  ))}
                </ul>
              )}
              <Button className="mt-4" variant="secondary" block leftIcon={<Pencil className="size-5" />} onClick={() => setNeedsOpen(true)} lockedReason={lock}>Editar necessidade</Button>
              <p className="mt-3 text-xs text-ink-3">Situação: <BondBadge bond="voluntario" /> indica profissionais voluntários na lista de profissionais. A escala dos voluntários é preenchida manualmente.</p>
            </Card>
          </div>
        </>
      )}
      <ShiftModal open={!!modal} initial={modal?.initial} seed={modal?.seed} onClose={() => setModal(null)} />
      <NeedsModal open={needsOpen} onClose={() => setNeedsOpen(false)} />
    </div>
  )
}
