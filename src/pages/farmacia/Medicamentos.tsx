import { useMemo, useState } from 'react'
import { Eye, Pencil, Pill, Plus, Search } from 'lucide-react'
import { Alert, Button, DataTable, EmptyState, ErrorState, KeyValue, ReadOnlyNotice, SectionTitle, SelectInput, Sheet, SkeletonList, Switch, TextInput, useToast, Badge, type Column } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { API_GAP, useSupply } from '@/state/supply'
import { useSupplyLoad } from '@/state/store'
import { DENIED_REASON } from '@/lib/permissions'
import { daysToExpiry, lotExpiry, stockLevel, sumQty, usableQty, worstExpiry } from '@/lib/supply'
import type { StockItem, StockLocation } from '@/lib/supply-types'
import { formatDate, plural } from '@/lib/format'
import { ColdBadge, ControlledBadge, ExpiryBadge, LOCATIONS, LevelBadge, MED_FORMS, MED_UNITS, medLabel, norm } from './shared'

interface Form {
  id?: string
  name: string
  activeIngredient: string
  form: string
  strength: string
  unit: string
  minQty: string
  location: StockLocation
  controlled: boolean
  coldChain: boolean
}
const EMPTY: Form = { name: '', activeIngredient: '', form: 'Comprimido', strength: '', unit: 'comprimido', minQty: '0', location: 'Farmácia', controlled: false, coldChain: false }

export default function Medicamentos() {
  const { status, retry } = useSupplyLoad('farmacia')
  const [stock] = useCollection('stockItems')
  const can = useCan()
  const supply = useSupply()
  const toast = useToast()
  const canManage = can('estoque.manage') || can('farmacia.dispensar')

  const [q, setQ] = useState('')
  const [ctrl, setCtrl] = useState('')
  const [cold, setCold] = useState('')
  const [level, setLevel] = useState('')
  const [form, setForm] = useState<Form | null>(null)
  const [errors, setErrors] = useState<{ name?: string; minQty?: string; unit?: string }>({})
  const [saving, setSaving] = useState(false)
  const [detailId, setDetailId] = useState<string | null>(null)

  const meds = useMemo(() => stock.filter((i) => i.kind === 'medicamento'), [stock])
  const rows = useMemo(() => {
    const nq = norm(q.trim())
    return meds
      .filter((i) => {
        if (nq && !norm(`${i.name} ${i.activeIngredient ?? ''} ${i.strength ?? ''} ${i.form ?? ''}`).includes(nq)) return false
        if (ctrl && !!i.controlled !== (ctrl === 'sim')) return false
        if (cold && !!i.coldChain !== (cold === 'sim')) return false
        if (level === 'baixo' && stockLevel(i) !== 'baixo') return false
        if (level === 'zerado' && stockLevel(i) !== 'zerado') return false
        if (level === 'ok' && stockLevel(i) !== 'ok') return false
        if (level === 'vencendo' && worstExpiry(i) !== 'vencendo') return false
        if (level === 'vencido' && worstExpiry(i) !== 'vencido') return false
        return true
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [meds, q, ctrl, cold, level])
  const filtering = !!(q || ctrl || cold || level)
  const clear = () => (setQ(''), setCtrl(''), setCold(''), setLevel(''))
  const detail = meds.find((i) => i.id === detailId)

  const openNew = () => (setErrors({}), setForm(EMPTY))
  const openEdit = (i: StockItem) => {
    setErrors({})
    setForm({ id: i.id, name: i.name, activeIngredient: i.activeIngredient ?? '', form: i.form ?? 'Comprimido', strength: i.strength ?? '', unit: i.unit, minQty: String(i.minQty), location: i.location, controlled: !!i.controlled, coldChain: !!i.coldChain })
  }
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const save = async () => {
    if (!form) return
    const e: typeof errors = {}
    const min = Number(form.minQty)
    if (form.name.trim().length < 2) e.name = 'Informe o nome do medicamento.'
    if (!form.unit.trim()) e.unit = 'Informe a unidade.'
    if (form.minQty === '' || !(min >= 0)) e.minQty = 'Informe zero ou um número maior.'
    setErrors(e)
    if (Object.keys(e).length) return
    setSaving(true)
    const r = await supply.saveItem({ id: form.id, name: form.name.trim(), kind: 'medicamento', activeIngredient: form.activeIngredient.trim() || undefined, form: form.form, strength: form.strength.trim() || undefined, unit: form.unit.trim(), minQty: min, location: form.location, controlled: form.controlled, coldChain: form.coldChain })
    setSaving(false)
    if (!r.ok) return toast.error('Não foi possível salvar', r.error)
    toast.success(form.id ? 'Medicamento atualizado' : 'Medicamento cadastrado', medLabel({ name: form.name.trim(), strength: form.strength.trim() || undefined }))
    setForm(null)
  }

  const flags = (i: StockItem) => (
    <div className="flex flex-wrap gap-1.5">
      {i.controlled && <ControlledBadge />}
      {i.coldChain && <ColdBadge />}
      {!i.active && <Badge tone="neutral">Inativo</Badge>}
    </div>
  )
  const view = (i: StockItem) => (
    <Button size="sm" variant="secondary" leftIcon={<Eye className="size-4" />} onClick={() => setDetailId(i.id)}>
      Ver detalhes
    </Button>
  )

  const columns: Column<StockItem>[] = [
    { key: 'name', header: 'Medicamento', cell: (i) => <div><p className="font-semibold text-ink">{medLabel(i)}</p><p className="text-sm text-ink-3">{[i.activeIngredient, i.form].filter(Boolean).join(' · ')}</p></div> },
    { key: 'flags', header: 'Características', cell: flags },
    { key: 'qty', header: 'Saldo', cell: (i) => <span className="tabular-nums text-ink">{usableQty(i)} / mín. {i.minQty} <span className="text-ink-3">{i.unit}(s)</span></span> },
    { key: 'lvl', header: 'Situação', cell: (i) => <div className="flex flex-wrap gap-1.5"><LevelBadge item={i} />{worstExpiry(i) !== 'ok' && <ExpiryBadge state={worstExpiry(i)} />}</div> },
    { key: 'act', header: 'Ações', cell: view },
  ]
  const renderCard = (i: StockItem) => (
    <div className="min-w-0 space-y-2">
      <div>
        <p className="font-semibold text-ink">{medLabel(i)}</p>
        <p className="text-sm text-ink-3">{[i.activeIngredient, i.form].filter(Boolean).join(' · ')}</p>
      </div>
      {flags(i)}
      <p className="text-sm text-ink-2"><span className="tabular-nums font-semibold">{usableQty(i)}</span> utilizáveis · mínimo {i.minQty} {i.unit}(s)</p>
      <div className="flex flex-wrap gap-1.5"><LevelBadge item={i} />{worstExpiry(i) !== 'ok' && <ExpiryBadge state={worstExpiry(i)} />}</div>
      {view(i)}
    </div>
  )

  if (status === 'loading') return <SkeletonList count={5} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle title="Catálogo de medicamentos" description="Os mesmos itens do estoque, filtrados por medicamento." />
        <Button leftIcon={<Plus className="size-5" />} onClick={openNew} lockedReason={canManage ? undefined : DENIED_REASON}>Cadastrar medicamento</Button>
      </div>
      {!canManage && <ReadOnlyNotice>Seu perfil pode consultar o catálogo, mas não cadastrar ou editar medicamentos.</ReadOnlyNotice>}

      <div className="grid grid-cols-1 min-w-0 gap-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 sm:grid-cols-2 lg:grid-cols-4" data-surface>
        <TextInput className="sm:col-span-2 lg:col-span-1" label="Buscar" type="search" icon={<Search className="size-5" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou princípio ativo" autoComplete="off" />
        <SelectInput label="Controlado" value={ctrl} onChange={(e) => setCtrl(e.target.value)} options={[{ value: '', label: 'Todos' }, { value: 'sim', label: 'Somente controlados' }, { value: 'nao', label: 'Não controlados' }]} />
        <SelectInput label="Cadeia fria" value={cold} onChange={(e) => setCold(e.target.value)} options={[{ value: '', label: 'Todos' }, { value: 'sim', label: 'Somente cadeia fria' }, { value: 'nao', label: 'Sem cadeia fria' }]} />
        <SelectInput label="Situação do estoque" value={level} onChange={(e) => setLevel(e.target.value)} options={[{ value: '', label: 'Todas' }, { value: 'ok', label: 'Estoque adequado' }, { value: 'baixo', label: 'Abaixo do mínimo' }, { value: 'zerado', label: 'Sem estoque' }, { value: 'vencendo', label: 'Lote vencendo' }, { value: 'vencido', label: 'Lote vencido' }]} />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Pill />} title={filtering ? 'Nenhum medicamento encontrado' : 'Nenhum medicamento cadastrado'} description={filtering ? 'Tente outro termo ou limpe os filtros.' : 'Cadastre o primeiro medicamento do catálogo.'} action={filtering ? <Button variant="secondary" onClick={clear}>Limpar filtros</Button> : undefined} />
      ) : (
        <>
          <p className="text-sm text-ink-2" aria-live="polite">{plural(rows.length, 'medicamento', 'medicamentos')}</p>
          <DataTable caption="Medicamentos" columns={columns} rows={rows} rowKey={(i) => i.id} renderCard={renderCard} />
        </>
      )}

      <Sheet
        open={!!detail}
        onClose={() => setDetailId(null)}
        title={detail ? medLabel(detail) : 'Medicamento'}
        description={detail ? [detail.activeIngredient, detail.form].filter(Boolean).join(' · ') : undefined}
        size="lg"
        footer={detail && <div className="flex justify-end"><Button variant="secondary" leftIcon={<Pencil className="size-5" />} onClick={() => (setDetailId(null), openEdit(detail))} lockedReason={canManage ? API_GAP : DENIED_REASON}>Editar cadastro</Button></div>}
      >
        {detail && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-1.5">{flags(detail)}<LevelBadge item={detail} /></div>
            <KeyValue items={[
              { label: 'Saldo total', value: `${sumQty(detail)} ${detail.unit}(s)` },
              { label: 'Saldo utilizável', value: `${usableQty(detail)} ${detail.unit}(s)` },
              { label: 'Estoque mínimo', value: `${detail.minQty} ${detail.unit}(s)` },
              { label: 'Local', value: detail.location },
            ]} />
            <KeyValue items={[
              { label: 'Próxima validade', value: (() => { const l = detail.lots.filter((x) => x.qty > 0).sort((x, y) => x.expiry.localeCompare(y.expiry))[0]; return l ? formatDate(l.expiry + 'T12:00:00') : 'Sem saldo' })() },
              { label: 'Situação de validade', value: <ExpiryBadge state={worstExpiry(detail)} /> },
            ]} />
            <Alert tone="info">Movimentações de entrada, ajuste e descarte são feitas no módulo Estoque.</Alert>
          </div>
        )}
      </Sheet>

      <Sheet
        open={!!form}
        onClose={() => !saving && setForm(null)}
        title={form?.id ? 'Editar medicamento' : 'Cadastrar medicamento'}
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setForm(null)} disabled={saving}>Cancelar</Button>
            <Button onClick={save} loading={saving}>{form?.id ? 'Salvar alterações' : 'Cadastrar'}</Button>
          </div>
        }
      >
        {form && (
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <TextInput className="sm:col-span-2" label="Nome" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} />
            <TextInput label="Princípio ativo" value={form.activeIngredient} onChange={(e) => set('activeIngredient', e.target.value)} />
            <TextInput label="Concentração" value={form.strength} onChange={(e) => set('strength', e.target.value)} placeholder="Ex.: 50 mg" />
            <SelectInput label="Forma farmacêutica" value={form.form} onChange={(e) => set('form', e.target.value)} options={MED_FORMS} />
            <SelectInput label="Unidade de estoque" required value={form.unit} onChange={(e) => set('unit', e.target.value)} options={MED_UNITS} error={errors.unit} />
            <TextInput label="Estoque mínimo" required type="number" inputMode="numeric" min={0} value={form.minQty} onChange={(e) => set('minQty', e.target.value)} error={errors.minQty} />
            <SelectInput label="Local" value={form.location} onChange={(e) => set('location', e.target.value as StockLocation)} options={LOCATIONS} />
            <div className="sm:col-span-2">
              <Switch label="Medicamento controlado" description="Exige conferência de um segundo profissional." checked={form.controlled} onChange={(v) => set('controlled', v)} />
              <Switch label="Cadeia fria" description="Armazenar entre 2 e 8 °C." checked={form.coldChain} onChange={(v) => set('coldChain', v)} />
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}
