import { useMemo, useState } from 'react'
import { CalendarCheck, FileText, Plus, SearchX, XCircle } from 'lucide-react'
import { Button, ConfirmDialog, DataTable, EmptyState, ErrorState, PageHeader, SelectInput, SkeletonList, TextInput, useToast, type Column } from '@/components/ui'
import { fmtDM, minToTime } from '@/data/agenda'
import { CONSULTA_LABEL, isMedical, type Consulta, type ConsultaStatus } from '@/data/consultas'
import { PLACE_LABEL } from '@/data/medicina'
import { useLoadState } from '@/hooks/useLoadState'
import ConsultaModal from './ConsultaModal'
import { ConsultaBadge, useMed } from './shared'

const when = (c: Consulta) => `${fmtDM(c.date)}/${c.date.slice(0, 4)} às ${minToTime(c.from)}`

export default function ConsultasLista() {
  const { consultas, setConsultas, pros } = useMed()
  const toast = useToast()
  const { status, retry } = useLoadState('med:consultas')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [proId, setProId] = useState('')
  const [st, setSt] = useState('')
  const [modal, setModal] = useState(false)
  const [cancel, setCancel] = useState<Consulta | null>(null)
  const proName = (id: string) => pros.find((p) => p.id === id)?.name ?? '—'

  const rows = useMemo(
    () => consultas.filter((c) => (!from || c.date >= from) && (!to || c.date <= to) && (!proId || c.proId === proId) && (!st || c.status === st)).sort((a, b) => (a.date + String(a.from).padStart(4, '0')).localeCompare(b.date + String(b.from).padStart(4, '0'))),
    [consultas, from, to, proId, st],
  )
  const clear = () => { setFrom(''); setTo(''); setProId(''); setSt('') }
  const invalidRange = !!from && !!to && to < from
  const newBtn = <Button leftIcon={<Plus className="size-5" />} onClick={() => setModal(true)}>Nova consulta</Button>

  const actions = (c: Consulta) =>
    c.status === 'cancelada' ? null : (
      <div className="flex flex-wrap gap-2" data-no-row>
        <Button size="sm" variant="secondary" to={`/medicina/consultas/${c.id}`} leftIcon={<FileText className="size-4" />}>{c.record ? 'Ver registro' : 'Registrar'}</Button>
        {c.status === 'agendada' && <Button size="sm" variant="ghost" leftIcon={<XCircle className="size-4" />} onClick={() => setCancel(c)}>Cancelar</Button>}
      </div>
    )
  const columns: Column<Consulta>[] = [
    { key: 'd', header: 'Data e hora', cell: (c) => <span className="font-semibold text-ink">{when(c)}</span> },
    { key: 'i', header: 'Idoso', cell: (c) => <span className="text-ink">{c.patient}</span> },
    { key: 'p', header: 'Profissional', cell: (c) => <span className="text-ink-2">{proName(c.proId)}</span> },
    { key: 'l', header: 'Local', cell: (c) => <span className="text-ink-2">{PLACE_LABEL[c.place]}</span> },
    { key: 's', header: 'Status', cell: (c) => <ConsultaBadge status={c.status} /> },
    { key: 'a', header: 'Ações', cell: actions },
  ]

  return (
    <>
      <PageHeader title="Consultas médicas" description="Agendamento a partir da escala dos profissionais e registro do resultado." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Medicina e odontologia' }]} actions={newBtn} />
      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : consultas.length === 0 ? (
        <EmptyState icon={<CalendarCheck />} title="Nenhuma consulta agendada" description="Agende a primeira consulta usando os horários da escala." action={newBtn} />
      ) : (
        <>
          <section data-surface aria-label="Filtros" className="mb-4 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
            <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TextInput label="Período — de" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
              <TextInput label="Período — até" type="date" value={to} error={invalidRange ? 'A data final deve ser depois da inicial.' : undefined} onChange={(e) => setTo(e.target.value)} />
              <SelectInput label="Profissional" value={proId} onChange={(e) => setProId(e.target.value)} placeholder="Todos" options={pros.filter(isMedical).map((p) => ({ value: p.id, label: p.name }))} />
              <SelectInput label="Status" value={st} onChange={(e) => setSt(e.target.value)} placeholder="Todos" options={(Object.keys(CONSULTA_LABEL) as ConsultaStatus[]).map((s) => ({ value: s, label: CONSULTA_LABEL[s] }))} />
            </div>
          </section>
          {rows.length === 0 ? (
            <EmptyState icon={<SearchX />} title="Nenhuma consulta encontrada" description="Nenhuma consulta corresponde aos filtros." action={<Button variant="secondary" onClick={clear}>Limpar filtros</Button>} />
          ) : (
            <DataTable
              caption="Consultas médicas"
              columns={columns}
              rows={rows}
              rowKey={(c) => c.id}
              href={(c) => `/medicina/consultas/${c.id}`}
              renderCard={(c) => (
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2"><span className="font-bold text-ink">{when(c)}</span><ConsultaBadge status={c.status} /></div>
                  <p className="text-ink">{c.patient}</p>
                  <p className="text-sm text-ink-2">{proName(c.proId)} · {PLACE_LABEL[c.place]}</p>
                </div>
              )}
            />
          )}
        </>
      )}
      <ConsultaModal open={modal} onClose={() => setModal(false)} />
      <ConfirmDialog open={!!cancel} tone="danger" title="Cancelar esta consulta?" confirmLabel="Cancelar consulta" cancelLabel="Voltar"
        description={cancel ? `${cancel.patient}, ${when(cancel)} com ${proName(cancel.proId)}. O horário volta a ficar livre na escala.` : undefined}
        onCancel={() => setCancel(null)}
        onConfirm={() => { if (cancel) { setConsultas((l) => l.map((x) => (x.id === cancel.id ? { ...x, status: 'cancelada' } : x))); toast.success('Consulta cancelada', cancel.patient) } setCancel(null) }} />
    </>
  )
}
