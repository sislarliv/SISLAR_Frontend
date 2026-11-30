import { useMemo, useState } from 'react'
import { Activity, Plus, Search, SearchX } from 'lucide-react'
import { Button, DataTable, EmptyState, ErrorState, PageHeader, SelectInput, SkeletonList, TextInput, type Column } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { PHYSIOS, fmtDate, freqLabel, type PhysioPlan } from '@/data/fisioterapia'
import { norm } from '@/pages/agenda/shared'
import { useCan } from '@/state/session'
import { PlanStatus, useFisio } from './shared'

export default function FisioLista() {
  const { plans } = useFisio()
  const can = useCan()
  const canCreate = can('plano.create')
  const { status, retry } = useLoadState('fisio:planos')
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [pro, setPro] = useState('')

  const rows = useMemo(
    () => plans.filter((p) => (!q || norm(p.patient).includes(norm(q))) && (!st || (st === 'ativo') === !p.closed) && (!pro || p.pro === pro)),
    [plans, q, st, pro],
  )
  const clear = () => { setQ(''); setSt(''); setPro('') }
  const newBtn = <Button to="/fisioterapia/novo" leftIcon={<Plus className="size-5" />} lockedReason={canCreate ? undefined : 'Seu perfil não cria planos de fisioterapia'}>Novo plano de tratamento</Button>

  const columns: Column<PhysioPlan>[] = [
    { key: 'p', header: 'Idoso', cell: (p) => <span className="font-semibold text-ink">{p.patient}</span> },
    { key: 'g', header: 'Objetivo', cell: (p) => <span className="line-clamp-2 max-w-xs text-ink-2">{p.goal}</span> },
    { key: 'per', header: 'Período', cell: (p) => <span className="whitespace-nowrap text-ink-2">{fmtDate(p.start)} a {fmtDate(p.end)}</span> },
    { key: 'f', header: 'Frequência semanal', cell: (p) => <span className="text-ink-2">{freqLabel(p)}</span> },
    { key: 'r', header: 'Responsável', cell: (p) => <span className="text-ink-2">{p.pro}</span> },
    { key: 's', header: 'Status', cell: (p) => <PlanStatus closed={p.closed} /> },
  ]

  return (
    <>
      <PageHeader title="Fisioterapia" description="Planos de tratamento, atividades e evolução dos idosos." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Fisioterapia' }]} actions={newBtn} />
      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : plans.length === 0 ? (
        <EmptyState icon={<Activity />} title="Nenhum plano de tratamento cadastrado" description="Crie o primeiro plano para acompanhar atividades e evolução de um idoso." action={newBtn} />
      ) : (
        <>
          <section data-surface aria-label="Filtros" className="mb-4 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
            <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-3">
              <TextInput label="Buscar idoso" icon={<Search className="size-5" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome do idoso" />
              <SelectInput label="Status" value={st} onChange={(e) => setSt(e.target.value)} placeholder="Todos os status" options={[{ value: 'ativo', label: 'Ativo' }, { value: 'encerrado', label: 'Encerrado' }]} />
              <SelectInput label="Fisioterapeuta" value={pro} onChange={(e) => setPro(e.target.value)} placeholder="Todos os fisioterapeutas" options={PHYSIOS.map((n) => ({ value: n, label: n }))} />
            </div>
          </section>
          {rows.length === 0 ? (
            <EmptyState icon={<SearchX />} title="Nenhum plano encontrado" description="Nenhum plano corresponde aos filtros escolhidos." action={<Button variant="secondary" onClick={clear}>Limpar filtros</Button>} />
          ) : (
            <DataTable
              caption="Planos de fisioterapia"
              columns={columns}
              rows={rows}
              rowKey={(p) => p.id}
              href={(p) => `/fisioterapia/${p.id}`}
              renderCard={(p) => (
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2"><span className="font-bold text-ink">{p.patient}</span><PlanStatus closed={p.closed} /></div>
                  <p className="text-ink-2">{p.goal}</p>
                  <p className="text-sm text-ink-3">{fmtDate(p.start)} a {fmtDate(p.end)} · {freqLabel(p)}</p>
                  <p className="text-sm text-ink-3">{p.pro}</p>
                </div>
              )}
            />
          )}
        </>
      )}
    </>
  )
}
