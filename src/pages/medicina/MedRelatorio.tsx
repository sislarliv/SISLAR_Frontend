import { useMemo, useState } from 'react'
import { FileDown, FileSearch, Printer, SearchX } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, PageHeader, SelectInput, SkeletonList, TextInput, useToast, type Tone } from '@/components/ui'
import { addDays, dateKey } from '@/data/agenda'
import { AREA_LABEL, ELDERS, REPORT_LABEL, dmy, reportRows, type Area, type ReportStatus } from '@/data/odonto'
import { useLoadState } from '@/hooks/useLoadState'
import { printNode } from '@/lib/print'
import { useMed } from './shared'

const TONE: Record<ReportStatus, Tone> = { agendada: 'petrol', realizada: 'ok', cancelada: 'neutral', andamento: 'petrol', concluido: 'ok', retorno: 'warn' }
const STATUSES = Object.keys(REPORT_LABEL) as ReportStatus[]

export default function MedRelatorio() {
  const { consultas, odonto, pros } = useMed()
  const toast = useToast()
  const { status, retry } = useLoadState('med:relatorio')
  const [from, setFrom] = useState(dateKey(addDays(new Date(), -180)))
  const [to, setTo] = useState(dateKey(addDays(new Date(), 30)))
  const [area, setArea] = useState('')
  const [proId, setProId] = useState('')
  const [patient, setPatient] = useState('')
  const [st, setSt] = useState('')

  const err = !from || !to ? 'Informe o período.' : from > to ? 'A data final deve ser igual ou posterior à inicial.' : undefined
  const all = useMemo(() => reportRows(consultas, odonto, pros), [consultas, odonto, pros])
  const rows = useMemo(() => (err ? [] : all.filter((r) => r.date >= from && r.date <= to && (!area || r.area === area) && (!proId || r.proId === proId) && (!patient || r.patient === patient) && (!st || r.status === st))), [all, err, from, to, area, proId, patient, st])
  const counts = STATUSES.map((s) => ({ s, n: rows.filter((r) => r.status === s).length })).filter((c) => !st || c.s === st)
  const clear = () => { setArea(''); setProId(''); setPatient(''); setSt('') }
  const doPrint = (pdf: boolean) => {
    if (!printNode('med-report', 'Relatório de consultas e tratamentos')) return toast.error('Não foi possível abrir a impressão', 'Permita pop-ups para este site e tente de novo.')
    if (pdf) toast.info('Para gerar o PDF', 'Na janela de impressão, escolha “Salvar como PDF” como destino.')
  }
  const disabled = !!err || rows.length === 0

  return (
    <>
      <PageHeader title="Relatório de consultas e tratamentos" description="Consultas médicas e odontológicas, com totais por status." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Medicina e odontologia' }]}
        actions={<div className="flex flex-wrap gap-2"><Button variant="secondary" leftIcon={<Printer className="size-5" />} disabled={disabled} onClick={() => doPrint(false)}>Imprimir</Button><Button leftIcon={<FileDown className="size-5" />} disabled={disabled} onClick={() => doPrint(true)}>Exportar PDF</Button></div>} />
      <section data-surface aria-label="Filtros" className="mb-4 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
        <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <TextInput label="De" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <TextInput label="Até" type="date" value={to} min={from} error={err} onChange={(e) => setTo(e.target.value)} />
          <SelectInput label="Área" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Todas" options={(Object.keys(AREA_LABEL) as Area[]).map((a) => ({ value: a, label: AREA_LABEL[a] }))} />
          <SelectInput label="Profissional" value={proId} onChange={(e) => setProId(e.target.value)} placeholder="Todos" options={pros.map((p) => ({ value: p.id, label: p.name }))} />
          <SelectInput label="Idoso" value={patient} onChange={(e) => setPatient(e.target.value)} placeholder="Todos" options={ELDERS.map((n) => ({ value: n, label: n }))} />
          <SelectInput label="Status" value={st} onChange={(e) => setSt(e.target.value)} placeholder="Todos" options={STATUSES.map((s) => ({ value: s, label: REPORT_LABEL[s] }))} />
        </div>
      </section>
      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : all.length === 0 ? (
        <EmptyState icon={<FileSearch />} title="Nada para o relatório ainda" description="Os atendimentos médicos e odontológicos aparecem aqui depois de registrados." />
      ) : rows.length === 0 ? (
        <EmptyState icon={<SearchX />} title="Nenhum resultado" description={err ?? 'Nenhum atendimento corresponde aos filtros.'} action={<Button variant="secondary" onClick={clear}>Limpar filtros</Button>} />
      ) : (
        <div id="med-report" className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-ink">Consultas e tratamentos · {dmy(from)} a {dmy(to)}</h2>
          <ul aria-label="Totais por status" className="flex flex-wrap gap-2">
            <li data-surface className="flex items-center gap-2 rounded-[var(--r-md)] border border-line bg-surface px-3.5 py-2 shadow-1"><span className="font-display text-2xl font-extrabold tabular-nums text-ink">{rows.length}</span><span className="text-sm font-bold text-ink">Total</span></li>
            {counts.map((c) => (
              <li key={c.s} data-surface className="flex items-center gap-2 rounded-[var(--r-md)] border border-line bg-surface px-3.5 py-2 shadow-1"><span className="font-display text-2xl font-extrabold tabular-nums text-ink">{c.n}</span><Badge tone={TONE[c.s]}>{REPORT_LABEL[c.s]}</Badge></li>
            ))}
          </ul>
          <div data-surface className="overflow-x-auto rounded-[var(--r-lg)] border border-line bg-surface shadow-1">
            <table className="w-full min-w-[720px] text-left text-base">
              <caption className="sr-only">Consultas e tratamentos no período</caption>
              <thead className="bg-surface-2 text-sm text-ink-3">
                <tr>{['Data', 'Idoso', 'Área', 'Profissional', 'Atendimento', 'Status'].map((h) => <th key={h} scope="col" className="px-4 py-3 font-bold">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-ink">{dmy(r.date)}{r.time ? ` · ${r.time}` : ''}</td>
                    <td className="px-4 py-3 text-ink">{r.patient}</td>
                    <td className="px-4 py-3 text-ink-2">{AREA_LABEL[r.area]}</td>
                    <td className="px-4 py-3 text-ink-2">{r.pro}</td>
                    <td className="px-4 py-3 text-ink-2">{r.what}</td>
                    <td className="px-4 py-3"><Badge tone={TONE[r.status]}>{REPORT_LABEL[r.status]}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  )
}
