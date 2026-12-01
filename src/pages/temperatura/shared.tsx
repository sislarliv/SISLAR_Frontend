import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { Area, AreaChart, CartesianGrid, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, CheckCircle2, Clock, Thermometer, WifiOff, Wifi, BatteryWarning } from 'lucide-react'
import { Alert, Badge, Button, SegmentedControl, SelectInput, Sheet, TextInput, Textarea, useToast } from '@/components/ui'
import { useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { formatDateTime, formatShortDate, formatTime, nowTimeInput, toISO, todayInput } from '@/lib/format'
import { fmtC, inRange, lastReading } from '@/lib/supply'
import type { Equipment, Sensor, TempReading } from '@/lib/supply-types'

export type Period = '24h' | '7d' | '30d'
export const PERIOD_HOURS: Record<Period, number> = { '24h': 24, '7d': 168, '30d': 720 }

export type ViewState = 'ok' | 'fora' | 'sem_leitura' | 'atrasada'

export function equipView(e: Equipment, readings: TempReading[], sensors: Sensor[]): ViewState {
  const r = lastReading(readings, e.id)
  if (!r) return 'sem_leitura'
  if (!inRange(r.valueC, e)) return 'fora'
  const sensor = e.sensorId ? sensors.find((s) => s.id === e.sensorId && s.active) : undefined
  const limitH = sensor ? Math.max(1, (sensor.intervalMin * 2) / 60) : 24
  return Date.now() - +new Date(r.at) > limitH * 3600 * 1000 ? 'atrasada' : 'ok'
}

export function StatusBadge({ state }: { state: ViewState }) {
  if (state === 'ok') return <Badge tone="ok" icon={<CheckCircle2 />}>Dentro da faixa</Badge>
  if (state === 'fora') return <Badge tone="danger" icon={<AlertTriangle />}>Fora da faixa</Badge>
  if (state === 'atrasada') return <Badge tone="warn" icon={<Clock />}>Leitura atrasada</Badge>
  return <Badge tone="neutral" icon={<Thermometer />}>Sem leitura</Badge>
}

export type SensorState = 'online' | 'atrasado' | 'offline' | 'inativo'
export function sensorState(s: Sensor): SensorState {
  if (!s.active) return 'inativo'
  if (!s.lastSeenAt) return 'offline'
  const age = Date.now() - +new Date(s.lastSeenAt)
  const iv = s.intervalMin * 60 * 1000
  return age <= iv * 2 ? 'online' : age <= iv * 6 ? 'atrasado' : 'offline'
}
export function SensorBadge({ state }: { state: SensorState }) {
  if (state === 'online') return <Badge tone="ok" icon={<Wifi />}>Online</Badge>
  if (state === 'atrasado') return <Badge tone="warn" icon={<Clock />}>Atrasado</Badge>
  if (state === 'offline') return <Badge tone="warn" icon={<WifiOff />}>Offline</Badge>
  return <Badge tone="neutral" icon={<WifiOff />}>Desativado</Badge>
}
export const BatteryText = ({ value }: { value?: number }) =>
  value === undefined ? <span>Não informada</span> : (
    <span className="inline-flex items-center gap-1">
      {value <= 20 && <BatteryWarning className="size-4 text-warn-ink" aria-hidden />}
      {value}%{value <= 20 && <strong className="text-warn-ink"> (baixa)</strong>}
    </span>
  )

export const SOURCE_LABEL: Record<TempReading['source'], string> = { manual: 'Manual', sensor: 'Sensor', importacao: 'Importação' }

export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  return (
    <SegmentedControl
      label="Período do gráfico"
      value={value}
      onChange={onChange}
      options={[
        { value: '24h', label: '24 horas' },
        { value: '7d', label: '7 dias' },
        { value: '30d', label: '30 dias' },
      ]}
    />
  )
}

export function TempChart({ equipment, readings, period }: { equipment: Equipment; readings: TempReading[]; period: Period }) {
  const gid = useId().replace(/:/g, '')
  const data = useMemo(() => {
    const from = Date.now() - PERIOD_HOURS[period] * 3600 * 1000
    return readings
      .filter((r) => r.equipmentId === equipment.id && +new Date(r.at) >= from)
      .map((r) => ({ t: +new Date(r.at), v: r.valueC }))
      .sort((a, b) => a.t - b.t)
  }, [readings, equipment.id, period])

  if (data.length === 0) {
    return <p className="rounded-[var(--r-md)] bg-surface-2 p-4 text-center text-sm text-ink-2">Sem leituras neste período.</p>
  }
  const vals = data.map((d) => d.v)
  const lo = Math.floor(Math.min(equipment.minC, ...vals) - 2)
  const hi = Math.ceil(Math.max(equipment.maxC, ...vals) + 2)
  const fmtTick = (t: number) => (period === '24h' ? formatTime(new Date(t)) : formatShortDate(new Date(t)))
  return (
    <figure>
      <div className="h-56 w-full min-w-0 sm:h-64" role="img" aria-label={`Gráfico de temperatura de ${equipment.name}: ${data.length} leituras, faixa permitida de ${fmtC(equipment.minC)} a ${fmtC(equipment.maxC)}.`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
            <defs>
              <linearGradient id={`g-${gid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />
            <ReferenceArea y1={equipment.minC} y2={equipment.maxC} fill="var(--ok)" fillOpacity={0.07} />
            <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={fmtTick} tick={{ fontSize: 12, fill: 'var(--ink-2)' }} tickCount={5} minTickGap={24} />
            <YAxis domain={[lo, hi]} tick={{ fontSize: 12, fill: 'var(--ink-2)' }} width={44} tickFormatter={(v: number) => `${v}°`} />
            <ReferenceLine y={equipment.minC} stroke="var(--warn-ink)" strokeDasharray="5 4" label={{ value: `mín ${equipment.minC}°`, position: 'insideBottomRight', fontSize: 11, fill: 'var(--warn-ink)' }} />
            <ReferenceLine y={equipment.maxC} stroke="var(--warn-ink)" strokeDasharray="5 4" label={{ value: `máx ${equipment.maxC}°`, position: 'insideTopRight', fontSize: 11, fill: 'var(--warn-ink)' }} />
            <RTooltip
              labelFormatter={(t) => formatDateTime(new Date(Number(t)))}
              formatter={(v) => [fmtC(Number(v)), 'Temperatura']}
              contentStyle={{ borderRadius: 12, border: '1px solid var(--line)', background: 'var(--surface)', color: 'var(--ink)' }}
            />
            <Area type="monotone" dataKey="v" stroke="var(--primary)" strokeWidth={2.5} fill={`url(#g-${gid})`} dot={{ r: 3, fill: 'var(--primary)' }} activeDot={{ r: 5 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-1 text-xs text-ink-3">Faixa permitida: {fmtC(equipment.minC)} a {fmtC(equipment.maxC)} (área verde e linhas tracejadas).</figcaption>
    </figure>
  )
}

export function parseTemp(v: string): number | null {
  const t = v.trim().replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null
  return Number(t)
}

export function ReadingSheet({ open, onClose, equipment, fixedEquipmentId }: { open: boolean; onClose: () => void; equipment: Equipment[]; fixedEquipmentId?: string }) {
  const { user } = useSession()
  const { recordReading } = useSupply()
  const toast = useToast()
  const [eqId, setEqId] = useState('')
  const [value, setValue] = useState('')
  const [date, setDate] = useState(todayInput())
  const [time, setTime] = useState(nowTimeInput())
  const [note, setNote] = useState('')
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [formErr, setFormErr] = useState('')

  useEffect(() => {
    if (open) {
      setEqId(fixedEquipmentId ?? '')
      setValue('')
      setDate(todayInput())
      setTime(nowTimeInput())
      setNote('')
      setErrs({})
      setFormErr('')
    }
  }, [open, fixedEquipmentId])

  const eq = equipment.find((e) => e.id === eqId)
  const num = parseTemp(value)
  const out = !!eq && num !== null && !inRange(num, eq)

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const e: Record<string, string> = {}
    if (!eq) e.eq = 'Selecione o equipamento.'
    if (num === null) e.value = 'Informe a temperatura em graus (ex.: 4,8 ou -18).'
    else if (num < -60 || num > 80) e.value = 'Use um valor entre -60 e 80 °C. Confira o termômetro.'
    if (!date) e.date = 'Informe a data.'
    if (!time) e.time = 'Informe a hora.'
    if (date && time && +new Date(toISO(date, time)) > Date.now() + 60000) e.time = 'A data/hora não pode estar no futuro.'
    if (out && note.trim().length < 5) e.note = 'Leitura fora da faixa: descreva a observação (mín. 5 caracteres).'
    setErrs(e)
    setFormErr('')
    if (Object.keys(e).length || !eq || num === null) return
    const r = await recordReading({ equipmentId: eq.id, valueC: num, at: toISO(date, time), source: 'manual', byId: user?.id, note })
    if (!r.ok) {
      setFormErr(r.error)
      return
    }
    if (r.outOfRange) toast.warn('Leitura registrada fora da faixa', r.alertId ? 'Um alerta foi aberto para acompanhamento.' : 'Já existe um alerta em aberto para este equipamento.')
    else toast.success('Leitura registrada', `${eq.name}: ${fmtC(num)}.`)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} variant="drawer" title="Registrar leitura" description="Anote a temperatura exibida no termômetro do equipamento.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {formErr && <Alert tone="danger" title="Não foi possível registrar">{formErr}</Alert>}
        {!fixedEquipmentId && (
          <SelectInput label="Equipamento" required value={eqId} onChange={(e) => setEqId(e.target.value)} placeholder="Selecione" options={equipment.map((e) => ({ value: e.id, label: e.name }))} error={errs.eq} />
        )}
        {eq && <p className="text-sm text-ink-2">{eq.name}: faixa permitida de {fmtC(eq.minC)} a {fmtC(eq.maxC)}.</p>}
        <TextInput label="Temperatura" suffix="°C" required inputMode="decimal" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Ex.: 4,8" error={errs.value} data-autofocus />
        {out && <Alert tone="warn" title="Fora da faixa configurada">Esta leitura abrirá um alerta. Descreva a observação abaixo.</Alert>}
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
          <TextInput label="Data" type="date" required value={date} max={todayInput()} onChange={(e) => setDate(e.target.value)} error={errs.date} />
          <TextInput label="Hora" type="time" required value={time} onChange={(e) => setTime(e.target.value)} error={errs.time} />
        </div>
        <Textarea label="Observação" rows={3} required={out} value={note} onChange={(e) => setNote(e.target.value)} error={errs.note} hint="Ex.: porta aberta durante organização, equipamento acabou de ser reabastecido." />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button type="submit" leftIcon={<Thermometer className="size-5" />}>Registrar leitura</Button>
        </div>
      </form>
    </Sheet>
  )
}
