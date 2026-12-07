import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, CheckCircle2, Circle, ClipboardPlus, ChevronRight } from 'lucide-react'
import { Alert, Button, Card, EmptyState, ErrorState, SkeletonList } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { useSupplyLoad } from '@/state/store'
import { REQUIRED_SLOTS, fmtC, lastReading, slotDone } from '@/lib/supply'
import { formatDateTime, relativeTime } from '@/lib/format'
import { PeriodPicker, ReadingSheet, StatusBadge, TempChart, equipView, type Period } from './shared'

export default function Painel() {
  const { status, retry } = useSupplyLoad('temperatura')
  const [equipment] = useCollection('equipment')
  const [readings] = useCollection('readings')
  const [alerts] = useCollection('tempAlerts')
  const [sensors] = useCollection('sensors')
  const can = useCan()
  const [period, setPeriod] = useState<Period>('24h')
  const [sheet, setSheet] = useState<string | null | undefined>(undefined)

  const active = useMemo(() => equipment.filter((e) => e.active), [equipment])
  const open = alerts.filter((a) => a.status === 'aberto')
  const ack = alerts.filter((a) => a.status === 'reconhecido')
  const canRecord = can('temperatura.registrar')

  if (status === 'loading') return <SkeletonList count={3} lines={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (active.length === 0) return <EmptyState title="Nenhum equipamento ativo" description="Cadastre ou ative um equipamento na aba Equipamentos para iniciar o monitoramento." />

  return (
    <div className="space-y-5">
      {(open.length > 0 || ack.length > 0) && (
        <Alert
          tone={open.length ? 'danger' : 'warn'}
          title={[
            open.length > 0 ? `${open.length} ${open.length === 1 ? 'alerta aberto' : 'alertas abertos'}` : '',
            ack.length > 0 ? `${ack.length} ${ack.length === 1 ? 'reconhecido aguardando resolução' : 'reconhecidos aguardando resolução'}` : '',
          ].filter(Boolean).join(' · ')}
          action={<Button to="/temperatura/alertas" size="sm" variant="secondary" rightIcon={<ChevronRight className="size-4" />}>Ver alertas</Button>}
        >
          <ul className="space-y-1">
            {[...open, ...ack].map((a) => {
              const eq = equipment.find((e) => e.id === a.equipmentId)
              return (
                <li key={a.id} className="min-w-0">
                  <strong>{eq?.name ?? 'Equipamento'}</strong>: {fmtC(a.valueC)} (faixa {fmtC(a.minC)} a {fmtC(a.maxC)}) em {formatDateTime(a.at)} · {a.status === 'aberto' ? 'aberto' : 'reconhecido'}.
                </li>
              )
            })}
          </ul>
        </Alert>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-2">Período dos gráficos</p>
        <PeriodPicker value={period} onChange={setPeriod} />
      </div>

      <ul className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {active.map((e) => {
          const last = lastReading(readings, e.id)
          const view = equipView(e, readings, sensors)
          return (
            <li key={e.id} className="min-w-0">
              <Card className="flex h-full flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link to={`/temperatura/equipamentos/${e.id}`} className="font-display text-lg font-bold text-ink underline-offset-4 hover:text-primary hover:underline">{e.name}</Link>
                    <p className="text-sm text-ink-2">{e.location}</p>
                  </div>
                  <StatusBadge state={view} />
                </div>
                <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
                  <div>
                    <p className="font-display text-4xl font-extrabold tabular-nums text-ink">{last ? fmtC(last.valueC) : '—'}</p>
                    <p className="text-sm text-ink-2">{last ? `Última leitura ${relativeTime(last.at)}` : 'Nenhuma leitura registrada'}</p>
                  </div>
                  <p className="text-sm text-ink-2">Faixa permitida: <strong className="text-ink">{fmtC(e.minC)} a {fmtC(e.maxC)}</strong></p>
                </div>
                <div className="rounded-[var(--r-md)] bg-surface-2 p-3">
                  <p className="mb-2 text-sm font-bold text-ink">Checklist de hoje</p>
                  <ul className="flex flex-wrap gap-x-5 gap-y-1.5">
                    {REQUIRED_SLOTS.map((s) => {
                      const done = slotDone(readings, e.id, s)
                      return (
                        <li key={s.id} className="flex items-center gap-1.5 text-sm text-ink">
                          {done ? <CheckCircle2 className="size-5 text-ok-ink" aria-hidden /> : <Circle className="size-5 text-ink-3" aria-hidden />}
                          {s.label}: <strong>{done ? 'registrada' : 'pendente'}</strong>
                        </li>
                      )
                    })}
                  </ul>
                </div>
                <TempChart equipment={e} readings={readings} period={period} />
                <div className="mt-auto flex flex-col gap-2 sm:flex-row">
                  <Button size="sm" leftIcon={<ClipboardPlus className="size-5" />} onClick={() => setSheet(e.id)} lockedReason={canRecord ? undefined : 'Seu perfil não pode registrar leituras'}>Registrar leitura</Button>
                  <Button size="sm" variant="secondary" to={`/temperatura/equipamentos/${e.id}`}>Ver detalhes</Button>
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
      {open.length === 0 && ack.length === 0 && (
        <p className="flex items-center gap-2 text-sm text-ink-2"><AlertTriangle className="size-4" aria-hidden /> Nenhum alerta pendente no momento.</p>
      )}
      <ReadingSheet open={sheet !== undefined} onClose={() => setSheet(undefined)} equipment={active} fixedEquipmentId={sheet ?? undefined} />
    </div>
  )
}
