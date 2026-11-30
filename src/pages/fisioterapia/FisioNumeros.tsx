import { useMemo, useState } from 'react'
import { Activity, CalendarCheck, Users } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { Alert, Card, EmptyState, ErrorState, PageHeader, SectionTitle, SegmentedControl, SkeletonList, Stat, TextInput } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { addDays, dateKey, fmtDM, mondayOf, parseKey } from '@/data/agenda'
import { plural } from '@/lib/format'
import { useAgenda } from '@/pages/agenda/shared'
import { useFisio } from './shared'

type Period = 'semana' | 'mes' | 'custom'

export default function FisioNumeros() {
  const { appts } = useAgenda()
  const { plans } = useFisio()
  const { status, retry } = useLoadState('fisio:numeros')
  const now = new Date()
  const [period, setPeriod] = useState<Period>('semana')
  const [from, setFrom] = useState(dateKey(addDays(now, -29)))
  const [to, setTo] = useState(dateKey(now))

  const range = useMemo(() => {
    if (period === 'semana') { const m = mondayOf(now); return { a: dateKey(m), b: dateKey(addDays(m, 6)) } }
    if (period === 'mes') return { a: dateKey(new Date(now.getFullYear(), now.getMonth(), 1)), b: dateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)) }
    return { a: from, b: to }
  }, [period, from, to]) // eslint-disable-line react-hooks/exhaustive-deps
  const err = period === 'custom' && (!from || !to || from > to) ? 'A data final deve ser igual ou posterior à inicial.' : undefined

  const fisio = useMemo(() => appts.filter((a) => a.typeId === 't-fisio' && a.status !== 'cancelado'), [appts])
  const inRange = fisio.filter((a) => a.date >= range.a && a.date <= range.b)
  const planned = inRange.length
  const done = inRange.filter((a) => a.status === 'realizado').length
  const active = plans.filter((p) => !p.closed)
  const elders = new Set(active.map((p) => p.patient)).size

  const chart = useMemo(() => {
    const end = mondayOf(parseKey(range.b))
    return Array.from({ length: 8 }, (_, i) => {
      const m = addDays(end, (i - 7) * 7)
      const a = dateKey(m), b = dateKey(addDays(m, 6))
      const l = fisio.filter((x) => x.date >= a && x.date <= b)
      return { semana: fmtDM(a), Previstos: l.length, Realizados: l.filter((x) => x.status === 'realizado').length }
    })
  }, [fisio, range.b])
  const empty = chart.every((c) => c.Previstos === 0)
  const label = period === 'semana' ? 'nesta semana' : period === 'mes' ? 'neste mês' : `de ${fmtDM(range.a)} a ${fmtDM(range.b)}`

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader title="Fisioterapia em números" description="Visão geral dos planos e da execução dos atendimentos." />
      <div className="space-y-3">
        <SegmentedControl<Period> label="Período" value={period} onChange={setPeriod} options={[{ value: 'semana', label: 'Semana' }, { value: 'mes', label: 'Mês' }, { value: 'custom', label: 'Personalizado' }]} />
        {period === 'custom' && (
          <div className="grid max-w-xl gap-3 sm:grid-cols-2">
            <TextInput label="De" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <TextInput label="Até" type="date" value={to} min={from} error={err} onChange={(e) => setTo(e.target.value)} />
          </div>
        )}
      </div>

      {status === 'loading' ? (
        <SkeletonList count={3} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : err ? (
        <Alert tone="warn" title="Revise o período">{err}</Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Planos ativos" value={active.length} hint={`${plans.length - active.length} encerrado(s)`} icon={<Activity />} />
            <Stat label="Idosos em fisioterapia" value={elders} hint="com plano ativo" icon={<Users />} tone="teal" />
            <Stat label={`Atendimentos previstos ${label}`} value={planned} icon={<CalendarCheck />} tone="orange" />
            <Stat label={`Atendimentos realizados ${label}`} value={done} hint={planned ? `${Math.round((done / planned) * 100)}% dos previstos` : 'Sem atendimentos previstos'} icon={<CalendarCheck />} tone="ok" />
          </div>
          <Card>
            <SectionTitle title="Previstos x realizados" description="Últimas 8 semanas até o fim do período escolhido. Cancelados não entram na conta." />
            {empty ? (
              <div className="mt-4"><EmptyState compact title="Sem atendimentos nas últimas 8 semanas" description="Escolha outro período." /></div>
            ) : (
              <div className="mt-4 h-72" role="img" aria-label={`Gráfico de barras por semana. ${chart.map((c) => `${c.semana}: ${plural(c.Previstos, 'previsto', 'previstos')}, ${plural(c.Realizados, 'realizado', 'realizados')}`).join('; ')}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="semana" tick={{ fontSize: 12, fill: 'var(--ink-2)' }} stroke="var(--line-strong)" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--ink-2)' }} stroke="var(--line-strong)" />
                    <RTooltip cursor={{ fill: 'var(--primary-soft)' }} />
                    <Legend />
                    <Bar dataKey="Previstos" fill="var(--primary)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                    <Bar dataKey="Realizados" fill="var(--teal)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
