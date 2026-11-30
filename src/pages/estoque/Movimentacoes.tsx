import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ArrowLeftRight, Plus } from 'lucide-react'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useLoadState } from '@/hooks/useLoadState'
import { DENIED_REASON } from '@/lib/permissions'
import { daysToExpiry, fefoLots, itemLabel, lotExpiry, sumQty } from '@/lib/supply'
import type { MovementType, StockItem, StockMovement } from '@/lib/supply-types'
import { formatDate, formatDateTime, todayInput } from '@/lib/format'
import { staffName } from '@/data/staff'
import { getPatient, PATIENTS } from '@/data/patients'
import { Alert, Button, ChoiceGroup, ConfirmDialog, DataTable, EmptyState, ErrorState, Pagination, SearchSelect, SelectInput, Sheet, SkeletonList, Stepper, Textarea, TextInput, useToast, type Column } from '@/components/ui'
import { ExpiryBadge, MOVE_LABEL, MoveBadge, qty, unitOf } from './shared'

const PAGE = 15
const STEPS = ['Tipo e item', 'Detalhes', 'Conferência']
const REASONS: Record<MovementType, string[]> = {
  entrada: ['Compra', 'Doação', 'Devolução', 'Transferência entre locais'],
  saida: ['Consumo do setor', 'Dispensação', 'Transferência entre locais', 'Outro'],
  ajuste: ['Ajuste de saldo'],
  descarte: ['Vencido', 'Embalagem violada', 'Contaminação', 'Perda ou quebra', 'Outro'],
}

function RegisterSheet({ presetItem, onClose }: { presetItem?: string; onClose: () => void }) {
  const [items] = useCollection('stockItems')
  const supply = useSupply()
  const toast = useToast()
  const { user, staff } = useSession()
  const [step, setStep] = useState(presetItem ? 1 : 0)
  const [type, setType] = useState<MovementType>('saida')
  const [itemId, setItemId] = useState(presetItem ?? '')
  const [amount, setAmount] = useState('')
  const [lotId, setLotId] = useState('')
  const [lotCode, setLotCode] = useState('')
  const [expiry, setExpiry] = useState('')
  const [supplier, setSupplier] = useState('')
  const [doc, setDoc] = useState('')
  const [reason, setReason] = useState('')
  const [direction, setDirection] = useState<'mais' | 'menos'>('menos')
  const [patientId, setPatientId] = useState('')
  const [note, setNote] = useState('')
  const [checkerId, setCheckerId] = useState('')
  const [error, setError] = useState<string>()
  const [confirm, setConfirm] = useState(false)

  const item = items.find((i) => i.id === itemId)
  const n = Number(amount)
  const lots: StockItem['lots'] = useMemo(() => {
    if (!item) return []
    if (type === 'saida') return fefoLots(item)
    if (type === 'descarte') return [...item.lots].filter((l) => l.qty > 0).sort((a, b) => a.expiry.localeCompare(b.expiry))
    return [...item.lots].sort((a, b) => a.expiry.localeCompare(b.expiry))
  }, [item, type])
  const lot = lots.find((l) => l.id === lotId)
  const needChecker = !!item?.controlled && type !== 'entrada'
  const checkers = staff.filter((s) => s.id !== user?.id)

  useEffect(() => {
    setLotId(type === 'saida' && lots[0] ? lots[0].id : '')
  }, [type, itemId, lots])
  useEffect(() => {
    setReason(REASONS[type][0])
    setDirection('menos')
  }, [type])

  const itemOptions = items.filter((i) => i.active).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((i) => ({ value: i.id, label: itemLabel(i), description: `${i.location} · saldo ${qty(sumQty(i))} ${unitOf(i, sumQty(i))}` }))
  const delta = type === 'entrada' ? n : type === 'ajuste' && direction === 'mais' ? n : -n

  const validate = (s: number): string | undefined => {
    if (s === 0) {
      if (!item) return 'Selecione o item.'
      return undefined
    }
    if (!Number.isInteger(n) || n <= 0) return 'Informe uma quantidade inteira maior que zero.'
    if (type === 'entrada') {
      if (!lotCode.trim()) return 'Informe o código do lote.'
      if (!expiry) return 'Informe a validade do lote.'
      if (expiry < todayInput()) return 'Não é possível dar entrada em lote já vencido.'
      return undefined
    }
    if (!lot) return type === 'saida' && lots.length === 0 ? 'Não há lote utilizável com saldo para este item.' : 'Selecione o lote.'
    if (delta < 0 && -delta > lot.qty) return `Saldo insuficiente no lote ${lot.code}: ${qty(lot.qty)} ${unitOf(item!, lot.qty)}.`
    if (!reason) return 'Informe o motivo.'
    if (type === 'ajuste' && note.trim().length < 8) return 'Escreva a justificativa do ajuste (mín. 8 caracteres).'
    if (type === 'descarte' && reason === 'Outro' && note.trim().length < 5) return 'Descreva o motivo do descarte.'
    return undefined
  }

  const next = () => {
    const e = validate(step)
    setError(e)
    if (!e) setStep((s) => s + 1)
  }

  const submitNow = () => {
    if (!item || !user) return
    const r = supply.registerMovement({
      itemId: item.id,
      type,
      qty: n,
      lotId: type === 'entrada' ? undefined : lotId,
      newLot: type === 'entrada' ? { code: lotCode, expiry, supplier: supplier.trim() || undefined } : undefined,
      reason,
      document: doc.trim() || undefined,
      patientId: patientId || undefined,
      note: note.trim() || undefined,
      byId: user.id,
      checkerId: needChecker ? checkerId : undefined,
      direction: type === 'ajuste' ? direction : undefined,
    })
    setConfirm(false)
    if (!r.ok) return setError(r.error)
    toast.success('Movimentação registrada', `${MOVE_LABEL[type]} de ${qty(n)} ${unitOf(item, n)} · ${itemLabel(item)}`)
    onClose()
  }

  const submit = () => {
    const e = validate(1)
    if (e) return setError(e)
    if (needChecker && !checkerId) return setError('Selecione o profissional que fez a conferência.')
    setError(undefined)
    if (type === 'descarte' || type === 'ajuste') setConfirm(true)
    else submitNow()
  }

  return (
    <>
      <Sheet
        open
        onClose={onClose}
        title="Registrar movimentação"
        description="O registro não pode ser editado depois. Correções são feitas com um novo ajuste."
        variant="drawer"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={step === 0 ? onClose : () => { setError(undefined); setStep(step - 1) }}>{step === 0 ? 'Cancelar' : 'Voltar'}</Button>
            {step < 2 ? <Button onClick={next}>Continuar</Button> : <Button variant={type === 'descarte' ? 'danger' : 'primary'} onClick={submit}>Registrar {MOVE_LABEL[type].toLowerCase()}</Button>}
          </div>
        }
      >
        <Stepper steps={STEPS} current={step} onStepClick={(i) => { setError(undefined); setStep(i) }} />
        <div className="space-y-4">
          {error && <Alert tone="danger" title="Revise os dados">{error}</Alert>}

          {step === 0 && (
            <>
              <ChoiceGroup
                label="Tipo de movimentação"
                required
                value={type}
                onChange={(v) => setType(v as MovementType)}
                options={[
                  { value: 'entrada', label: 'Entrada', description: 'Recebimento de itens em um lote' },
                  { value: 'saida', label: 'Saída', description: 'Consumo ou envio, lote FEFO sugerido' },
                  { value: 'ajuste', label: 'Ajuste', description: 'Corrige o saldo, com justificativa' },
                  { value: 'descarte', label: 'Descarte', description: 'Retira itens vencidos ou impróprios' },
                ]}
              />
              <SearchSelect label="Item" required options={itemOptions} value={itemId} onChange={setItemId} placeholder="Selecione o item" searchPlaceholder="Buscar item" />
              {item?.controlled && type !== 'entrada' && <Alert tone="warn" title="Medicamento controlado">Esta operação exige a conferência de um segundo profissional na última etapa.</Alert>}
            </>
          )}

          {step === 1 && item && (
            <>
              <p className="rounded-[var(--r-md)] bg-surface-2 p-3 text-sm text-ink-2">
                <strong className="text-ink">{itemLabel(item)}</strong> · saldo atual {qty(sumQty(item))} {unitOf(item, sumQty(item))} · <MoveBadge type={type} />
              </p>
              {type === 'entrada' ? (
                <>
                  <TextInput label="Código do lote" required value={lotCode} onChange={(e) => setLotCode(e.target.value)} hint="Se o código já existir neste item, o saldo é somado ao lote." />
                  <TextInput label="Validade" required type="date" value={expiry} min={todayInput()} onChange={(e) => setExpiry(e.target.value)} />
                  <TextInput label="Fornecedor" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
                  <TextInput label="Documento ou NF" value={doc} onChange={(e) => setDoc(e.target.value)} placeholder="Ex.: NF 2045" />
                </>
              ) : lots.length === 0 ? (
                <Alert tone="warn" title="Sem lote disponível">{type === 'saida' ? 'Não há lote dentro da validade com saldo. Lotes vencidos devem ser descartados.' : 'Este item não tem lote com saldo.'}</Alert>
              ) : (
                <SelectInput
                  label={type === 'saida' ? 'Lote (FEFO sugerido primeiro)' : 'Lote'}
                  required
                  value={lotId}
                  onChange={(e) => setLotId(e.target.value)}
                  placeholder="Selecione o lote"
                  options={lots.map((l, idx) => ({ value: l.id, label: `${l.code} · ${qty(l.qty)} ${unitOf(item, l.qty)} · vence ${formatDate(l.expiry + 'T12:00:00')}${type === 'saida' && idx === 0 ? ' (sugerido)' : ''}${lotExpiry(l) === 'vencido' ? ' · VENCIDO' : ''}` }))}
                />
              )}
              {type === 'ajuste' && (
                <ChoiceGroup label="Direção do ajuste" required value={direction} onChange={(v) => setDirection(v as 'mais' | 'menos')} options={[{ value: 'mais', label: 'Aumentar saldo' }, { value: 'menos', label: 'Diminuir saldo' }]} />
              )}
              <TextInput label={`Quantidade (${item.unit})`} required type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} hint={lot && type !== 'entrada' ? `Saldo do lote: ${qty(lot.qty)}. O saldo nunca fica negativo.` : undefined} />
              {type !== 'entrada' && (
                <SelectInput label={type === 'descarte' ? 'Motivo do descarte' : 'Motivo'} required value={reason} onChange={(e) => setReason(e.target.value)} options={REASONS[type].map((r) => ({ value: r, label: r }))} />
              )}
              {type === 'entrada' && <SelectInput label="Origem" required value={reason} onChange={(e) => setReason(e.target.value)} options={REASONS.entrada.map((r) => ({ value: r, label: r }))} />}
              {type === 'saida' && <SearchSelect label="Destino ou morador (opcional)" options={[{ value: '', label: 'Sem destino específico' }, ...PATIENTS.map((p) => ({ value: p.id, label: p.name, description: p.code }))]} value={patientId} onChange={setPatientId} placeholder="Sem destino específico" searchPlaceholder="Buscar morador" />}
              {type !== 'entrada' && (
                <Textarea
                  label={type === 'ajuste' ? 'Justificativa' : 'Observação'}
                  required={type === 'ajuste' || (type === 'descarte' && reason === 'Outro')}
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  hint={type === 'ajuste' ? 'Mínimo de 8 caracteres.' : undefined}
                />
              )}
            </>
          )}

          {step === 2 && item && (
            <>
              <div className="space-y-2 rounded-[var(--r-md)] border border-line bg-surface-2 p-4">
                <p className="flex flex-wrap items-center gap-2"><MoveBadge type={type} /><span className="font-semibold text-ink">{itemLabel(item)}</span></p>
                <p className="text-ink">
                  {delta > 0 ? '+' : ''}{qty(delta)} {unitOf(item, Math.abs(delta))}
                  {type === 'entrada' ? ` · lote ${lotCode} · validade ${expiry ? formatDate(expiry + 'T12:00:00') : ''}` : lot ? ` · lote ${lot.code}` : ''}
                </p>
                {lot && type !== 'entrada' && <p className="text-sm text-ink-2">Saldo do lote depois: {qty(lot.qty + delta)} {unitOf(item, lot.qty + delta)}{lot && <> · <ExpiryBadge state={lotExpiry(lot)} days={daysToExpiry(lot.expiry)} /></>}</p>}
                <p className="text-sm text-ink-2">Motivo: {reason}{doc && ` · ${doc}`}{patientId && ` · destino: ${getPatient(patientId)?.name ?? ''}`}</p>
                {note && <p className="break-words text-sm text-ink-2">Observação: {note}</p>}
                <p className="text-sm text-ink-3">Responsável: {user ? staffName(user.id) : ''}</p>
              </div>
              {needChecker && (
                <SelectInput
                  label="Conferente (segundo profissional)"
                  required
                  value={checkerId}
                  onChange={(e) => setCheckerId(e.target.value)}
                  placeholder="Selecione quem conferiu"
                  options={checkers.map((s) => ({ value: s.id, label: `${s.name} · ${s.roleLabel}` }))}
                  hint="Deve ser diferente de quem está registrando."
                />
              )}
            </>
          )}
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        onCancel={() => setConfirm(false)}
        onConfirm={submitNow}
        tone={type === 'descarte' ? 'danger' : 'warn'}
        title={type === 'descarte' ? 'Confirmar descarte?' : 'Confirmar ajuste de saldo?'}
        description={item ? `${delta > 0 ? '+' : ''}${qty(delta)} ${unitOf(item, Math.abs(delta))} de ${itemLabel(item)}${lot ? `, lote ${lot.code}` : ''}. Este registro é permanente e não pode ser editado ou excluído.` : undefined}
        confirmLabel={type === 'descarte' ? 'Confirmar descarte' : 'Confirmar ajuste'}
      />
    </>
  )
}

export default function Movimentacoes() {
  const { status, retry } = useLoadState('estoque:movimentacoes')
  const can = useCan()
  const [movements] = useCollection('movements')
  const [items] = useCollection('stockItems')
  const [params, setParams] = useSearchParams()
  const [type, setType] = useState('')
  const [itemId, setItemId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [who, setWho] = useState('')
  const [page, setPage] = useState(1)
  const allowed = can('estoque.movimentar')
  const [open, setOpen] = useState(() => params.get('novo') === '1' && allowed)
  const preset = params.get('item') ?? undefined

  const closeSheet = () => {
    setOpen(false)
    if (params.get('novo')) setParams({}, { replace: true })
  }

  const rows = useMemo(() => {
    const f = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity
    const t = to ? new Date(`${to}T23:59:59`).getTime() : Infinity
    return movements.filter((m) => (!type || m.type === type) && (!itemId || m.itemId === itemId) && (!who || m.byId === who) && +new Date(m.at) >= f && +new Date(m.at) <= t).sort((a, b) => +new Date(b.at) - +new Date(a.at))
  }, [movements, type, itemId, who, from, to])
  useEffect(() => setPage(1), [type, itemId, who, from, to])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE))
  const shown = rows.slice((page - 1) * PAGE, page * PAGE)
  const itemOf = (m: StockMovement) => items.find((i) => i.id === m.itemId)
  const lotOf = (m: StockMovement) => itemOf(m)?.lots.find((l) => l.id === m.lotId)
  const filtered = !!(type || itemId || who || from || to)
  const whoIds = [...new Set(movements.map((m) => m.byId))]

  const sign = (m: StockMovement) => (m.delta > 0 ? `+${qty(m.delta)}` : qty(m.delta))
  const columns: Column<StockMovement>[] = [
    { key: 'at', header: 'Data e hora', cell: (m) => <span className="text-ink-2">{formatDateTime(m.at)}</span> },
    { key: 'type', header: 'Tipo', cell: (m) => <MoveBadge type={m.type} /> },
    {
      key: 'item',
      header: 'Item e lote',
      cell: (m) => (
        <span className="block min-w-0">
          <span className="block break-words font-semibold text-ink">{itemOf(m) ? itemLabel(itemOf(m)!) : 'Item removido'}</span>
          <span className="block text-sm text-ink-3">{lotOf(m) ? `Lote ${lotOf(m)!.code}` : ''}</span>
        </span>
      ),
    },
    { key: 'delta', header: 'Quantidade', cell: (m) => <span className="font-bold tabular-nums text-ink">{sign(m)}</span> },
    { key: 'bal', header: 'Saldo após', cell: (m) => <span className="tabular-nums text-ink-2">{qty(m.balanceAfter)}</span> },
    {
      key: 'why',
      header: 'Motivo e registro',
      cell: (m) => (
        <span className="block min-w-0 text-sm text-ink-2">
          <span className="block break-words">{m.reason}{m.document && ` · ${m.document}`}{m.patientId && ` · ${getPatient(m.patientId)?.name ?? ''}`}</span>
          {m.note && <span className="block break-words text-ink-3">{m.note}</span>}
          <span className="block text-ink-3">{staffName(m.byId)}</span>
        </span>
      ),
    },
  ]

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-ink-2">Histórico imutável de entradas, saídas, ajustes e descartes.</p>
        <Button leftIcon={<Plus className="size-5" />} onClick={() => setOpen(true)} lockedReason={allowed ? undefined : DENIED_REASON}>Registrar movimentação</Button>
      </div>

      <div className="filters grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-5">
        <SelectInput label="Tipo" value={type} onChange={(e) => setType(e.target.value)} placeholder="Todos" options={(Object.keys(MOVE_LABEL) as MovementType[]).map((k) => ({ value: k, label: MOVE_LABEL[k] }))} />
        <SearchSelect label="Item" value={itemId} onChange={setItemId} placeholder="Todos os itens" searchPlaceholder="Buscar item" options={[{ value: '', label: 'Todos os itens' }, ...items.map((i) => ({ value: i.id, label: itemLabel(i) }))]} />
        <SelectInput label="Responsável" value={who} onChange={(e) => setWho(e.target.value)} placeholder="Todos" options={whoIds.map((id) => ({ value: id, label: staffName(id) }))} />
        <TextInput label="De" type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        <TextInput label="Até" type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
      </div>

      {status === 'loading' && <SkeletonList count={5} />}
      {status === 'error' && <ErrorState onRetry={retry} />}
      {status === 'ready' && (
        <>
          <p className="text-sm text-ink-2" aria-live="polite">{rows.length} {rows.length === 1 ? 'registro' : 'registros'}</p>
          {rows.length === 0 ? (
            <EmptyState
              icon={<ArrowLeftRight />}
              title={filtered ? 'Nenhuma movimentação com esses filtros' : 'Nenhuma movimentação registrada'}
              description={filtered ? 'Ajuste os filtros ou o período.' : 'As movimentações aparecem aqui assim que forem registradas.'}
              action={filtered ? <Button variant="secondary" onClick={() => { setType(''); setItemId(''); setWho(''); setFrom(''); setTo('') }}>Limpar filtros</Button> : undefined}
            />
          ) : (
            <>
              <DataTable
                caption="Movimentações de estoque"
                columns={columns}
                rows={shown}
                rowKey={(m) => m.id}
                renderCard={(m) => (
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <MoveBadge type={m.type} />
                      <span className="font-display text-lg font-extrabold tabular-nums text-ink">{sign(m)}</span>
                      <span className="ml-auto text-sm text-ink-3">{formatDateTime(m.at)}</span>
                    </div>
                    <p className="break-words font-semibold text-ink">{itemOf(m) ? itemLabel(itemOf(m)!) : 'Item removido'}</p>
                    <p className="break-words text-sm text-ink-2">{m.reason}{lotOf(m) && ` · lote ${lotOf(m)!.code}`}{m.document && ` · ${m.document}`}{m.patientId && ` · ${getPatient(m.patientId)?.name ?? ''}`}</p>
                    {m.note && <p className="break-words text-sm text-ink-3">Observação: {m.note}</p>}
                    <p className="text-sm text-ink-3">{staffName(m.byId)} · saldo após <span className="tabular-nums">{qty(m.balanceAfter)}</span></p>
                  </div>
                )}
              />
              <Pagination page={page} pageCount={pageCount} onChange={setPage} total={rows.length} pageSize={PAGE} />
            </>
          )}
        </>
      )}
      {open && allowed && <RegisterSheet presetItem={preset && items.some((i) => i.id === preset && i.active) ? preset : undefined} onClose={closeSheet} />}
    </div>
  )
}
