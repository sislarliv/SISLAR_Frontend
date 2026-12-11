import { useEffect, useMemo, useState } from 'react'
import { FilterX } from 'lucide-react'
import { Button, DataTable, EmptyState, PageHeader, Pagination, SelectInput, SkeletonList, TextInput, type Column } from '@/components/ui'
import { Failure } from '@/components/ui/api-data'
import { EMERGENCY_OUTCOME_LABEL, EMERGENCY_SEVERITY_LABEL, EMERGENCY_STATUS_LABEL, EMERGENCY_TYPE_LABEL, type Emergency, type EmergencySeverity, type EmergencyStatus, type EmergencyType } from '@/data/emergencies'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatDateTime } from '@/lib/format'
import { useStoreRaw } from '@/state/store'
import { toEmergency, type ApiEmergencyRecord } from '@/services/emergencies'
import { EmergencyStatusBadge, SeverityBadge, durationLabel, minutesBetween, patientOf, responseMinutes } from './shared'

const PAGE = 10

export default function EmergHistorico() {
  const result = useApiQuery<ApiEmergencyRecord[]>('/emergencias', {}, true)
  const list = useMemo(() => result.data?.map((record) => toEmergency(record)) ?? [], [result.data])
  const { setData } = useStoreRaw()
  const [type, setType] = useState('')
  const [sev, setSev] = useState('')
  const [st, setSt] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    if (result.data) setData((current) => ({ ...current, emergencies: list }))
  }, [result.data, setData, list])

  const rows = useMemo(() => list.filter((e) => {
    const d = e.openedAt.slice(0, 10)
    return (!type || e.type === type) && (!sev || e.severity === sev) && (!st || e.status === st) && (!from || d >= from) && (!to || d <= to)
  }).sort((a, b) => +new Date(b.openedAt) - +new Date(a.openedAt)), [list, type, sev, st, from, to])

  const avg = useMemo(() => {
    const v = rows.map(responseMinutes).filter((x): x is number => x !== null)
    return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null
  }, [rows])
  const filtered = !!(type || sev || st || from || to)
  const clear = () => (setType(''), setSev(''), setSt(''), setFrom(''), setTo(''), setPage(1))
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE))
  const current = Math.min(page, pageCount)
  const visible = rows.slice((current - 1) * PAGE, current * PAGE)
  const reset = (fn: (v: string) => void) => (e: { target: { value: string } }) => (fn(e.target.value), setPage(1))

  const columns: Column<Emergency>[] = [
    { key: 'when', header: 'Acionada em', cell: (e) => <span className="whitespace-nowrap font-medium text-ink">{formatDateTime(e.openedAt)}</span> },
    { key: 'what', header: 'Ocorrência', cell: (e) => <div><p className="font-bold text-ink">{EMERGENCY_TYPE_LABEL[e.type]}</p><p className="text-sm text-ink-3">{patientOf(e.patientId)?.name ?? e.patientName ?? 'Pessoa não identificada'}</p></div> },
    { key: 'sev', header: 'Gravidade', cell: (e) => <SeverityBadge severity={e.severity} /> },
    { key: 'resp', header: 'Resposta', cell: (e) => { const r = responseMinutes(e); return <span className="text-ink-2">{r !== null ? durationLabel(r) : e.responder ? 'Horário indisponível' : 'Sem atendimento'}</span> } },
    { key: 'out', header: 'Desfecho', cell: (e) => <span className="text-ink-2">{e.outcome ? EMERGENCY_OUTCOME_LABEL[e.outcome] : '—'}</span> },
    { key: 'st', header: 'Situação', cell: (e) => <EmergencyStatusBadge status={e.status} /> },
  ]

  return (
    <>
      <PageHeader title="Histórico de emergências" description="Todos os chamados, ativos e encerrados. Nada é apagado." />
      {result.pending ? <SkeletonList count={5} /> : result.error ? (
        <div className="space-y-3">
          <Failure error={result.error} />
          <Button variant="secondary" onClick={result.retry}>Tentar novamente</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <SelectInput hideOptional label="Tipo" value={type} onChange={reset(setType)} placeholder="Todos" options={(Object.keys(EMERGENCY_TYPE_LABEL) as EmergencyType[]).map((k) => ({ value: k, label: EMERGENCY_TYPE_LABEL[k] }))} />
            <SelectInput hideOptional label="Gravidade" value={sev} onChange={reset(setSev)} placeholder="Todas" options={(Object.keys(EMERGENCY_SEVERITY_LABEL) as EmergencySeverity[]).map((k) => ({ value: k, label: EMERGENCY_SEVERITY_LABEL[k] }))} />
            <SelectInput hideOptional label="Situação" value={st} onChange={reset(setSt)} placeholder="Todas" options={(Object.keys(EMERGENCY_STATUS_LABEL) as EmergencyStatus[]).map((k) => ({ value: k, label: EMERGENCY_STATUS_LABEL[k] }))} />
            <TextInput hideOptional label="De" type="date" value={from} onChange={reset(setFrom)} />
            <TextInput hideOptional label="Até" type="date" value={to} min={from || undefined} onChange={reset(setTo)} error={from && to && from > to ? 'A data final deve ser posterior à inicial.' : undefined} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink-2" aria-live="polite">{rows.length} chamado(s){avg !== null && ` · tempo médio até o atendimento: ${durationLabel(avg)}`}</p>
            {filtered && <Button variant="ghost" size="sm" leftIcon={<FilterX className="size-4" />} onClick={clear}>Limpar filtros</Button>}
          </div>
          {rows.length === 0 ? (
            <EmptyState title="Nenhum chamado encontrado" description="Ajuste os filtros para ver mais resultados." action={filtered ? <Button variant="secondary" onClick={clear}>Limpar filtros</Button> : undefined} />
          ) : (
            <>
              <DataTable caption="Histórico de emergências" rows={visible} rowKey={(e) => e.id} href={(e) => `/modulos/emergencias/${e.id}`} columns={columns} renderCard={(e) => (
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2"><p className="font-bold text-ink">{EMERGENCY_TYPE_LABEL[e.type]}</p><SeverityBadge severity={e.severity} /></div>
                  <p className="text-sm text-ink-2">{patientOf(e.patientId)?.name ?? e.patientName ?? 'Pessoa não identificada'}</p>
                  <p className="text-sm text-ink-3">{formatDateTime(e.openedAt)}</p>
                  <EmergencyStatusBadge status={e.status} />
                  {e.status !== 'resolvida' && <span className="sr-only">{minutesBetween(e.openedAt)}</span>}
                </div>
              )} />
              <Pagination page={current} pageCount={pageCount} onChange={setPage} total={rows.length} pageSize={PAGE} />
            </>
          )}
        </div>
      )}
    </>
  )
}
