import { useEffect, useMemo, useState } from 'react'
import { FilterX, Search, UserPlus } from 'lucide-react'
import { Button, DataTable, EmptyState, PageHeader, Pagination, SelectInput, SkeletonList, TextInput, type Column } from '@/components/ui'
import { Failure } from '@/components/ui/api-data'
import { useApiQuery } from '@/hooks/useApiQuery'
import { VISIT_STATUS_LABEL, type Visit, type VisitStatus } from '@/data/visits'
import { formatDate } from '@/lib/format'
import type { ApiVisit } from '@/services/visits'
import { toVisit } from '@/services/visits'
import { useCan } from '@/state/session'
import { useStoreRaw } from '@/state/store'
import { VisitStatusBadge, VisitorCell, patientOf } from './shared'

const PAGE = 10
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function VisitasLista() {
  const result = useApiQuery<ApiVisit[]>('/visitas', {}, true)
  const { setData } = useStoreRaw()
  const visits = useMemo(() => result.data?.map(toVisit) ?? [], [result.data])
  const can = useCan()
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    if (result.data) setData((current) => ({ ...current, visits }))
  }, [result.data, setData, visits])

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    return visits
      .filter((v) => {
        if (nq && !norm(`${v.visitorName} ${v.patient?.name ?? patientOf(v.patientId)?.name ?? ''} ${v.relation}`).includes(nq)) return false
        if (st && v.status !== st) return false
        if (from && v.date < from) return false
        if (to && v.date > to) return false
        return true
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.start.localeCompare(b.start))
  }, [visits, q, st, from, to])

  const rangeErr = from && to && from > to ? 'A data final deve ser igual ou posterior à inicial.' : undefined
  const filtered = !!(q || st || from || to)
  const clear = () => (setQ(''), setSt(''), setFrom(''), setTo(''), setPage(1))
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE))
  const current = Math.min(page, pageCount)
  const visible = rows.slice((current - 1) * PAGE, current * PAGE)

  const columns: Column<Visit>[] = [
    { key: 'when', header: 'Data e horário', cell: (v) => <span className="whitespace-nowrap font-medium text-ink">{formatDate(`${v.date}T12:00:00`)} · {v.start}–{v.end}</span> },
    { key: 'visitor', header: 'Visitante', cell: (v) => <VisitorCell visit={v} /> },
    { key: 'elder', header: 'Idoso visitado', cell: (v) => <span className="text-ink-2">{v.patient?.name ?? patientOf(v.patientId)?.name ?? '—'}</span> },
    { key: 'st', header: 'Situação', cell: (v) => <VisitStatusBadge status={v.status} /> },
  ]

  return (
    <>
      <PageHeader
        title="Todas as visitas"
        description="Histórico completo de visitas agendadas, realizadas, canceladas e ausências. Nada é apagado."
        actions={can('visita.manage') ? <Button to="/modulos/visitas/nova" leftIcon={<UserPlus className="size-5" />}>Agendar visita</Button> : undefined}
      />
      {result.pending ? (
        <SkeletonList count={5} />
      ) : result.error ? (
        <div className="space-y-3">
          <Failure error={result.error} />
          <Button variant="secondary" onClick={result.retry}>Tentar novamente</Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <TextInput hideOptional label="Buscar" type="search" icon={<Search className="size-5" />} value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder="Visitante, idoso ou parentesco" />
            <SelectInput hideOptional label="Situação" value={st} onChange={(e) => (setSt(e.target.value), setPage(1))} placeholder="Todas" options={(Object.keys(VISIT_STATUS_LABEL) as VisitStatus[]).map((s) => ({ value: s, label: VISIT_STATUS_LABEL[s] }))} />
            <TextInput hideOptional label="De" type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(1))} />
            <TextInput hideOptional label="Até" type="date" value={to} min={from || undefined} error={rangeErr} onChange={(e) => (setTo(e.target.value), setPage(1))} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink-2" aria-live="polite">{rows.length} visita(s) encontrada(s)</p>
            {filtered && <Button variant="ghost" size="sm" leftIcon={<FilterX className="size-4" />} onClick={clear}>Limpar filtros</Button>}
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={<Search />} title="Nenhuma visita encontrada" description={visits.length ? 'Ajuste a busca ou remova algum filtro.' : 'As visitas agendadas aparecerão aqui.'} action={filtered ? <Button variant="secondary" onClick={clear}>Limpar filtros</Button> : undefined} />
          ) : (
            <>
              <DataTable
                caption="Visitas"
                rows={visible}
                rowKey={(v) => v.id}
                href={(v) => `/modulos/visitas/${v.id}`}
                columns={columns}
                renderCard={(v) => (
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <VisitorCell visit={v} />
                      <VisitStatusBadge status={v.status} />
                    </div>
                    <p className="text-sm text-ink-2">Visita a {v.patient?.name ?? patientOf(v.patientId)?.name ?? 'idoso não identificado'}</p>
                    <p className="text-sm text-ink-3">{formatDate(`${v.date}T12:00:00`)} · {v.start}–{v.end}</p>
                  </div>
                )}
              />
              <Pagination page={current} pageCount={pageCount} onChange={setPage} total={rows.length} pageSize={PAGE} />
            </>
          )}
        </div>
      )}
    </>
  )
}
