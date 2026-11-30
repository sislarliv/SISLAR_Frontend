import { useMemo, useState } from 'react'
import { Plus, Search, Truck } from 'lucide-react'
import { Alert, Button, DataTable, EmptyState, ErrorState, Pagination, ReadOnlyNotice, SearchSelect, SectionTitle, SelectInput, Sheet, SkeletonList, Textarea, TextInput, useToast, type Column } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useLoadState } from '@/hooks/useLoadState'
import { staffName } from '@/data/staff'
import { DENIED_REASON } from '@/lib/permissions'
import { fefoLots, lotExpiry, usableQty } from '@/lib/supply'
import type { Dispensation } from '@/lib/supply-types'
import { diffDays, formatDate, formatDateTime, plural } from '@/lib/format'
import { ControlledBadge, ExpiryBadge, PATIENT_FILTER_OPTIONS, PATIENT_OPTIONS, checkerOptions, medLabel, norm, patientName } from './shared'

const PAGE = 10
interface Form {
  patientId: string
  itemId: string
  qty: string
  prescriptionId: string
  checkerId: string
  note: string
}
const EMPTY: Form = { patientId: '', itemId: '', qty: '', prescriptionId: '', checkerId: '', note: '' }

export default function Dispensacoes() {
  const { status, retry } = useLoadState('farmacia:dispensacoes')
  const [dispensations] = useCollection('dispensations')
  const [stock] = useCollection('stockItems')
  const [prescriptions] = useCollection('prescriptions')
  const can = useCan()
  const { user } = useSession()
  const supply = useSupply()
  const toast = useToast()
  const canDispense = can('farmacia.dispensar')

  const [q, setQ] = useState('')
  const [patientId, setPatientId] = useState('')
  const [period, setPeriod] = useState('')
  const [ctrl, setCtrl] = useState('')
  const [page, setPage] = useState(1)
  const [form, setForm] = useState<Form | null>(null)
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [saving, setSaving] = useState(false)

  const itemOf = (id: string) => stock.find((i) => i.id === id)
  const meds = useMemo(() => stock.filter((i) => i.kind === 'medicamento' && i.active), [stock])
  const medOptions = useMemo(() => meds.map((i) => ({ value: i.id, label: medLabel(i), description: `${usableQty(i)} ${i.unit}(s) utilizáveis${i.controlled ? ' · controlado' : ''}` })), [meds])

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    return dispensations
      .filter((d) => {
        const it = stock.find((i) => i.id === d.itemId)
        if (patientId && d.patientId !== patientId) return false
        if (period && -diffDays(d.at) > Number(period)) return false
        if (ctrl === 'sim' && !it?.controlled) return false
        if (nq && !norm(`${patientName(d.patientId)} ${it ? medLabel(it) : ''}`).includes(nq)) return false
        return true
      })
      .sort((a, b) => +new Date(b.at) - +new Date(a.at))
  }, [dispensations, stock, q, patientId, period, ctrl])
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE))
  const cur = Math.min(page, pageCount)
  const visible = rows.slice((cur - 1) * PAGE, cur * PAGE)
  const filtering = !!(q || patientId || period || ctrl)
  const clear = () => (setQ(''), setPatientId(''), setPeriod(''), setCtrl(''), setPage(1))

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))
  const item = form ? itemOf(form.itemId) : undefined
  const qty = form ? Number(form.qty) : 0
  const rxOptions = useMemo(
    () =>
      prescriptions
        .filter((p) => p.status === 'ativa' && (!form?.patientId || p.patientId === form.patientId) && (!form?.itemId || p.itemId === form.itemId))
        .map((p) => ({ value: p.id, label: `${form?.patientId ? '' : patientName(p.patientId) + ' · '}${itemOf(p.itemId) ? medLabel(itemOf(p.itemId)!) : 'Medicamento'} · ${p.dose}` })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [prescriptions, form?.patientId, form?.itemId, stock],
  )

  const plan = useMemo(() => {
    if (!item || !Number.isInteger(qty) || qty <= 0) return null
    let left = qty
    const used: { id: string; code: string; expiry: string; take: number; qty: number }[] = []
    for (const l of fefoLots(item)) {
      if (left <= 0) break
      const take = Math.min(left, l.qty)
      used.push({ id: l.id, code: l.code, expiry: l.expiry, take, qty: l.qty })
      left -= take
    }
    return { used, short: left }
  }, [item, qty])

  const pickRx = (id: string) => {
    const rx = prescriptions.find((p) => p.id === id)
    setForm((f) => (f ? { ...f, prescriptionId: id, patientId: rx?.patientId ?? f.patientId, itemId: rx?.itemId ?? f.itemId } : f))
  }

  const save = () => {
    if (!form) return
    const e: typeof errors = {}
    if (!form.patientId) e.patientId = 'Selecione o morador.'
    if (!form.itemId) e.itemId = 'Selecione o medicamento.'
    if (!Number.isInteger(qty) || qty <= 0) e.qty = 'Informe uma quantidade inteira maior que zero.'
    else if (plan && plan.short > 0) e.qty = `Saldo utilizável insuficiente: faltam ${plan.short} ${item!.unit}(s).`
    if (item?.controlled && (!form.checkerId || form.checkerId === user?.id)) e.checkerId = 'Selecione outro profissional para conferir este medicamento controlado.'
    setErrors(e)
    if (Object.keys(e).length) return
    setSaving(true)
    const r = supply.dispense({ patientId: form.patientId, itemId: form.itemId, qty, prescriptionId: form.prescriptionId || undefined, byId: user!.id, checkerId: item?.controlled ? form.checkerId : undefined, note: form.note.trim() || undefined })
    setSaving(false)
    if (!r.ok) return toast.error('Não foi possível dispensar', r.error)
    toast.success('Dispensação registrada', `${qty} ${item!.unit}(s) para ${patientName(form.patientId)}.`)
    setForm(null)
  }

  const itemName = (d: Dispensation) => {
    const it = itemOf(d.itemId)
    return it ? medLabel(it) : 'Medicamento'
  }
  const who = (d: Dispensation) => `${staffName(d.byId)}${d.checkerId ? `, conferido por ${staffName(d.checkerId)}` : ''}`

  const columns: Column<Dispensation>[] = [
    { key: 'at', header: 'Data e hora', cell: (d) => <span className="whitespace-nowrap tabular-nums text-ink-2">{formatDateTime(d.at)}</span> },
    { key: 'pt', header: 'Morador', cell: (d) => <span className="font-semibold text-ink">{patientName(d.patientId)}</span> },
    { key: 'med', header: 'Medicamento', cell: (d) => <span className="flex flex-wrap items-center gap-1.5 text-ink">{itemName(d)}{itemOf(d.itemId)?.controlled && <ControlledBadge />}</span> },
    { key: 'qty', header: 'Quantidade', cell: (d) => <span className="tabular-nums text-ink">{d.qty} {itemOf(d.itemId)?.unit}(s)</span> },
    { key: 'by', header: 'Responsável', cell: (d) => <span className="text-ink-2">{who(d)}</span> },
  ]
  const renderCard = (d: Dispensation) => (
    <div className="min-w-0 space-y-1.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold text-ink">{patientName(d.patientId)}</p>
        <span className="text-sm tabular-nums text-ink-3">{formatDateTime(d.at)}</span>
      </div>
      <p className="flex flex-wrap items-center gap-1.5 text-ink">{itemName(d)}{itemOf(d.itemId)?.controlled && <ControlledBadge />}</p>
      <p className="text-sm text-ink-2"><span className="tabular-nums font-semibold">{d.qty}</span> {itemOf(d.itemId)?.unit}(s)</p>
      <p className="text-sm text-ink-3">{who(d)}</p>
      {d.note && <p className="text-sm text-ink-2">Obs.: {d.note}</p>}
    </div>
  )

  if (status === 'loading') return <SkeletonList count={5} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  return (
    <div className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle title="Dispensações" description="Histórico de medicamentos entregues aos moradores." />
        <Button leftIcon={<Plus className="size-5" />} onClick={() => (setErrors({}), setForm(EMPTY))} lockedReason={canDispense ? undefined : DENIED_REASON}>Dispensar</Button>
      </div>
      {!canDispense && <ReadOnlyNotice>Seu perfil pode consultar o histórico, mas não dispensar medicamentos.</ReadOnlyNotice>}

      <div className="grid grid-cols-1 min-w-0 gap-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 sm:grid-cols-2 lg:grid-cols-4" data-surface>
        <TextInput label="Buscar" type="search" icon={<Search className="size-5" />} value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder="Morador ou medicamento" autoComplete="off" />
        <SearchSelect label="Morador" options={PATIENT_FILTER_OPTIONS} value={patientId} onChange={(v) => (setPatientId(v), setPage(1))} placeholder="Todos os moradores" />
        <SelectInput label="Período" value={period} onChange={(e) => (setPeriod(e.target.value), setPage(1))} options={[{ value: '', label: 'Todo o histórico' }, { value: '0', label: 'Hoje' }, { value: '7', label: 'Últimos 7 dias' }, { value: '30', label: 'Últimos 30 dias' }]} />
        <SelectInput label="Controlados" value={ctrl} onChange={(e) => (setCtrl(e.target.value), setPage(1))} options={[{ value: '', label: 'Todos' }, { value: 'sim', label: 'Somente controlados' }]} />
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={<Truck />} title={filtering ? 'Nenhuma dispensação encontrada' : 'Nenhuma dispensação registrada'} description={filtering ? 'Tente outro termo ou limpe os filtros.' : 'As dispensações registradas aparecem aqui.'} action={filtering ? <Button variant="secondary" onClick={clear}>Limpar filtros</Button> : undefined} />
      ) : (
        <>
          <p className="text-sm text-ink-2" aria-live="polite">{plural(rows.length, 'dispensação', 'dispensações')}</p>
          <DataTable caption="Histórico de dispensações" columns={columns} rows={visible} rowKey={(d) => d.id} renderCard={renderCard} />
          <Pagination page={cur} pageCount={pageCount} onChange={setPage} total={rows.length} pageSize={PAGE} />
        </>
      )}

      <Sheet
        open={!!form}
        onClose={() => !saving && setForm(null)}
        title="Dispensar medicamento"
        description="Confira os lotes que serão consumidos antes de confirmar."
        size="lg"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setForm(null)} disabled={saving}>Cancelar</Button>
            <Button onClick={save} loading={saving} leftIcon={<Truck className="size-5" />}>Confirmar dispensação</Button>
          </div>
        }
      >
        {form && (
          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
            <SearchSelect label="Morador" required options={PATIENT_OPTIONS} value={form.patientId} onChange={(v) => setForm((f) => (f ? { ...f, patientId: v, prescriptionId: '' } : f))} error={errors.patientId} placeholder="Buscar morador" />
            <SearchSelect label="Medicamento" required options={medOptions} value={form.itemId} onChange={(v) => setForm((f) => (f ? { ...f, itemId: v, prescriptionId: '', checkerId: '' } : f))} error={errors.itemId} placeholder="Buscar medicamento" />
            <TextInput label="Quantidade" required type="number" inputMode="numeric" min={1} step={1} value={form.qty} onChange={(e) => set('qty', e.target.value)} error={errors.qty} hint={item ? `Unidade: ${item.unit}` : undefined} />
            <SelectInput label="Prescrição vinculada" value={form.prescriptionId} onChange={(e) => pickRx(e.target.value)} placeholder="Sem prescrição vinculada" options={rxOptions} hint="Opcional. Mostra somente prescrições ativas." />
            {item?.controlled && (
              <div className="sm:col-span-2">
                <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink"><ControlledBadge /> Dupla conferência obrigatória.</p>
                <SelectInput label="Profissional conferente" required placeholder="Selecione quem conferiu" value={form.checkerId} onChange={(e) => set('checkerId', e.target.value)} options={checkerOptions(user!.id)} error={errors.checkerId} hint="Deve ser diferente de você." />
              </div>
            )}
            <div className="sm:col-span-2">
              <Textarea label="Observação" rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} counter={{ value: form.note.length, max: 200 }} maxLength={200} />
            </div>
            {item && (
              <div className="min-w-0 sm:col-span-2" aria-live="polite">
                <p className="rounded-[var(--r-md)] bg-surface-2 p-3 text-sm text-ink-2">Saldo utilizável: {usableQty(item)} {item.unit}(s). Medicamentos vencidos não entram na dispensação.</p>
                {plan && plan.short > 0 && (
                  <Alert tone="danger" className="mt-2" title="Saldo utilizável insuficiente">
                    Faltam {plan.short} {item.unit}(s).
                  </Alert>
                )}
              </div>
            )}
          </div>
        )}
      </Sheet>
    </div>
  )
}
