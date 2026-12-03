import { useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  CalendarCheck,
  CalendarClock,
  CalendarX2,
  CheckCircle2,
  CircleAlert,
  ClipboardCheck,
  Info,
  PackageSearch,
  Pill,
  ShieldAlert,
  UserRoundCheck,
  Users,
} from 'lucide-react'
import {
  Alert,
  Badge,
  Card,
  DemoTag,
  EmptyState,
  ErrorState,
  IconButton,
  NoPermission,
  PageHeader,
  ProgressBar,
  SectionTitle,
  SegmentedControl,
  SkeletonList,
  TextInput,
  Tooltip,
  TONE,
  type Tone,
} from '@/components/ui'
import { addDays, dateKey } from '@/data/agenda'
import { atendimentosOf } from '@/data/atendimentos'
import { PATIENTS } from '@/data/patients'
import { useLoadState } from '@/hooks/useLoadState'
import { formatDate, plural } from '@/lib/format'
import { useSession } from '@/state/session'
import { useSupplyLoad } from '@/state/store'
import { useCollection } from '@/state/store'

type Period = '7d' | '30d' | '90d' | 'custom'

const PERIOD_OPTIONS: { value: Period; label: string }[] = [
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: '90d', label: '90 dias' },
  { value: 'custom', label: 'Personalizado' },
]

const toneIcon: Record<Tone, string> = Object.fromEntries(Object.entries(TONE).map(([tone, value]) => [tone, `${value.soft} ${value.ink}`])) as Record<Tone, string>

function Metric({
  label,
  value,
  hint,
  icon,
  tone = 'petrol',
}: {
  label: string
  value: ReactNode
  hint?: string
  icon: ReactNode
  tone?: Tone
}) {
  return (
    <Card className="relative min-w-0 overflow-hidden">
      <div className="flex items-start gap-3">
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-[var(--r-md)] [&>svg]:size-5 ${toneIcon[tone]}`} aria-hidden>
          {icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink-2">{label}</p>
          <p className="font-display text-3xl font-extrabold leading-none tracking-tight text-ink tabular-nums">{value}</p>
          {hint && <p className="mt-1 text-sm text-ink-3">{hint}</p>}
        </div>
      </div>
    </Card>
  )
}

function SectionInfo({ label, explanation }: { label: string; explanation: string }) {
  return (
    <Tooltip label={explanation}>
      <IconButton label={`Como são calculados os indicadores de ${label}`} className="size-9 min-h-0 text-ink-3">
        <Info className="size-4" aria-hidden />
      </IconButton>
    </Tooltip>
  )
}

function Distribution({
  label,
  value,
  total,
  tone,
  icon,
}: {
  label: string
  value: number
  total: number
  tone: Tone
  icon: ReactNode
}) {
  const percentage = total ? (value / total) * 100 : 0
  return (
    <div className="rounded-[var(--r-md)] bg-surface-2 p-3">
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
          <span className={TONE[tone].ink} aria-hidden>{icon}</span>
          {label}
        </span>
        <strong className="font-display text-xl text-ink tabular-nums">{value}</strong>
      </div>
      <ProgressBar value={percentage} label={`${label}: ${value} de ${total}`} tone={tone} />
    </div>
  )
}

export default function DashboardIndicadores() {
  const { can } = useSession()
  const [period, setPeriod] = useState<Period>('30d')
  const today = new Date()
  const [from, setFrom] = useState(dateKey(addDays(today, -29)))
  const [to, setTo] = useState(dateKey(today))
  const { status, retry } = useLoadState(`dashboard-indicadores:${period}:${from}:${to}`)

  // Dados do Grupo 2 vêm da API; módulos sem permissão ficam vazios.
  useSupplyLoad('farmacia', 'estoque', 'temperatura')
  const [stockItems] = useCollection('stockItems')
  const [visits] = useCollection('visits')
  const [movements] = useCollection('movements')
  const [administrations] = useCollection('administrations')
  const [inventories] = useCollection('inventories')
  const [occurrences] = useCollection('occurrences')
  const [tempAlerts] = useCollection('tempAlerts')

  const range = useMemo(() => {
    const end = dateKey(today)
    if (period === '7d') return { from: dateKey(addDays(today, -6)), to: end }
    if (period === '30d') return { from: dateKey(addDays(today, -29)), to: end }
    if (period === '90d') return { from: dateKey(addDays(today, -89)), to: end }
    return { from, to }
  }, [period, from, to]) // eslint-disable-line react-hooks/exhaustive-deps

  const periodError = period === 'custom' && (!from || !to || from > to) ? 'A data final deve ser igual ou posterior à data inicial.' : undefined
  const inRange = (value: string) => value.slice(0, 10) >= range.from && value.slice(0, 10) <= range.to

  const appointments = useMemo(() => PATIENTS.flatMap((patient) => atendimentosOf(patient.id)), [])
  const filteredAppointments = appointments.filter((item) => inRange(item.date))
  const filteredMovements = movements.filter((item) => inRange(item.at))
  const filteredAdministrations = administrations.filter((item) => inRange(item.scheduledAt))
  const filteredInventories = inventories.filter((item) => inRange(item.closedAt ?? item.startedAt))
  const filteredVisits = visits.filter((item) => inRange(item.date))
  const filteredOccurrences = occurrences.filter((item) => inRange(item.at))
  const filteredTempAlerts = tempAlerts.filter((item) => inRange(item.at))

  const appointmentCounts = {
    previsto: filteredAppointments.filter((item) => item.status === 'agendado' || item.status === 'reagendado').length,
    realizado: filteredAppointments.filter((item) => item.status === 'realizado').length,
    cancelado: filteredAppointments.filter((item) => item.status === 'cancelado').length,
    pendente: filteredAppointments.filter((item) => item.status === 'nao_realizado').length,
  }
  const appointmentTotal = Object.values(appointmentCounts).reduce((sum, value) => sum + value, 0)

  const medicationItems = stockItems.filter((item) => item.active && item.kind === 'medicamento')
  const quantityOf = (item: (typeof stockItems)[number]) => item.lots.reduce((sum, lot) => sum + lot.qty, 0)
  const lowStock = stockItems.filter((item) => item.active && quantityOf(item) < item.minQty)
  const medicationCritical = medicationItems.filter((item) => {
    const hasExpiredStock = item.lots.some((lot) => lot.qty > 0 && lot.expiry < dateKey(today))
    return quantityOf(item) === 0 || hasExpiredStock || ((item.controlled || item.coldChain) && quantityOf(item) < item.minQty)
  })
  const medicationPending = filteredAdministrations.filter((item) => item.status !== 'administrada')
  const medicationConsumption = filteredMovements
    .filter((item) => item.type === 'saida' && medicationItems.some((medication) => medication.id === item.itemId))
    .reduce((sum, item) => sum + Math.abs(item.delta), 0)
  const entries = filteredMovements.filter((item) => item.type === 'entrada').reduce((sum, item) => sum + Math.abs(item.delta), 0)
  const exits = filteredMovements.filter((item) => item.type === 'saida' || item.type === 'descarte').reduce((sum, item) => sum + Math.abs(item.delta), 0)
  const inventoryDivergences = filteredInventories.reduce(
    (sum, inventory) => sum + inventory.lines.filter((line) => line.countedQty !== null && line.countedQty !== line.systemQty).length,
    0,
  )

  const visitCounts = {
    agendada: filteredVisits.filter((item) => item.status === 'agendada').length,
    realizada: filteredVisits.filter((item) => item.status === 'realizada').length,
    cancelada: filteredVisits.filter((item) => item.status === 'cancelada').length,
    presente: visits.filter((item) => item.status === 'presente' && item.date === dateKey(today)).length,
  }
  const visitTotal = filteredVisits.length

  const attentionOccurrences = occurrences.filter((item) => item.status !== 'encerrada' && item.priority === 'atencao')
  const periodOccurrences = filteredOccurrences.filter((item) => item.status !== 'encerrada')
  const openTemperatureAlerts = tempAlerts.filter((item) => item.status !== 'resolvido')
  const patientAlerts = PATIENTS.reduce((sum, patient) => sum + patient.alerts.length, 0)
  const attentionTotal = attentionOccurrences.length + openTemperatureAlerts.length + medicationPending.length + lowStock.length

  const periodHasResults =
    filteredAppointments.length + filteredMovements.length + filteredAdministrations.length + filteredInventories.length + filteredVisits.length + filteredOccurrences.length + filteredTempAlerts.length > 0
  const hasSourceData = PATIENTS.length + stockItems.length + appointments.length + visits.length > 0
  const rangeLabel = `${formatDate(`${range.from}T12:00:00`)} a ${formatDate(`${range.to}T12:00:00`)}`

  if (!can('modulo.dashboard')) return <NoPermission what="o Dashboard e Indicadores" />

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader
        title="Dashboard e Indicadores"
        description="Visão gerencial dos principais dados assistenciais e operacionais da instituição."
        actions={<DemoTag />}
      />

      <Card>
        <SectionTitle
          title="Período de análise"
          description="O filtro atualiza os indicadores históricos. Estoque atual, idosos ativos e alertas abertos representam a situação de agora."
          icon={<CalendarClock />}
          action={<Badge tone="neutral">{rangeLabel}</Badge>}
        />
        <SegmentedControl label="Selecionar período dos indicadores" value={period} onChange={setPeriod} options={PERIOD_OPTIONS} />
        {period === 'custom' && (
          <div className="mt-4 grid max-w-xl gap-3 sm:grid-cols-2">
            <TextInput label="De" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            <TextInput label="Até" type="date" value={to} min={from} error={periodError} onChange={(event) => setTo(event.target.value)} />
          </div>
        )}
      </Card>

      {status === 'loading' ? (
        <SkeletonList count={5} lines={3} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : periodError ? (
        <Alert tone="warn" title="Revise o período">{periodError}</Alert>
      ) : !hasSourceData ? (
        <EmptyState title="Sem dados para exibir" description="Ainda não há registros disponíveis para calcular os indicadores gerenciais." />
      ) : (
        <>
          <section aria-labelledby="resumo-gerencial">
            <SectionTitle title="Resumo gerencial" description="Situação atual e pontos que exigem acompanhamento." />
            <div id="resumo-gerencial" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <Metric
                label="Idosos ativos"
                value={PATIENTS.length}
                hint={`${PATIENTS.filter((patient) => patient.status === 'hospital').length} em internação hospitalar`}
                icon={<Users />}
              />
              <Metric
                label="Pendências de medicação"
                value={medicationPending.length}
                hint={`no período de ${rangeLabel}`}
                icon={<Pill />}
                tone={medicationPending.length ? 'warn' : 'ok'}
              />
              <Metric
                label="Itens abaixo do mínimo"
                value={lowStock.length}
                hint="posição atual do estoque"
                icon={<Boxes />}
                tone={lowStock.length ? 'orange' : 'ok'}
              />
              <Metric
                label="Alertas que exigem atenção"
                value={attentionTotal}
                hint="situação atual consolidada"
                icon={<ShieldAlert />}
                tone={attentionTotal ? 'danger' : 'ok'}
              />
            </div>
          </section>

          {!periodHasResults && (
            <EmptyState
              compact
              icon={<PackageSearch />}
              title="Sem resultados no período"
              description="Não foram encontrados atendimentos, movimentações, visitas, inventários ou alertas nas datas selecionadas. Os indicadores de situação atual continuam visíveis."
            />
          )}

          <div className="grid gap-5 xl:grid-cols-2">
            <Card>
              <SectionTitle
                title="Atendimentos"
                description={`${plural(appointmentTotal, 'registro', 'registros')} no período selecionado.`}
                icon={<CalendarCheck />}
                action={<SectionInfo label="Atendimentos" explanation="Previsto inclui agendados e reagendados. Pendente corresponde a atendimentos marcados como não realizados. Todos os valores respeitam o período selecionado." />}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Distribution label="Previstos" value={appointmentCounts.previsto} total={appointmentTotal} tone="petrol" icon={<CalendarClock className="size-4" />} />
                <Distribution label="Realizados" value={appointmentCounts.realizado} total={appointmentTotal} tone="ok" icon={<CheckCircle2 className="size-4" />} />
                <Distribution label="Cancelados" value={appointmentCounts.cancelado} total={appointmentTotal} tone="neutral" icon={<CalendarX2 className="size-4" />} />
                <Distribution label="Pendentes" value={appointmentCounts.pendente} total={appointmentTotal} tone="warn" icon={<CircleAlert className="size-4" />} />
              </div>
            </Card>

            <Card>
              <SectionTitle
                title="Medicamentos"
                description="Administração, consumo e condições críticas."
                icon={<Pill />}
                action={<SectionInfo label="Medicamentos" explanation="Pendências são administrações não concluídas no período; consumo soma as saídas de medicamentos; críticos incluem itens sem saldo, vencidos ou controlados/refrigerados abaixo do mínimo." />}
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <Metric
                  label="Pendências"
                  value={medicationPending.length}
                  icon={<CircleAlert />}
                  tone="warn"
                />
                <Metric
                  label="Consumo"
                  value={medicationConsumption}
                  hint="unidades"
                  icon={<ArrowUpFromLine />}
                  tone="teal"
                />
                <Metric
                  label="Críticos"
                  value={medicationCritical.length}
                  icon={<AlertTriangle />}
                  tone="danger"
                />
              </div>
            </Card>

            <Card>
              <SectionTitle
                title="Estoque"
                description="Posição atual e movimentações do período."
                icon={<Boxes />}
                action={<SectionInfo label="Estoque" explanation="Abaixo do mínimo usa o saldo atual; entradas, saídas e descartes respeitam o período; divergências comparam a contagem física ao saldo do sistema nos inventários concluídos." />}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Metric label="Abaixo do mínimo" value={lowStock.length} icon={<AlertTriangle />} tone="orange" />
                <Metric label="Entradas" value={entries} hint="unidades" icon={<ArrowDownToLine />} tone="ok" />
                <Metric label="Saídas" value={exits} hint="unidades" icon={<ArrowUpFromLine />} tone="teal" />
                <Metric label="Divergências" value={inventoryDivergences} icon={<ClipboardCheck />} tone={inventoryDivergences ? 'warn' : 'ok'} />
              </div>
            </Card>

            <Card>
              <SectionTitle
                title="Visitas"
                description={`${plural(visitTotal, 'visita', 'visitas')} no período.`}
                icon={<UserRoundCheck />}
                action={
                  <>
                    <DemoTag />
                    <SectionInfo label="Visitas" explanation="Agendadas, realizadas e canceladas respeitam o período selecionado. Presentes agora considera somente as visitas com entrada registrada e sem saída na data atual." />
                  </>
                }
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Distribution label="Agendadas" value={visitCounts.agendada} total={visitTotal} tone="petrol" icon={<CalendarClock className="size-4" />} />
                <Distribution label="Realizadas" value={visitCounts.realizada} total={visitTotal} tone="ok" icon={<CheckCircle2 className="size-4" />} />
                <Distribution label="Canceladas" value={visitCounts.cancelada} total={visitTotal} tone="neutral" icon={<CalendarX2 className="size-4" />} />
                <Distribution label="Presentes agora" value={visitCounts.presente} total={Math.max(visitCounts.presente, 1)} tone="teal" icon={<UserRoundCheck className="size-4" />} />
              </div>
            </Card>
          </div>

          <Card>
            <SectionTitle
              title="Alertas e ocorrências"
              description="Consolidação dos registros que podem demandar acompanhamento da gestão."
              icon={<ShieldAlert />}
              action={<SectionInfo label="Alertas e ocorrências" explanation="Reúne ocorrências abertas, alertas de temperatura não resolvidos, alertas assistenciais dos cadastros e registros de ocorrências ou temperatura dentro do período." />}
            />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Metric
                label="Ocorrências abertas"
                value={periodOccurrences.length}
                hint={`${attentionOccurrences.length} prioritária(s) agora`}
                icon={<CircleAlert />}
                tone={attentionOccurrences.length ? 'danger' : 'warn'}
              />
              <Metric
                label="Alertas de temperatura"
                value={openTemperatureAlerts.length}
                hint="abertos ou reconhecidos"
                icon={<AlertTriangle />}
                tone={openTemperatureAlerts.length ? 'danger' : 'ok'}
              />
              <Metric
                label="Alertas assistenciais"
                value={patientAlerts}
                hint="nos cadastros dos idosos"
                icon={<ShieldAlert />}
                tone="orange"
              />
              <Metric
                label="Alertas no período"
                value={filteredTempAlerts.length + filteredOccurrences.length}
                hint={rangeLabel}
                icon={<ClipboardCheck />}
                tone="petrol"
              />
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
