import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { ClipboardPlus, Cpu } from 'lucide-react'
import { Alert, Badge, Breadcrumbs, Button, Card, DataTable, EmptyState, ErrorState, Pagination, SectionTitle, SkeletonList, type Column } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { EQUIP_KIND_LABEL, fmtC, inRange, lastReading } from '@/lib/supply'
import { staffName } from '@/data/staff'
import { formatDateTime } from '@/lib/format'
import type { TempReading } from '@/lib/supply-types'
import { PeriodPicker, ReadingSheet, SOURCE_LABEL, StatusBadge, TempChart, equipView, type Period } from './shared'
import { AlertStatusBadge } from './Alertas'

const PAGE = 10

export default function EquipamentoDetalhe() {
  const { equipmentId = '' } = useParams()
  const { status, retry } = useLoadState(`temp:eq:${equipmentId}`)
  const [equipment] = useCollection('equipment')
  const [readings] = useCollection('readings')
  const [alerts] = useCollection('tempAlerts')
  const [sensors] = useCollection('sensors')
  const can = useCan()
  const [period, setPeriod] = useState<Period>('7d')
  const [page, setPage] = useState(1)
  const [sheet, setSheet] = useState(false)

  const eq = equipment.find((e) => e.id === equipmentId)
  const list = useMemo(() => readings.filter((r) => r.equipmentId === equipmentId).sort((a, b) => +new Date(b.at) - +new Date(a.at)), [readings, equipmentId])
  const myAlerts = useMemo(() => alerts.filter((a) => a.equipmentId === equipmentId).sort((a, b) => +new Date(b.at) - +new Date(a.at)), [alerts, equipmentId])

  if (status === 'loading') return <SkeletonList count={3} lines={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (!eq) return <EmptyState title="Equipamento não encontrado" description="Ele pode ter sido removido ou o endereço está incorreto." action={<Button to="/temperatura/equipamentos">Voltar aos equipamentos</Button>} />

  const pageCount = Math.max(1, Math.ceil(list.length / PAGE))
  const rows = list.slice((page - 1) * PAGE, page * PAGE)
  const last = lastReading(readings, eq.id)
  const sn = sensors.find((s) => s.id === eq.sensorId)
  const origin = (r: TempReading) => (
    <span>
      {SOURCE_LABEL[r.source]}
      {r.byId && <span className="text-ink-3"> · {staffName(r.byId)}</span>}
    </span>
  )
  const state = (r: TempReading) => (inRange(r.valueC, eq) ? <Badge tone="ok">Na faixa</Badge> : <Badge tone="danger">Fora da faixa</Badge>)
  const columns: Column<TempReading>[] = [
    { key: 'at', header: 'Data e hora', cell: (r) => formatDateTime(r.at) },
    { key: 'v', header: 'Temperatura', cell: (r) => <strong className="tabular-nums">{fmtC(r.valueC)}</strong> },
    { key: 's', header: 'Situação', cell: state },
    { key: 'o', header: 'Origem', cell: origin },
    { key: 'n', header: 'Observação', cell: (r) => r.note ?? '—' },
  ]

  return (
    <div className="space-y-6">
      <Breadcrumbs items={[{ label: 'Equipamentos', to: '/temperatura/equipamentos' }, { label: eq.name }]} />
      <Card className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-extrabold text-ink">{eq.name}</h2>
            <p className="text-sm text-ink-2">{EQUIP_KIND_LABEL[eq.kind]} · {eq.location}{eq.active ? '' : ' · inativo'}</p>
          </div>
          <StatusBadge state={equipView(eq, readings, sensors)} />
        </div>
        <p className="text-sm text-ink-2">{eq.contents}</p>
        <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <p>Faixa: <strong>{fmtC(eq.minC)} a {fmtC(eq.maxC)}</strong></p>
          <p>Última leitura: <strong>{last ? `${fmtC(last.valueC)} em ${formatDateTime(last.at)}` : 'nenhuma'}</strong></p>
          <p className="flex items-center gap-1.5"><Cpu className="size-4" aria-hidden />{sn ? `${sn.label} (${sn.serial})` : 'Sem sensor vinculado'}</p>
        </div>
        <Button className="self-start" leftIcon={<ClipboardPlus className="size-5" />} onClick={() => setSheet(true)} disabled={!eq.active} lockedReason={can('temperatura.registrar') ? undefined : 'Seu perfil não pode registrar leituras'}>Registrar leitura</Button>
      </Card>

      <section className="space-y-3">
        <SectionTitle title="Gráfico" action={<PeriodPicker value={period} onChange={setPeriod} />} />
        <Card><TempChart equipment={eq} readings={readings} period={period} /></Card>
      </section>

      <section className="space-y-3">
        <SectionTitle title="Alertas do equipamento" />
        {myAlerts.length === 0 ? (
          <p className="text-sm text-ink-2">Nenhum alerta registrado para este equipamento.</p>
        ) : (
          <ul className="space-y-2">
            {myAlerts.map((a) => (
              <li key={a.id}>
                <Alert tone={a.status === 'resolvido' ? 'ok' : a.status === 'aberto' ? 'danger' : 'warn'} title={`${fmtC(a.valueC)} em ${formatDateTime(a.at)}`}>
                  <div className="flex flex-wrap items-center gap-2"><AlertStatusBadge status={a.status} /></div>
                  {a.action && <p className="mt-1 text-sm">Ação corretiva: {a.action}</p>}
                </Alert>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <SectionTitle title="Leituras" description={`${list.length} registros, do mais recente ao mais antigo.`} />
        {list.length === 0 ? (
          <EmptyState compact title="Sem leituras" description="Registre a primeira leitura deste equipamento." />
        ) : (
          <>
            <DataTable
              caption={`Leituras de ${eq.name}`}
              columns={columns}
              rows={rows}
              rowKey={(r) => r.id}
              renderCard={(r) => (
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="font-display text-xl tabular-nums">{fmtC(r.valueC)}</strong>
                    {state(r)}
                  </div>
                  <p className="text-sm text-ink-2">{formatDateTime(r.at)}</p>
                  <p className="text-sm text-ink-2">{origin(r)}</p>
                  {r.note && <p className="text-sm text-ink">{r.note}</p>}
                </div>
              )}
            />
            <Pagination page={page} pageCount={pageCount} onChange={setPage} total={list.length} pageSize={PAGE} />
          </>
        )}
      </section>
      <ReadingSheet open={sheet} onClose={() => setSheet(false)} equipment={[eq]} fixedEquipmentId={eq.id} />
    </div>
  )
}
