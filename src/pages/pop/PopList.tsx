import { useMemo, useState } from 'react'
import { Plus, Search, X, FileText, ListChecks } from 'lucide-react'
import { Alert, Badge, Button, DataTable, EmptyState, ErrorState, PageHeader, SelectInput, SkeletonList, TextInput, type Column } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { DENIED_REASON } from '@/lib/permissions'
import { formatDate, cx, plural } from '@/lib/format'
import { staffName, STAFF } from '@/data/staff'
import { isConsultable, popValidity } from '@/data/pop'
import type { Pop } from '@/lib/types'
import { norm, PopStatusBadge, PopValidityBadge, POP_CATEGORIES } from './shared'

type Chip = 'todos' | 'vigente' | 'vencendo' | 'vencido' | 'rascunho' | 'em_revisao'
const CHIPS: { id: Chip; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'vigente', label: 'Vigentes' },
  { id: 'vencendo', label: 'Vencendo' },
  { id: 'vencido', label: 'Vencidos' },
  { id: 'rascunho', label: 'Rascunhos' },
  { id: 'em_revisao', label: 'Em revisão' },
]
const matchChip = (p: Pop, c: Chip) => (c === 'todos' ? true : c === 'em_revisao' ? p.status === 'em_revisao' : popValidity(p) === c)

export default function PopList() {
  const [allPops] = useCollection('pops')
  const can = useCan()
  const canManage = can('pop.manage')
  // Perfis sem gestão consultam apenas versões vigentes (US-134).
  const pops = useMemo(() => (canManage ? allPops : allPops.filter(isConsultable)), [allPops, canManage])
  const { status, retry } = useLoadState('pops')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [chip, setChip] = useState<Chip>('todos')
  const [resp, setResp] = useState('')
  const [sort, setSort] = useState('titulo')

  const counts = useMemo(() => Object.fromEntries(CHIPS.map((c) => [c.id, pops.filter((p) => matchChip(p, c.id)).length])) as Record<Chip, number>, [pops])
  const categories = useMemo(() => Array.from(new Set([...POP_CATEGORIES, ...pops.map((p) => p.category)])).filter((c) => pops.some((p) => p.category === c)), [pops])
  const responsibles = useMemo(() => Array.from(new Set(pops.map((p) => p.responsibleId))), [pops])

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    const list = pops.filter((p) => {
      if (nq && !norm(`${p.title} ${p.code} ${p.category}`).includes(nq)) return false
      if (cat && p.category !== cat) return false
      if (resp && p.responsibleId !== resp) return false
      return matchChip(p, chip)
    })
    return list.sort((a, b) =>
      sort === 'validade' ? +new Date(a.validUntil) - +new Date(b.validUntil) : sort === 'atualizacao' ? +new Date(b.validFrom) - +new Date(a.validFrom) : a.title.localeCompare(b.title, 'pt-BR'),
    )
  }, [pops, q, cat, resp, chip, sort])

  const filtered = !!(q || cat || resp || chip !== 'todos')
  const clear = () => {
    setQ('')
    setCat('')
    setResp('')
    setChip('todos')
  }

  const columns: Column<Pop>[] = [
    { key: 'code', header: 'Código', cell: (p) => <span className="font-mono text-sm font-bold text-primary">{p.code}</span> },
    { key: 'title', header: 'Título', cell: (p) => <span className="font-semibold text-ink">{p.title}</span> },
    { key: 'cat', header: 'Categoria', cell: (p) => <span className="text-ink-2">{p.category}</span> },
    { key: 'ver', header: 'Versão', cell: (p) => <Badge tone="petrol">v{p.version}</Badge> },
    { key: 'val', header: 'Situação', cell: (p) => <div className="flex flex-wrap gap-1"><PopValidityBadge pop={p} /><PopStatusBadge status={p.status} /></div> },
    { key: 'resp', header: 'Responsável', cell: (p) => <span className="text-ink-2">{staffName(p.responsibleId)}</span> },
    { key: 'until', header: 'Validade', cell: (p) => <span className="whitespace-nowrap text-ink-2">{formatDate(p.validUntil)}</span> },
  ]

  const vencidos = counts.vencido
  const vencendo = counts.vencendo

  return (
    <div className="space-y-5">
      <PageHeader
        title="POP — Procedimentos Operacionais Padrão"
        description="Consulta rápida aos procedimentos da instituição: digite o nome, o código ou a categoria e abra o passo a passo."
        breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'POP' }]}
        actions={
          <Button to="/pop/novo" leftIcon={<Plus className="size-5" />} lockedReason={canManage ? undefined : DENIED_REASON}>
            Cadastrar POP
          </Button>
        }
      />

      {status === 'ready' && canManage && (vencidos > 0 || vencendo > 0) && (
        <div className="space-y-2">
          {vencidos > 0 && (
            <Alert tone="danger" title={`${plural(vencidos, 'POP vencido', 'POPs vencidos')} — consulte a lista`} action={<Button size="sm" variant="secondary" onClick={() => setChip('vencido')}>Ver vencidos</Button>}>
              Procedimentos vencidos precisam de revisão pela coordenação antes de serem usados como referência.
            </Alert>
          )}
          {vencendo > 0 && (
            <Alert tone="warn" title={`${plural(vencendo, 'POP vence', 'POPs vencem')} nos próximos 30 dias`} action={<Button size="sm" variant="secondary" onClick={() => setChip('vencendo')}>Ver vencendo</Button>}>
              Programe a revisão para manter os procedimentos vigentes.
            </Alert>
          )}
        </div>
      )}

      <div className="space-y-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1" data-surface>
        <TextInput
          hideOptional
          label="Consulta rápida"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ex.: glicemia, POP-ENF-001, higiene"
          icon={<Search className="size-5" />}
          autoComplete="off"
        />
        <div role="group" aria-label="Filtrar por situação" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {CHIPS.filter((c) => canManage || c.id === 'todos' || c.id === 'vigente' || c.id === 'vencendo').map((c) => {
            const on = chip === c.id
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => setChip(c.id)}
                className={cx(
                  'inline-flex min-h-[var(--tap)] shrink-0 items-center gap-2 rounded-full border-[1.5px] px-4 text-sm font-semibold',
                  on ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong bg-surface text-ink hover:bg-surface-2',
                )}
              >
                {c.label}
                <span className={cx('rounded-full px-2 text-xs font-bold', on ? 'bg-white/20' : 'bg-surface-2 text-ink-2')}>{counts[c.id]}</span>
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SelectInput hideOptional label="Categoria" value={cat} onChange={(e) => setCat(e.target.value)} placeholder="Todas as categorias" options={categories.map((c) => ({ value: c, label: c }))} />
          <SelectInput hideOptional label="Responsável" value={resp} onChange={(e) => setResp(e.target.value)} placeholder="Todos" options={responsibles.map((r) => ({ value: r, label: STAFF.find((s) => s.id === r)?.name ?? r }))} />
          <SelectInput
            hideOptional
            label="Ordenar por"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            options={[
              { value: 'titulo', label: 'Título (A a Z)' },
              { value: 'validade', label: 'Validade (mais próxima)' },
              { value: 'atualizacao', label: 'Atualização (mais recente)' },
            ]}
          />
        </div>
      </div>

      {status === 'loading' && <SkeletonList count={5} />}
      {status === 'error' && <ErrorState onRetry={retry} />}
      {status === 'ready' && pops.length === 0 && (
        <EmptyState
          icon={<FileText />}
          title="Nenhum POP cadastrado"
          description="Quando houver procedimentos cadastrados, eles aparecerão aqui para consulta rápida."
          action={canManage ? <Button to="/pop/novo" leftIcon={<Plus className="size-5" />}>Cadastrar POP</Button> : undefined}
        />
      )}
      {status === 'ready' && pops.length > 0 && rows.length === 0 && (
        <EmptyState
          icon={<Search />}
          title="Nenhum POP encontrado"
          description="Nenhum procedimento corresponde à busca ou aos filtros escolhidos."
          action={<Button variant="secondary" leftIcon={<X className="size-5" />} onClick={clear}>Limpar filtros</Button>}
        />
      )}
      {status === 'ready' && rows.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink-2" aria-live="polite">
            {plural(rows.length, 'procedimento', 'procedimentos')}
            {filtered && ' com os filtros atuais'}
          </p>
          <DataTable
            caption="Lista de POPs"
            columns={columns}
            rows={rows}
            rowKey={(p) => p.id}
            href={(p) => `/pop/${p.id}`}
            renderCard={(p) => (
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-primary">{p.code}</span>
                  <Badge tone="petrol">v{p.version}</Badge>
                </div>
                <p className="text-lg font-bold leading-snug text-ink">{p.title}</p>
                <p className="flex items-center gap-1.5 text-sm text-ink-2"><ListChecks className="size-4 shrink-0" aria-hidden />{p.category}</p>
                <div className="flex flex-wrap gap-1.5"><PopValidityBadge pop={p} /><PopStatusBadge status={p.status} /></div>
                <p className="text-sm text-ink-2">Responsável: {staffName(p.responsibleId)}</p>
                <p className="text-sm text-ink-2">Validade: {formatDate(p.validUntil)}</p>
              </div>
            )}
          />
        </div>
      )}
    </div>
  )
}
