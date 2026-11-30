import { useMemo, useState } from 'react'
import { AlertTriangle, FilterX } from 'lucide-react'
import { Card, EmptyState, PageHeader, SelectInput, SectionTitle } from '@/components/ui'
import {
  ELDER_ALERT_CATEGORY_LABEL,
  ELDER_ALERT_PRIORITY_LABEL,
  ELDER_ALERT_STATUS_LABEL,
  type ElderAlertCategory,
  type ElderAlertPriority,
  type ElderAlertStatus,
} from '@/data/elders'
import { formatDateTime } from '@/lib/format'
import { useCollection } from '@/state/store'
import { IdososTabs, SignalPriorityBadge, SignalStatusBadge } from './shared'

export default function Sinalizacoes() {
  const [elders] = useCollection('elders')
  const [elderId, setElderId] = useState('')
  const [category, setCategory] = useState('')
  const [priority, setPriority] = useState('')
  const [signalStatus, setSignalStatus] = useState('')
  const all = useMemo(() => elders.flatMap((elder) => elder.signals.map((signal) => ({ elder, signal }))), [elders])
  const filtered = all.filter(({ elder, signal }) =>
    (!elderId || elder.id === elderId) &&
    (!category || signal.category === category) &&
    (!priority || signal.priority === priority) &&
    (!signalStatus || signal.status === signalStatus),
  )

  return (
    <>
      <PageHeader title="Sinalizações dos idosos" description="Consulte informações administrativas, de convivência, segurança e cuidado." />
      <IdososTabs />
      <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SelectInput label="Idoso" value={elderId} onChange={(event) => setElderId(event.target.value)} options={[{ value: '', label: 'Todos' }, ...elders.map((elder) => ({ value: elder.id, label: elder.name }))]} />
        <SelectInput label="Categoria" value={category} onChange={(event) => setCategory(event.target.value)} options={[{ value: '', label: 'Todas' }, ...(Object.keys(ELDER_ALERT_CATEGORY_LABEL) as ElderAlertCategory[]).map((value) => ({ value, label: ELDER_ALERT_CATEGORY_LABEL[value] }))]} />
        <SelectInput label="Prioridade" value={priority} onChange={(event) => setPriority(event.target.value)} options={[{ value: '', label: 'Todas' }, ...(Object.keys(ELDER_ALERT_PRIORITY_LABEL) as ElderAlertPriority[]).map((value) => ({ value, label: ELDER_ALERT_PRIORITY_LABEL[value] }))]} />
        <SelectInput label="Situação" value={signalStatus} onChange={(event) => setSignalStatus(event.target.value)} options={[{ value: '', label: 'Todas' }, ...(Object.keys(ELDER_ALERT_STATUS_LABEL) as ElderAlertStatus[]).map((value) => ({ value, label: ELDER_ALERT_STATUS_LABEL[value] }))]} />
      </div>
      {all.length === 0 ? (
        <EmptyState icon={<AlertTriangle />} title="Nenhuma sinalização cadastrada" />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<FilterX />} title="Nenhum resultado encontrado" description="Altere os filtros selecionados." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map(({ elder, signal }) => (
            <Card key={signal.id}>
              <SectionTitle title={signal.title} description={`${elder.name} · ${elder.code}`} />
              <div className="mb-3 flex flex-wrap gap-2"><SignalPriorityBadge priority={signal.priority} /><SignalStatusBadge status={signal.status} /></div>
              <p className="text-sm font-semibold text-ink-3">{ELDER_ALERT_CATEGORY_LABEL[signal.category]}</p>
              <p className="mt-2 text-ink-2">{signal.description}</p>
              <p className="mt-3 text-xs text-ink-3">{formatDateTime(signal.at)} · {signal.by}</p>
            </Card>
          ))}
        </div>
      )}
    </>
  )
}
