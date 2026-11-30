import { useMemo, useState } from 'react'
import { ClipboardCheck, ListTodo, Plus, Search, SearchX, UsersRound } from 'lucide-react'
import { Button, DataTable, EmptyState, ErrorState, PageHeader, SelectInput, SkeletonList, Tabs, TextInput, type Column } from '@/components/ui'
import { KIND_LABEL, SECTORS, type Member } from '@/data/equipe'
import { useLoadState } from '@/hooks/useLoadState'
import { plural } from '@/lib/format'
import { norm } from '@/pages/agenda/shared'
import { useCanManage } from '@/pages/medicina/MedLista'
import { ActiveBadge } from '@/pages/medicina/shared'
import { KindBadge, useEquipe } from './shared'

const TABS = [
  { id: 'func', label: 'Funcionários', to: '/equipe', end: true },
  { id: 'vol', label: 'Voluntários', to: '/equipe/voluntarios' },
  { id: 'ext', label: 'Colaboradores externos', to: '/equipe/externos' },
]

export default function EquipeLista({ vol = false, ext = false }: { vol?: boolean; ext?: boolean }) {
  const other = vol || ext
  const { members } = useEquipe()
  const manage = useCanManage()
  const { status, retry } = useLoadState('equipe:lista')
  const [q, setQ] = useState('')
  const [area, setArea] = useState('')
  const [kind, setKind] = useState('')
  const [st, setSt] = useState('')

  const base = useMemo(() => members.filter((m) => m.kind === (ext ? 'externo' : vol ? 'voluntario' : 'funcionario')), [members, vol, ext])
  const areas = useMemo(() => (other ? [...new Set(base.map((m) => m.area))].sort() : SECTORS), [base, other])
  const rows = useMemo(
    () => base.filter((m) => (!q || norm(m.name + ' ' + m.role).includes(norm(q))) && (!area || m.area === area) && (!kind || m.kind === kind) && (!st || (st === 'ativo') === m.active)),
    [base, q, area, kind, st],
  )
  const active = base.filter((m) => m.active)
  const count = ext ? plural(active.length, 'colaborador externo ativo', 'colaboradores externos ativos') : vol ? plural(active.length, 'voluntário ativo', 'voluntários ativos') : plural(active.length, 'funcionário ativo', 'funcionários ativos')
  const clear = () => { setQ(''); setArea(''); setKind(''); setSt('') }
  const newTo = other ? '/equipe/voluntarios/novo' : '/equipe/funcionarios/novo'
  const newBtn = <Button to={manage ? newTo : undefined} leftIcon={<Plus className="size-5" />} lockedReason={manage ? undefined : 'Somente o gestor faz cadastros'}>Novo cadastro</Button>

  const columns: Column<Member>[] = [
    { key: 'n', header: 'Nome', cell: (m) => <span className="font-semibold text-ink">{m.name}</span> },
    other ? { key: 'k', header: 'Vínculo', cell: (m) => <KindBadge kind={m.kind} /> } : { key: 'r', header: 'Cargo', cell: (m) => <span className="text-ink-2">{m.role}</span> },
    { key: 'a', header: other ? 'Área de atuação' : 'Setor', cell: (m) => <span className="text-ink-2">{m.area}</span> },
    { key: 's', header: 'Status', cell: (m) => <ActiveBadge active={m.active} /> },
    { key: 'p', header: 'Telefone', cell: (m) => <span className="whitespace-nowrap text-ink-2">{m.phone || '—'}</span> },
  ]

  return (
    <>
      <PageHeader title="Equipe" description={<span className="font-semibold text-ink">{count}</span>} breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Equipe' }]}
        actions={<div className="flex flex-wrap gap-2"><Button variant="secondary" to="/equipe/tarefas" leftIcon={<ListTodo className="size-5" />}>Tarefas</Button><Button variant="secondary" to="/equipe/presenca" leftIcon={<ClipboardCheck className="size-5" />}>Quem está trabalhando</Button>{newBtn}</div>} />
      <Tabs label="Seções da equipe" items={TABS} className="mb-5" />
      {status === 'loading' ? (
        <SkeletonList count={5} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : base.length === 0 ? (
        <EmptyState icon={<UsersRound />} title="Nenhum cadastro ainda" description="Faça o primeiro cadastro da equipe." action={newBtn} />
      ) : (
        <>
          <section data-surface aria-label="Filtros" className="mb-4 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
            <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TextInput label="Buscar" icon={<Search className="size-5" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder={other ? 'Nome ou ocupação' : 'Nome ou cargo'} />
              <SelectInput label={other ? 'Área de atuação' : 'Setor'} value={area} onChange={(e) => setArea(e.target.value)} placeholder="Todos" options={areas.map((a) => ({ value: a, label: a }))} />
              <SelectInput label="Vínculo" value={ext ? 'externo' : vol ? 'voluntario' : 'funcionario'} disabled onChange={() => {}} options={[{ value: ext ? 'externo' : vol ? 'voluntario' : 'funcionario', label: KIND_LABEL[ext ? 'externo' : vol ? 'voluntario' : 'funcionario'] }]} />
              <SelectInput label="Status" value={st} onChange={(e) => setSt(e.target.value)} placeholder="Todos" options={[{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }]} />
            </div>
          </section>
          {rows.length === 0 ? (
            <EmptyState icon={<SearchX />} title="Nenhum cadastro encontrado" description="Nada corresponde à busca e aos filtros." action={<Button variant="secondary" onClick={clear}>Limpar filtros</Button>} />
          ) : (
            <DataTable
              caption={ext ? 'Colaboradores externos' : vol ? 'Voluntários' : 'Funcionários'}
              columns={columns}
              rows={rows}
              rowKey={(m) => m.id}
              href={(m) => `/equipe/${other ? 'voluntarios' : 'funcionarios'}/${m.id}`}
              renderCard={(m) => (
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2"><span className="font-bold text-ink">{m.name}</span><ActiveBadge active={m.active} /></div>
                  <p className="text-ink-2">{other ? <KindBadge kind={m.kind} /> : m.role}</p>
                  <p className="text-sm text-ink-3">{m.area}{m.phone ? ` · ${m.phone}` : ''}</p>
                </div>
              )}
            />
          )}
        </>
      )}
    </>
  )
}
