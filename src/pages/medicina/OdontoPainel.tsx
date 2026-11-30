import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, CalendarPlus, CheckCircle2, Plus, Settings2, Users } from 'lucide-react'
import { Alert, Button, DataTable, EmptyState, ErrorState, PageHeader, SearchSelect, SelectInput, Sheet, SkeletonList, Stat, useToast, type Column } from '@/components/ui'
import { dateKey } from '@/data/agenda'
import { ELDERS, MONTH_NAMES, cycleOf, daysBetween, dmy, slugOf, type CycleRule } from '@/data/odonto'
import { useLoadState } from '@/hooks/useLoadState'
import { plural } from '@/lib/format'
import { useCanManage } from './MedLista'
import { useMed } from './shared'
import { useNavigate } from 'react-router'

interface Row { name: string; last?: string; days?: number }

export default function OdontoPainel() {
  const { odonto, cycle, setCycle } = useMed()
  const nav = useNavigate()
  const manage = useCanManage()
  const { status, retry } = useLoadState('med:odonto:painel')
  const [rule, setRule] = useState(false)
  const today = dateKey(new Date())
  const cy = cycleOf(new Date(), cycle)

  const { total, withRec, rows } = useMemo(() => {
    const inCycle = new Set(odonto.filter((o) => o.date >= cy.start && o.date <= cy.end).map((o) => o.patient))
    const rows: Row[] = ELDERS.filter((n) => !inCycle.has(n)).map((name) => {
      const last = odonto.filter((o) => o.patient === name).map((o) => o.date).sort().pop()
      return { name, last, days: last ? daysBetween(last, today) : undefined }
    }).sort((a, b) => (b.days ?? 1e9) - (a.days ?? 1e9))
    return { total: ELDERS.length, withRec: inCycle.size, rows }
  }, [odonto, cy.start, cy.end, today])

  const book = (name: string) => nav(`/medicina/odontologia/nova?idoso=${encodeURIComponent(name)}`)
  const schedule = (r: Row) => <Button size="sm" variant="secondary" leftIcon={<CalendarPlus className="size-4" />} aria-label={`Agendar ${r.name}`} onClick={() => book(r.name)}>Agendar</Button>
  const columns: Column<Row>[] = [
    { key: 'n', header: 'Nome', cell: (r) => <Link to={`/medicina/odontologia/idoso/${slugOf(r.name)}`} className="font-semibold text-ink underline-offset-2 hover:underline">{r.name}</Link> },
    { key: 'l', header: 'Último atendimento odontológico', cell: (r) => <span className="text-ink-2">{r.last ? dmy(r.last) : 'Nunca registrado'}</span> },
    { key: 'd', header: 'Dias desde o último', cell: (r) => <span className="tabular-nums text-ink-2">{r.days ?? '—'}</span> },
    { key: 'a', header: 'Ação', cell: schedule },
  ]

  return (
    <>
      <PageHeader title="Tratamentos semestrais" eyebrow={`Ciclo vigente: ${cy.label}`} description={`O ciclo vai de ${dmy(cy.start)} a ${dmy(cy.end)}. Cada idoso deve ter ao menos um registro odontológico por ciclo.`}
        breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Odontologia' }]}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" leftIcon={<Settings2 className="size-5" />} onClick={() => setRule(true)} lockedReason={manage ? undefined : 'Somente o gestor altera a regra do ciclo'}>Regra do ciclo</Button>
            <Button to="/medicina/odontologia/nova" leftIcon={<Plus className="size-5" />}>Nova consulta</Button>
          </div>
        } />
      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Stat label="Idosos acompanhados" value={total} icon={<Users />} />
            <Stat label="Com registro no ciclo" value={withRec} tone="ok" icon={<CheckCircle2 />} />
            <Stat label="Sem registro no ciclo" value={rows.length} tone="warn" icon={<AlertTriangle />} />
          </div>
          <div className="max-w-md">
            <SearchSelect label="Ver acompanhamento de um idoso" value="" onChange={(v) => nav(`/medicina/odontologia/idoso/${slugOf(v)}`)} placeholder="Busque pelo nome" searchPlaceholder="Digite o nome do idoso" options={ELDERS.map((n) => ({ value: n, label: n }))} />
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={<CheckCircle2 />} title="Todos os idosos têm registro neste ciclo" description="Nenhum agendamento pendente por enquanto." />
          ) : (
            <>
              <Alert tone="warn" title={`${plural(rows.length, 'idoso sem registro', 'idosos sem registro')} no ciclo`}>Ordenados pelo maior tempo sem atendimento odontológico.</Alert>
              <DataTable caption="Idosos sem registro odontológico no ciclo vigente" columns={columns} rows={rows} rowKey={(r) => r.name}
                renderCard={(r) => (
                  <div className="space-y-2">
                    <p className="font-bold text-ink">{r.name}</p>
                    <p className="text-sm text-ink-2">{r.last ? `Último atendimento em ${dmy(r.last)} (${plural(r.days ?? 0, 'dia', 'dias')})` : 'Nunca registrado'}</p>
                    {schedule(r)}
                  </div>
                )} />
            </>
          )}
        </div>
      )}
      {rule && <RuleModal initial={cycle} onClose={() => setRule(false)} onSave={setCycle} />}
    </>
  )
}

function RuleModal({ initial, onClose, onSave }: { initial: CycleRule; onClose: () => void; onSave: (r: CycleRule) => void }) {
  const toast = useToast()
  const [months, setMonths] = useState(String(initial.months))
  const [start, setStart] = useState(String(initial.startMonth))
  const preview = cycleOf(new Date(), { months: Number(months) as CycleRule['months'], startMonth: Number(start) })
  return (
    <Sheet open onClose={onClose} title="Regra do ciclo" description="Define o período em que cada idoso precisa de um registro odontológico."
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={() => { onSave({ months: Number(months) as CycleRule['months'], startMonth: Number(start) }); toast.success('Regra do ciclo atualizada', preview.label); onClose() }}>Salvar regra</Button></div>}>
      <div className="space-y-4">
        <SelectInput label="Duração do ciclo" required value={months} onChange={(e) => setMonths(e.target.value)} options={[{ value: '3', label: 'Trimestral (3 meses)' }, { value: '6', label: 'Semestral (6 meses)' }, { value: '12', label: 'Anual (12 meses)' }]} />
        <SelectInput label="Mês em que o primeiro ciclo do ano começa" required value={start} onChange={(e) => setStart(e.target.value)} options={MONTH_NAMES.map((m, i) => ({ value: String(i + 1), label: m.charAt(0).toUpperCase() + m.slice(1) }))} />
        <Alert tone="info" title="Ciclo vigente com esta regra">{preview.label}</Alert>
      </div>
    </Sheet>
  )
}
