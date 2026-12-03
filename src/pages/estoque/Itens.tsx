import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeftRight, Package, Pencil, Plus, Power, Search, Snowflake, ShieldCheck } from 'lucide-react'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { API_GAP, useSupply } from '@/state/supply'
import { useSupplyLoad } from '@/state/store'
import { DENIED_REASON } from '@/lib/permissions'
import { daysToExpiry, ITEM_KIND_LABEL, itemLabel, lotExpiry, stockLevel, sumQty, usableQty, worstExpiry } from '@/lib/supply'
import type { StockItem, StockLocation } from '@/lib/supply-types'
import { formatDate } from '@/lib/format'
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, DataTable, EmptyState, ErrorState, KeyValue, Pagination, SectionTitle, SelectInput, Sheet, SkeletonList, TextInput, useToast, type Column } from '@/components/ui'
import { ExpiryBadge, KIND_OPTIONS, LevelBadge, LOCATION_OPTIONS, MovementList, qty, unitOf } from './shared'

const PAGE = 15

interface Draft {
  name: string
  kind: StockItem['kind']
  unit: string
  minQty: string
  location: StockLocation
  strength: string
  form: string
  activeIngredient: string
  controlled: boolean
  coldChain: boolean
}
const emptyDraft: Draft = { name: '', kind: 'insumo_enfermagem', unit: 'unidade', minQty: '0', location: 'Almoxarifado central', strength: '', form: '', activeIngredient: '', controlled: false, coldChain: false }

function ItemForm({ item, onClose }: { item?: StockItem; onClose: () => void }) {
  const supply = useSupply()
  const toast = useToast()
  const [d, setD] = useState<Draft>(
    item ? { name: item.name, kind: item.kind, unit: item.unit, minQty: String(item.minQty), location: item.location, strength: item.strength ?? '', form: item.form ?? '', activeIngredient: item.activeIngredient ?? '', controlled: !!item.controlled, coldChain: !!item.coldChain } : emptyDraft,
  )
  const [err, setErr] = useState<string>()
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))
  const med = d.kind === 'medicamento'

  const submit = async () => {
    const minQty = Number(d.minQty)
    if (d.name.trim().length < 2) return setErr('Informe o nome do item.')
    if (!d.unit.trim()) return setErr('Informe a unidade (ex.: caixa, frasco, comprimido).')
    if (!Number.isFinite(minQty) || minQty < 0) return setErr('O estoque mínimo deve ser zero ou maior.')
    const r = await supply.saveItem({
      id: item?.id,
      name: d.name.trim(),
      kind: d.kind,
      unit: d.unit.trim(),
      minQty,
      location: d.location,
      strength: med ? d.strength.trim() || undefined : undefined,
      form: med ? d.form.trim() || undefined : undefined,
      activeIngredient: med ? d.activeIngredient.trim() || undefined : undefined,
      controlled: med ? d.controlled : undefined,
      coldChain: d.coldChain || undefined,
    })
    if (!r.ok) return setErr(r.error)
    toast.success(item ? 'Item atualizado' : 'Item cadastrado', d.name.trim())
    onClose()
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={item ? 'Editar item' : 'Novo item'}
      variant="drawer"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit}>{item ? 'Salvar alterações' : 'Cadastrar item'}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        {err && <Alert tone="danger" title="Revise o cadastro">{err}</Alert>}
        <TextInput label="Nome do item" required value={d.name} onChange={(e) => set('name', e.target.value)} data-autofocus />
        <SelectInput label="Categoria" required value={d.kind} onChange={(e) => set('kind', e.target.value as StockItem['kind'])} options={KIND_OPTIONS} />
        {med && (
          <>
            <TextInput label="Princípio ativo" value={d.activeIngredient} onChange={(e) => set('activeIngredient', e.target.value)} />
            <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
              <TextInput label="Concentração" value={d.strength} onChange={(e) => set('strength', e.target.value)} placeholder="Ex.: 50 mg" />
              <TextInput label="Forma farmacêutica" value={d.form} onChange={(e) => set('form', e.target.value)} placeholder="Ex.: Comprimido" />
            </div>
          </>
        )}
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
          <TextInput label="Unidade de controle" required value={d.unit} onChange={(e) => set('unit', e.target.value)} placeholder="Ex.: caixa" />
          <TextInput label="Estoque mínimo" required type="number" inputMode="numeric" min={0} value={d.minQty} onChange={(e) => set('minQty', e.target.value)} />
        </div>
        <SelectInput label="Local de armazenamento" required value={d.location} onChange={(e) => set('location', e.target.value as StockLocation)} options={LOCATION_OPTIONS} />
        <div className="space-y-2">
          {med && <Checkbox checked={d.controlled} onChange={(v) => set('controlled', v)} label="Medicamento controlado" description="Saídas, ajustes e descartes exigem conferência de outro profissional." />}
          <Checkbox checked={d.coldChain} onChange={(v) => set('coldChain', v)} label="Armazenamento refrigerado (2 a 8 °C)" />
        </div>
        <p className="text-sm text-ink-3">O saldo é alterado apenas por movimentações e inventários, nunca pelo cadastro.</p>
      </div>
    </Sheet>
  )
}

function ItemDetail({ item, onClose, onEdit }: { item: StockItem; onClose: () => void; onEdit: () => void }) {
  const can = useCan()
  const supply = useSupply()
  const toast = useToast()
  const [movements] = useCollection('movements')
  const [items] = useCollection('stockItems')
  const [confirm, setConfirm] = useState(false)
  const history = useMemo(() => movements.filter((m) => m.itemId === item.id).slice(0, 15), [movements, item.id])
  const lots = [...item.lots].sort((a, b) => a.expiry.localeCompare(b.expiry))
  const level = stockLevel(item)
  const manage = can('estoque.manage') ? undefined : DENIED_REASON
  const mover = can('estoque.movimentar') ? undefined : DENIED_REASON

  const toggle = async () => {
    const r = await supply.setItemActive(item.id, !item.active)
    setConfirm(false)
    if (!r.ok) return toast.error('Não foi possível alterar', r.error)
    toast.success(item.active ? 'Item inativado' : 'Item reativado', itemLabel(item))
  }

  return (
    <>
      <Sheet
        open
        onClose={onClose}
        title={itemLabel(item)}
        description={`${ITEM_KIND_LABEL[item.kind]} · ${item.location}`}
        variant="drawer"
        size="lg"
        footer={
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <Button variant="secondary" leftIcon={<Pencil className="size-5" />} onClick={onEdit} lockedReason={manage ?? API_GAP}>Editar</Button>
            <Button variant="secondary" leftIcon={<Power className="size-5" />} onClick={() => setConfirm(true)} lockedReason={manage ?? API_GAP}>{item.active ? 'Inativar' : 'Reativar'}</Button>
            <Button to={`/estoque/movimentacoes?novo=1&item=${item.id}`} leftIcon={<ArrowLeftRight className="size-5" />} disabled={!item.active} lockedReason={mover}>Registrar movimentação</Button>
          </div>
        }
      >
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {!item.active && <Badge tone="neutral">Inativo</Badge>}
            <LevelBadge level={level} />
            <ExpiryBadge state={worstExpiry(item)} />
            {item.controlled && <Badge tone="petrol" icon={<ShieldCheck />}>Controlado</Badge>}
            {item.coldChain && <Badge tone="teal" icon={<Snowflake />}>Refrigerado</Badge>}
          </div>
          <KeyValue
            items={[
              { label: 'Saldo total', value: `${qty(sumQty(item))} ${unitOf(item, sumQty(item))}` },
              { label: 'Saldo utilizável (na validade)', value: `${qty(usableQty(item))} ${unitOf(item, usableQty(item))}` },
              { label: 'Estoque mínimo', value: `${qty(item.minQty)} ${unitOf(item, item.minQty)}` },
              { label: 'Local', value: item.location },
              ...(item.activeIngredient ? [{ label: 'Princípio ativo', value: item.activeIngredient }] : []),
              ...(item.form ? [{ label: 'Forma', value: item.form }] : []),
            ]}
          />
          <section>
            <SectionTitle level={3} title="Lotes (ordem FEFO)" description="O primeiro a vencer é o primeiro a sair. Lotes vencidos não saem por saída: use descarte." />
            {lots.length === 0 ? (
              <p className="text-ink-2">Nenhum lote registrado. Registre uma entrada para criar o primeiro lote.</p>
            ) : (
              <ul className="space-y-2">
                {lots.map((l) => (
                  <li key={l.id} className="flex min-w-0 flex-col gap-1.5 rounded-[var(--r-md)] border border-line bg-surface-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="min-w-0">
                      <span className="block font-semibold text-ink">Lote {l.code}</span>
                      <span className="block break-words text-sm text-ink-3">
                        Validade {formatDate(l.expiry + 'T12:00:00')}
                        {l.supplier && <> · {l.supplier}</>}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-lg font-extrabold tabular-nums text-ink">
                        {qty(l.qty)} <span className="text-sm font-semibold text-ink-3">{unitOf(item, l.qty)}</span>
                      </span>
                      {l.qty > 0 ? <ExpiryBadge state={lotExpiry(l)} days={daysToExpiry(l.expiry)} /> : <Badge tone="neutral">Sem saldo</Badge>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <SectionTitle level={3} title="Histórico do item" description="Registros imutáveis, do mais recente ao mais antigo." />
            {history.length === 0 ? <p className="text-ink-2">Sem movimentações para este item.</p> : <MovementList movements={history} items={items} showItem={false} />}
          </section>
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        onCancel={() => setConfirm(false)}
        onConfirm={toggle}
        tone={item.active ? 'warn' : 'info'}
        title={item.active ? 'Inativar este item?' : 'Reativar este item?'}
        description={item.active ? 'O item deixa de aparecer nos alertas e não poderá ser movimentado. O histórico é mantido. Só é possível inativar com saldo zerado.' : 'O item volta a aparecer nas listas e pode ser movimentado.'}
        confirmLabel={item.active ? 'Inativar item' : 'Reativar item'}
      />
    </>
  )
}

export default function Itens() {
  const { status, retry } = useSupplyLoad('estoque')
  const can = useCan()
  const [items] = useCollection('stockItems')
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('')
  const [loc, setLoc] = useState('')
  const [level, setLevel] = useState('')
  const [expiry, setExpiry] = useState('')
  const [state, setState] = useState('ativos')
  const [page, setPage] = useState(1)
  const [form, setForm] = useState<{ item?: StockItem } | null>(null)

  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const rows = useMemo(
    () =>
      items
        .filter((i) => (state === 'todos' ? true : state === 'ativos' ? i.active : !i.active))
        .filter((i) => !kind || i.kind === kind)
        .filter((i) => !loc || i.location === loc)
        .filter((i) => !level || stockLevel(i) === level)
        .filter((i) => !expiry || worstExpiry(i) === expiry)
        .filter((i) => !q.trim() || norm(`${itemLabel(i)} ${i.activeIngredient ?? ''} ${i.lots.map((l) => l.code).join(' ')}`).includes(norm(q.trim())))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [items, q, kind, loc, level, expiry, state],
  )
  useEffect(() => setPage(1), [q, kind, loc, level, expiry, state])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE))
  const shown = rows.slice((page - 1) * PAGE, page * PAGE)
  const selected = items.find((i) => i.id === params.get('item'))
  const closeDetail = () => setParams({}, { replace: true })
  const filtered = !!(q || kind || loc || level || expiry || state !== 'ativos')

  const columns: Column<StockItem>[] = [
    {
      key: 'item',
      header: 'Item',
      cell: (i) => (
        <span className="block min-w-0">
          <span className="block break-words font-semibold text-ink">{itemLabel(i)}</span>
          <span className="block text-sm text-ink-3">{ITEM_KIND_LABEL[i.kind]}</span>
        </span>
      ),
    },
    { key: 'loc', header: 'Local', cell: (i) => <span className="text-ink-2">{i.location}</span> },
    { key: 'saldo', header: 'Saldo / mínimo', cell: (i) => <span className="tabular-nums text-ink">{qty(sumQty(i))} / {qty(i.minQty)} <span className="text-ink-3">{unitOf(i, i.minQty)}</span></span> },
    { key: 'sit', header: 'Situação', cell: (i) => <span className="flex flex-wrap gap-1.5">{!i.active ? <Badge tone="neutral">Inativo</Badge> : <LevelBadge level={stockLevel(i)} />}</span> },
    { key: 'val', header: 'Validade', cell: (i) => <ExpiryBadge state={worstExpiry(i)} /> },
  ]

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1 sm:max-w-md">
          <TextInput label="Buscar item" icon={<Search className="size-5" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, princípio ativo ou lote" type="search" />
        </div>
        <Button leftIcon={<Plus className="size-5" />} onClick={() => setForm({})} lockedReason={can('estoque.manage') ? undefined : DENIED_REASON}>Novo item</Button>
      </div>

      <div className="filters grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-5">
        <SelectInput label="Categoria" value={kind} onChange={(e) => setKind(e.target.value)} options={KIND_OPTIONS} placeholder="Todas" />
        <SelectInput label="Local" value={loc} onChange={(e) => setLoc(e.target.value)} options={LOCATION_OPTIONS} placeholder="Todos" />
        <SelectInput label="Situação do saldo" value={level} onChange={(e) => setLevel(e.target.value)} options={[{ value: 'zerado', label: 'Zerado' }, { value: 'baixo', label: 'Abaixo do mínimo' }, { value: 'ok', label: 'Estoque ok' }]} placeholder="Todas" />
        <SelectInput label="Validade" value={expiry} onChange={(e) => setExpiry(e.target.value)} options={[{ value: 'vencido', label: 'Com lote vencido' }, { value: 'vencendo', label: 'Vencendo em 60 dias' }, { value: 'ok', label: 'Na validade' }]} placeholder="Todas" />
        <SelectInput label="Cadastro" value={state} onChange={(e) => setState(e.target.value)} options={[{ value: 'ativos', label: 'Ativos' }, { value: 'inativos', label: 'Inativos' }, { value: 'todos', label: 'Todos' }]} />
      </div>

      {status === 'loading' && <SkeletonList count={5} />}
      {status === 'error' && <ErrorState onRetry={retry} />}
      {status === 'ready' && (
        <>
          <p className="text-sm text-ink-2" aria-live="polite">{rows.length} {rows.length === 1 ? 'item encontrado' : 'itens encontrados'}</p>
          {rows.length === 0 ? (
            <EmptyState
              icon={<Package />}
              title={filtered ? 'Nenhum item com esses filtros' : 'Nenhum item cadastrado'}
              description={filtered ? 'Ajuste a busca ou limpe os filtros.' : 'Cadastre o primeiro item para começar o controle.'}
              action={filtered ? <Button variant="secondary" onClick={() => { setQ(''); setKind(''); setLoc(''); setLevel(''); setExpiry(''); setState('ativos') }}>Limpar filtros</Button> : undefined}
            />
          ) : (
            <>
              <DataTable
                caption="Itens do estoque"
                columns={columns}
                rows={shown}
                rowKey={(i) => i.id}
                href={(i) => `/estoque/itens?item=${i.id}`}
                renderCard={(i) => (
                  <div className="min-w-0 space-y-2">
                    <div>
                      <p className="break-words font-semibold text-ink">{itemLabel(i)}</p>
                      <p className="text-sm text-ink-3">{ITEM_KIND_LABEL[i.kind]} · {i.location}</p>
                    </div>
                    <p className="text-sm text-ink-2">
                      Saldo <strong className="tabular-nums text-ink">{qty(sumQty(i))}</strong> · mínimo <span className="tabular-nums">{qty(i.minQty)}</span> {unitOf(i, i.minQty)}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {!i.active ? <Badge tone="neutral">Inativo</Badge> : <LevelBadge level={stockLevel(i)} />}
                      <ExpiryBadge state={worstExpiry(i)} />
                    </div>
                  </div>
                )}
              />
              <Pagination page={page} pageCount={pageCount} onChange={setPage} total={rows.length} pageSize={PAGE} />
            </>
          )}
        </>
      )}

      {params.get('item') && !selected && status === 'ready' && (
        <Card>
          <p className="text-ink-2">O item solicitado não foi encontrado. <Link to="/estoque/itens" className="font-bold text-primary underline">Limpar seleção</Link></p>
        </Card>
      )}
      {selected && !form && <ItemDetail item={selected} onClose={closeDetail} onEdit={() => setForm({ item: selected })} />}
      {form && <ItemForm item={form.item} onClose={() => setForm(null)} />}
    </div>
  )
}
