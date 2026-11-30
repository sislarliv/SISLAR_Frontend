import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Pill, Plus, SearchX } from 'lucide-react'
import { Alert, Badge, Button, Disclosure, EmptyState, ErrorState, IconButton, PageHeader, SegmentedControl, SelectInput, SkeletonList, TextInput } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { PATIENT_ROOMS, PROFESSIONALS, addDays, dateKey, minToTime, parseKey, timeToMin } from '@/data/agenda'
import { plural } from '@/lib/format'
import { ApptDrawer, NewApptSheet } from './ApptSheets'
import { StatusBadge, WEEKDAYS_LONG, MONTHS, useAgenda } from './shared'

type Win = 'todas' | 'manha' | 'tarde' | 'custom'
const WINDOWS = [
  { id: 'manha', label: 'Manhã', from: 8 * 60, to: 12 * 60 },
  { id: 'tarde', label: 'Tarde', from: 13 * 60, to: 17 * 60 },
] as const
const hh = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`

export default function AgendaFarmacia() {
  const { appts, types } = useAgenda()
  const { status, retry } = useLoadState('agenda:farmacia')
  const farm = types.find((t) => t.id === 't-farmacia')
  const [day, setDay] = useState(() => dateKey(new Date()))
  const [pro, setPro] = useState('')
  const [win, setWin] = useState<Win>('todas')
  const [cFrom, setCFrom] = useState('10:00')
  const [cTo, setCTo] = useState('15:00')
  const [openId, setOpenId] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)

  const today = dateKey(new Date())
  const d = parseKey(day)
  const customErr = win === 'custom' && cFrom >= cTo ? 'O horário final deve ser depois do inicial.' : undefined
  const pharmacists = useMemo(() => {
    const ids = new Set(appts.filter((a) => a.typeId === 't-farmacia').map((a) => a.proId))
    return PROFESSIONALS.filter((p) => ids.has(p.id))
  }, [appts])

  const dayList = useMemo(
    () => appts.filter((a) => a.typeId === 't-farmacia' && a.date === day && a.status !== 'cancelado' && (!pro || a.proId === pro)).sort((a, b) => a.start - b.start),
    [appts, day, pro],
  )

  const blocks = useMemo(() => {
    const defs: { id: string; title: string; range: string; from: number; to: number }[] = []
    if (win === 'todas' || win === 'manha') defs.push({ id: 'manha', title: 'Manhã', range: '08h–12h', from: 480, to: 720 })
    if (win === 'todas' || win === 'tarde') defs.push({ id: 'tarde', title: 'Tarde', range: '13h–17h', from: 780, to: 1020 })
    if (win === 'custom' && !customErr) {
      const f = timeToMin(cFrom), t = timeToMin(cTo)
      defs.push({ id: 'custom', title: 'Personalizada', range: `${hh(f)}–${hh(t)}`, from: f, to: t })
    }
    const used = new Set<string>()
    const out = defs.map((w) => {
      const items = dayList.filter((a) => a.start >= w.from && a.start < w.to)
      items.forEach((a) => used.add(a.id))
      return { ...w, items }
    })
    if (win === 'todas') {
      const rest = dayList.filter((a) => !used.has(a.id))
      if (rest.length) out.push({ id: 'outros', title: 'Fora das janelas', range: 'demais horários', from: 0, to: 0, items: rest })
    }
    return out
  }, [dayList, win, cFrom, cTo, customErr])

  const total = blocks.reduce((n, b) => n + b.items.length, 0)
  const move = (n: number) => setDay(dateKey(addDays(d, n)))
  const label = `${WEEKDAYS_LONG[(d.getDay() + 6) % 7]}, ${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`

  return (
    <div className="min-w-0">
      <PageHeader
        title="Agenda da farmácia"
        description={`Atendimentos do tipo ${farm?.name ?? 'Farmácia'}, organizados por janela de atendimento.`}
        actions={<Button leftIcon={<Plus className="size-5" />} onClick={() => setCreating(true)}>Novo atendimento</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => setDay(today)} disabled={day === today}>Hoje</Button>
        <IconButton label="Dia anterior" onClick={() => move(-1)}><ChevronLeft className="size-5" /></IconButton>
        <IconButton label="Próximo dia" onClick={() => move(1)}><ChevronRight className="size-5" /></IconButton>
        <h2 className="font-display text-lg font-bold capitalize text-ink">{label}</h2>
      </div>

      <section data-surface aria-label="Filtros" className="mb-5 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
        <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SelectInput label="Responsável" value={pro} onChange={(e) => setPro(e.target.value)} placeholder="Todos os responsáveis" options={pharmacists.map((p) => ({ value: p.id, label: p.name }))} />
          <div className="sm:col-span-1 lg:col-span-2">
            <span className="mb-1.5 block font-semibold text-ink">Janela de atendimento</span>
            <SegmentedControl<Win>
              label="Janela de atendimento"
              value={win}
              onChange={setWin}
              options={[
                { value: 'todas', label: 'Todas' },
                { value: 'manha', label: 'Manhã 08h–12h' },
                { value: 'tarde', label: 'Tarde 13h–17h' },
                { value: 'custom', label: 'Personalizada' },
              ]}
            />
          </div>
          {win === 'custom' && (
            <>
              <TextInput label="Das" type="time" step={300} value={cFrom} onChange={(e) => setCFrom(e.target.value)} />
              <TextInput label="Até" type="time" step={300} value={cTo} onChange={(e) => setCTo(e.target.value)} error={customErr} />
            </>
          )}
        </div>
      </section>

      {status === 'loading' ? (
        <SkeletonList count={3} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : customErr ? (
        <Alert tone="warn" title="Revise a janela personalizada">{customErr}</Alert>
      ) : (
        <>
          <p className="mb-3 text-sm font-semibold text-ink-2" aria-live="polite">
            {plural(total, 'atendimento', 'atendimentos')} de farmácia neste dia
          </p>
          {total === 0 && (
            <EmptyState icon={<SearchX />} title="Nenhum atendimento nesta janela" description="Escolha outro dia, outro responsável ou outra janela." />
          )}
          {total > 0 && (
            <div className="space-y-3">
              {blocks.map((b) => (
                <Disclosure
                  key={`${b.id}-${day}-${pro}`}
                  defaultOpen={b.items.length > 0 && (b.id === 'manha' || win !== 'todas')}
                  icon={<Pill />}
                  title={`${b.title} · ${b.range}`}
                  summary={`Responsável: ${[...new Set(b.items.map((a) => PROFESSIONALS.find((p) => p.id === a.proId)?.name ?? '—'))].join(', ') || (pro ? PROFESSIONALS.find((p) => p.id === pro)?.name : 'sem atendimentos')}`}
                  badge={<Badge tone={b.items.length ? 'teal' : 'neutral'}>{plural(b.items.length, 'atendimento', 'atendimentos')}</Badge>}
                >
                  {b.items.length === 0 ? (
                    <p className="text-sm text-ink-3">Nenhum atendimento nesta janela.</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {b.items.map((a) => (
                        <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 first:pt-0 last:pb-0">
                          <span className="w-14 font-display font-bold tabular-nums text-ink">{minToTime(a.start)}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-ink">{a.patient}</span>
                            {PATIENT_ROOMS[a.patient] && <span className="block text-sm text-ink-3">{PATIENT_ROOMS[a.patient].room} · {PATIENT_ROOMS[a.patient].bed}</span>}
                          </span>
                          <StatusBadge status={a.status} />
                          <Button variant="ghost" onClick={() => setOpenId(a.id)}>Ver detalhe</Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Disclosure>
              ))}
            </div>
          )}
        </>
      )}

      <ApptDrawer apptId={openId} onClose={() => setOpenId(null)} conflictIds={new Set()} />
      <NewApptSheet open={creating} onClose={() => setCreating(false)} defaultDate={day} defaultPro="p-rita" />
    </div>
  )
}
