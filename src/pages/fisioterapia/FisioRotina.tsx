import { useMemo, useState } from 'react'
import { CalendarPlus, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, IconButton, PageHeader, ProgressBar, SkeletonList } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { addDays, dateKey, fmtDM, mondayOf, minToTime, parseKey, type Appt } from '@/data/agenda'
import { cx, plural } from '@/lib/format'
import { NewApptSheet } from '@/pages/agenda/ApptSheets'
import { COLORS, StatusIcon, WEEKDAYS_SHORT, useAgenda } from '@/pages/agenda/shared'
import { useCan } from '@/state/session'
import { useFisio } from './shared'

/** Capacidade diária de atendimentos de fisioterapia. Valor demonstrativo, a instituição ainda vai definir. */
const CAPACITY = 6

export default function FisioRotina() {
  const { appts, types } = useAgenda()
  const { plans } = useFisio()
  const can = useCan()
  const { status, retry } = useLoadState('fisio:rotina')
  const [week, setWeek] = useState(() => dateKey(mondayOf(new Date())))
  const [creating, setCreating] = useState(false)

  const today = dateKey(new Date())
  const monday = parseKey(week)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const color = COLORS[types.find((t) => t.id === 't-fisio')?.color ?? 'laranja']
  const proName = (id: string) => (id === 'p-ana' ? 'Ana Beatriz Lima' : id === 'p-marcos' ? 'Marcos Vinícius Teles' : 'Fisioterapeuta')

  const byDay = useMemo(() => {
    const m = new Map<string, Appt[]>()
    appts.filter((a) => a.typeId === 't-fisio' && a.status !== 'cancelado').forEach((a) => m.set(a.date, [...(m.get(a.date) ?? []), a].sort((x, y) => x.start - y.start)))
    return m
  }, [appts])
  const weekAppts = days.flatMap((d) => byDay.get(dateKey(d)) ?? [])
  const hours = useMemo(() => {
    const hs = weekAppts.map((a) => Math.floor(a.start / 60))
    const lo = Math.min(8, ...hs), hi = Math.max(17, ...hs)
    return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
  }, [weekAppts])
  const planOf = (patient: string) => plans.find((p) => p.patient === patient && !p.closed)
  const over = days.filter((d) => (byDay.get(dateKey(d))?.length ?? 0) > CAPACITY).length
  const newBtn = <Button leftIcon={<CalendarPlus className="size-5" />} onClick={() => setCreating(true)} lockedReason={can('modulo.agenda') ? undefined : 'Seu perfil não acessa a agenda'}>Programar atendimento</Button>

  return (
    <div className="min-w-0">
      <PageHeader title="Rotina semanal de fisioterapia" description={`Carga de atendimentos por dia. Capacidade de referência: ${plural(CAPACITY, 'atendimento', 'atendimentos')} por dia.`} actions={newBtn} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setWeek(dateKey(mondayOf(new Date())))} disabled={week === dateKey(mondayOf(new Date()))}>Esta semana</Button>
        <IconButton label="Semana anterior" onClick={() => setWeek(dateKey(addDays(monday, -7)))}><ChevronLeft className="size-5" /></IconButton>
        <IconButton label="Próxima semana" onClick={() => setWeek(dateKey(addDays(monday, 7)))}><ChevronRight className="size-5" /></IconButton>
        <h2 className="font-display text-lg font-bold text-ink">{fmtDM(dateKey(days[0]))} a {fmtDM(dateKey(days[6]))}</h2>
        {over > 0 && <Badge tone="warn" icon={<TriangleAlert />}>{plural(over, 'dia acima da capacidade', 'dias acima da capacidade')}</Badge>}
      </div>

      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : weekAppts.length === 0 ? (
        <EmptyState title="Nenhum atendimento de fisioterapia nesta semana" description="Programe um atendimento ou navegue para outra semana." action={newBtn} />
      ) : (
        <div data-surface className="overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface shadow-1">
          <div className="overflow-auto" tabIndex={0} role="region" aria-label="Grade semanal de fisioterapia">
            <div className="min-w-[1180px]">
              <div className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-line bg-surface-2">
                <div />
                {days.map((d, i) => {
                  const k = dateKey(d)
                  const n = byDay.get(k)?.length ?? 0
                  const warn = n > CAPACITY
                  return (
                    <div key={k} className={cx('border-l border-line px-3 py-2.5', warn && 'bg-warn-soft')}>
                      <p className={cx('text-sm font-bold uppercase tracking-wide', k === today ? 'text-primary' : 'text-ink-3')}>{WEEKDAYS_SHORT[i]} {d.getDate()}</p>
                      <p className={cx('flex items-center gap-1 text-sm font-bold', warn ? 'text-warn-ink' : 'text-ink')}>
                        {warn && <TriangleAlert className="size-4" aria-hidden />}
                        {n === 0 ? 'Livre' : plural(n, 'atendimento', 'atendimentos')}
                      </p>
                      <div className="mt-1.5"><ProgressBar label={`Ocupação de ${WEEKDAYS_SHORT[i]}: ${n} de ${CAPACITY}`} value={(n / CAPACITY) * 100} tone={warn ? 'warn' : n / CAPACITY >= 0.8 ? 'orange' : 'teal'} /></div>
                      {warn && <p className="mt-1 text-xs font-semibold text-warn-ink">{n - CAPACITY} acima da capacidade</p>}
                    </div>
                  )
                })}
              </div>
              {hours.map((h) => (
                <div key={h} className="grid grid-cols-[56px_repeat(7,minmax(0,1fr))] border-b border-line last:border-0">
                  <div className="px-2 pt-2 text-right text-xs font-bold tabular-nums text-ink-3">{String(h).padStart(2, '0')}h</div>
                  {days.map((d) => {
                    const k = dateKey(d)
                    const list = (byDay.get(k) ?? []).filter((a) => Math.floor(a.start / 60) === h)
                    return (
                      <div key={k} className={cx('min-h-[64px] space-y-1.5 border-l border-line p-1.5', k === today && 'bg-primary-soft/30')}>
                        {list.map((a) => {
                          const plan = planOf(a.patient)
                          return (
                            <div key={a.id} className={cx('rounded-[var(--r-md)] border-l-4 p-2 text-sm', color.card, color.bar.replace('bg-', 'border-'))}>
                              <p className="flex items-center justify-between gap-1 font-bold text-ink"><span className="truncate">{a.patient}</span><StatusIcon status={a.status} /></p>
                              <p className="text-xs font-semibold tabular-nums text-ink-2">{minToTime(a.start)}–{minToTime(a.start + a.duration)}</p>
                              <p className="truncate text-xs text-ink-2">{plan ? `Plano: ${plan.goal}` : 'Sem plano ativo'}</p>
                              <p className="truncate text-xs text-ink-3">{proName(a.proId)}</p>
                            </div>
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <NewApptSheet open={creating} onClose={() => setCreating(false)} defaultDate={today} defaultPro="" defaultType="" />
    </div>
  )
}
