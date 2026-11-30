import { useMemo, useState } from 'react'
import { CalendarCheck, ChevronLeft, ChevronRight, Clock, HandHeart, History, SearchX } from 'lucide-react'
import { Avatar, Badge, Button, EmptyState, ErrorState, IconButton, PageHeader, SkeletonList, Tabs } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { CARE_LABEL, PROFESSIONALS, addDays, dateKey, fmtDM, historyOf, isOpen, mondayOf, minToTime, parseKey, type Appt, type CareService } from '@/data/agenda'
import { cx, plural } from '@/lib/format'
import { RegisterModal } from './ApptSheets'
import { StatusBadge, WEEKDAYS_SHORT, useAgenda } from './shared'

type Filter = 'todos' | CareService

const proOf = (id: string) => PROFESSIONALS.find((p) => p.id === id)
const performer = (a: Appt) => [...historyOf(a)].reverse().find((h) => h.kind === 'realizado')?.by ?? proOf(a.proId)?.name ?? '—'

export default function CuidadosPessoais() {
  const { appts, types } = useAgenda()
  const { status, retry } = useLoadState('agenda:cuidados')
  const [filter, setFilter] = useState<Filter>('todos')
  const [week, setWeek] = useState(() => dateKey(mondayOf(new Date())))
  const [sel, setSel] = useState('Helena Barbosa')
  const [reg, setReg] = useState<Appt | null>(null)

  const today = dateKey(new Date())
  const monday = parseKey(week)
  const days = Array.from({ length: 5 }, (_, i) => addDays(monday, i))
  const care = useMemo(() => appts.filter((a) => a.typeId === 't-cuidado' && a.service && a.status !== 'cancelado'), [appts])
  const shown = care.filter((a) => filter === 'todos' || a.service === filter)
  const weekKeys = new Set(days.map(dateKey))
  const weekCount = shown.filter((a) => weekKeys.has(a.date)).length
  const type = types.find((t) => t.id === 't-cuidado')
  const history = care.filter((a) => a.patient === sel && a.status === 'realizado').sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
  const rangeLabel = `${fmtDM(dateKey(days[0]))} a ${fmtDM(dateKey(days[4]))}`

  return (
    <div className="min-w-0">
      <PageHeader title="Cuidados pessoais" description="Cabelo, barba e unhas dos idosos, com profissionais e voluntários." />

      <Tabs
        variant="pills"
        label="Serviço"
        active={filter}
        onChange={(id) => setFilter(id as Filter)}
        items={[{ id: 'todos', label: 'Todos' }, ...(Object.keys(CARE_LABEL) as CareService[]).map((s) => ({ id: s, label: CARE_LABEL[s] }))]}
        className="mb-4"
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setWeek(dateKey(mondayOf(new Date())))} disabled={week === dateKey(mondayOf(new Date()))}>Esta semana</Button>
        <IconButton label="Semana anterior" onClick={() => setWeek(dateKey(addDays(monday, -7)))}><ChevronLeft className="size-5" /></IconButton>
        <IconButton label="Próxima semana" onClick={() => setWeek(dateKey(addDays(monday, 7)))}><ChevronRight className="size-5" /></IconButton>
        <h2 className="font-display text-lg font-bold text-ink">Semana de {rangeLabel}</h2>
        <Badge tone="teal">{plural(weekCount, 'atendimento', 'atendimentos')}</Badge>
      </div>

      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-4">
            {weekCount === 0 && <EmptyState icon={<SearchX />} title="Nenhum atendimento nesta semana" description="Troque o serviço ou navegue para outra semana." />}
            {days.map((day, i) => {
              const key = dateKey(day)
              const list = shown.filter((a) => a.date === key).sort((a, b) => a.start - b.start)
              if (weekCount > 0 && list.length === 0) return null
              return (
                <section key={key} aria-label={`${WEEKDAYS_SHORT[i]} ${fmtDM(key)}`}>
                  <h3 className={cx('mb-2 flex items-center gap-2 font-display font-bold capitalize', key === today ? 'text-primary' : 'text-ink')}>
                    {WEEKDAYS_SHORT[i]}, {fmtDM(key)}
                    {key === today && <Badge tone="petrol">Hoje</Badge>}
                  </h3>
                  <ul className="grid gap-3 md:grid-cols-2">
                    {list.map((a) => {
                      const p = proOf(a.proId)
                      const volunteer = p?.role.includes('voluntári')
                      return (
                        <li key={a.id} data-surface className={cx('rounded-[var(--r-lg)] border bg-surface p-4 shadow-1', a.patient === sel ? 'border-primary' : 'border-line')}>
                          <div className="flex items-start gap-3">
                            <Avatar name={a.patient} />
                            <div className="min-w-0 flex-1">
                              <button type="button" onClick={() => setSel(a.patient)} className="text-left font-bold text-ink hover:underline">{a.patient}</button>
                              <p className="text-sm font-semibold text-ink-2">{CARE_LABEL[a.service!]}</p>
                              <p className="text-sm text-ink-3">{p?.name} · {volunteer ? 'Voluntária' : 'Profissional'}</p>
                            </div>
                            <StatusBadge status={a.status} />
                          </div>
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-2"><Clock className="size-4" aria-hidden />{minToTime(a.start)}–{minToTime(a.start + a.duration)}</span>
                            <Button variant={isOpen(a) ? 'primary' : 'secondary'} leftIcon={<CalendarCheck className="size-5" />} disabled={!isOpen(a)} onClick={() => { setSel(a.patient); setReg(a) }}>
                              Registrar realização
                            </Button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
          </div>

          <aside data-surface aria-label="Histórico de realização" className="rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 xl:sticky xl:top-[calc(var(--header-h)+1rem)]">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink"><History className="size-5 text-primary" aria-hidden />Histórico de realização</h2>
            <div className="mt-3 flex items-center gap-3">
              <Avatar name={sel} />
              <div>
                <p className="font-bold text-ink">{sel}</p>
                <p className="text-sm text-ink-3">{plural(history.length, 'serviço realizado', 'serviços realizados')}</p>
              </div>
            </div>
            {history.length === 0 ? (
              <div className="mt-4"><EmptyState compact icon={<HandHeart />} title="Nada realizado ainda" description="Os serviços registrados aparecem aqui." /></div>
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {history.map((a) => (
                  <li key={a.id} className="py-2.5 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{CARE_LABEL[a.service!]}</span>
                      <span className="text-sm font-semibold tabular-nums text-ink-2">{fmtDM(a.date)}</span>
                    </div>
                    <p className="text-sm text-ink-3">Realizado por {performer(a)}</p>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}

      {reg && type && <RegisterModal appt={reg} type={type} onClose={() => setReg(null)} />}
    </div>
  )
}
