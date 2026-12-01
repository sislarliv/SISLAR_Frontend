import { useMemo, useState } from 'react'
import { Check, CheckCircle2, Clock, PackageCheck, ShoppingCart, XCircle } from 'lucide-react'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { API_GAP, useSupply } from '@/state/supply'
import { useSupplyLoad } from '@/state/store'
import { DENIED_REASON } from '@/lib/permissions'
import { itemLabel, stockLevel, usableQty } from '@/lib/supply'
import type { PurchaseRequest, StockItem } from '@/lib/supply-types'
import { formatDateTime } from '@/lib/format'
import { staffName } from '@/data/staff'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, SectionTitle, SelectInput, Sheet, SkeletonList, Textarea, TextInput, useToast } from '@/components/ui'
import { itemHref, LevelBadge, qty, unitOf } from './shared'
import { Link } from 'react-router'

function PurchaseBadge({ status }: { status: PurchaseRequest['status'] }) {
  if (status === 'solicitada') return <Badge tone="warn" icon={<Clock />}>Aguardando decisão</Badge>
  if (status === 'aprovada') return <Badge tone="ok" icon={<CheckCircle2 />}>Aprovada</Badge>
  if (status === 'recebida') return <Badge tone="teal" icon={<PackageCheck />}>Recebida</Badge>
  return <Badge tone="neutral" icon={<XCircle />}>Recusada ou cancelada</Badge>
}

function RequestSheet({ item, suggested, onClose }: { item: StockItem; suggested: number; onClose: () => void }) {
  const supply = useSupply()
  const { user } = useSession()
  const toast = useToast()
  const [amount, setAmount] = useState(String(suggested))
  const [note, setNote] = useState('')
  const [error, setError] = useState<string>()
  const submit = async () => {
    if (!user) return
    const r = await supply.requestPurchase({ itemId: item.id, qty: Number(amount), note, byId: user.id })
    if (!r.ok) return setError(r.error)
    toast.success('Solicitação enviada', `${itemLabel(item)} · ${qty(Number(amount))} ${unitOf(item, Number(amount))}`)
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title="Solicitar compra"
      description={itemLabel(item)}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit}>Enviar solicitação</Button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger" title="Revise a solicitação">{error}</Alert>}
        <p className="rounded-[var(--r-md)] bg-surface-2 p-3 text-sm text-ink-2">
          Saldo utilizável {qty(usableQty(item))} · mínimo {qty(item.minQty)} {unitOf(item, item.minQty)}. A quantidade sugerida apenas completa o mínimo; ajuste conforme a necessidade real.
        </p>
        <TextInput label={`Quantidade (${item.unit})`} required type="number" inputMode="numeric" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} data-autofocus />
        <Textarea label="Observação" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Sheet>
  )
}

export default function Reposicao() {
  const { status, retry } = useSupplyLoad('estoque')
  const can = useCan()
  const supply = useSupply()
  const { user } = useSession()
  const toast = useToast()
  const [items] = useCollection('stockItems')
  const [purchases, setPurchases] = useCollection('purchases')
  const [request, setRequest] = useState<{ item: StockItem; suggested: number } | null>(null)
  const [approve, setApprove] = useState<PurchaseRequest | null>(null)
  const [refuse, setRefuse] = useState<PurchaseRequest | null>(null)
  const [reason, setReason] = useState('')
  const [filter, setFilter] = useState('')
  const canRequest = false
  const canDecide = false

  const open = (id: string) => purchases.some((p) => p.itemId === id && (p.status === 'solicitada' || p.status === 'aprovada'))
  const suggestions = useMemo(
    () =>
      items
        .filter((i) => i.active && stockLevel(i) !== 'ok')
        .map((i) => ({ item: i, suggested: Math.max(1, i.minQty - usableQty(i)) }))
        .sort((a, b) => (stockLevel(a.item) === 'zerado' ? 0 : 1) - (stockLevel(b.item) === 'zerado' ? 0 : 1) || a.item.name.localeCompare(b.item.name, 'pt-BR')),
    [items],
  )
  const history = useMemo(
    () => [...purchases].filter((p) => !filter || (filter === 'abertas' ? p.status === 'solicitada' || p.status === 'aprovada' : p.status === filter)).sort((a, b) => +new Date(b.at) - +new Date(a.at)),
    [purchases, filter],
  )
  const itemOf = (id: string) => items.find((i) => i.id === id)

  const doApprove = async () => {
    if (!approve || !user) return
    const r = await supply.decidePurchase(approve.id, 'aprovada', user.id)
    setApprove(null)
    if (!r.ok) return toast.error('Não foi possível aprovar', r.error)
    toast.success('Solicitação aprovada')
  }
  const doRefuse = async () => {
    if (!refuse || !user) return
    if (reason.trim().length < 5) return
    const id = refuse.id
    const text = reason.trim()
    const r = await supply.decidePurchase(id, 'cancelada', user.id)
    setRefuse(null)
    setReason('')
    if (!r.ok) return toast.error('Não foi possível recusar', r.error)
    setPurchases((prev) => prev.map((p) => (p.id === id ? { ...p, note: `${p.note ? `${p.note} · ` : ''}Motivo da recusa: ${text}` } : p)))
    toast.info('Solicitação recusada', text)
  }

  if (status === 'loading') return <SkeletonList count={4} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  return (
    <div className="min-w-0 space-y-6">
      <Alert tone="warn" title="Solicitações de compra ainda não existem na API">
        A sugestão abaixo é calculada com os saldos reais da API. Registrar, aprovar ou recusar solicitações de compra depende de uma rota que a API do SISLAR ainda não oferece.
      </Alert>
      <Card>
        <SectionTitle title="Sugestão de reposição" description="Itens zerados ou abaixo do mínimo. A quantidade apenas completa o mínimo: a decisão de comprar é sempre de uma pessoa." icon={<ShoppingCart />} />
        {suggestions.length === 0 ? (
          <p className="text-ink-2">Nenhum item abaixo do mínimo. Não há reposição sugerida.</p>
        ) : (
          <ul className="divide-y divide-line">
            {suggestions.map(({ item, suggested }) => (
              <li key={item.id} className="flex min-w-0 flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link to={itemHref(item.id)} className="break-words font-semibold text-primary underline-offset-4 hover:underline">{itemLabel(item)}</Link>
                  <p className="text-sm text-ink-3">
                    Utilizável <span className="tabular-nums">{qty(usableQty(item))}</span> · mínimo <span className="tabular-nums">{qty(item.minQty)}</span> · para atingir o mínimo: <strong className="tabular-nums text-ink">{qty(suggested)}</strong> {unitOf(item, suggested)}
                  </p>
                  <div className="mt-1.5"><LevelBadge level={stockLevel(item)} /></div>
                </div>
                {open(item.id) ? (
                  <Badge tone="petrol" icon={<Clock />}>Solicitação em andamento</Badge>
                ) : (
                  <Button variant="secondary" onClick={() => setRequest({ item, suggested })} lockedReason={API_GAP}>Solicitar compra</Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <section>
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionTitle title="Solicitações de compra" description="Status e histórico" />
          <div className="sm:w-56">
            <SelectInput label="Filtrar status" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Todas" options={[{ value: 'abertas', label: 'Em aberto' }, { value: 'solicitada', label: 'Aguardando decisão' }, { value: 'aprovada', label: 'Aprovadas' }, { value: 'recebida', label: 'Recebidas' }, { value: 'cancelada', label: 'Recusadas ou canceladas' }]} />
          </div>
        </div>
        {history.length === 0 ? (
          <EmptyState icon={<ShoppingCart />} title="Nenhuma solicitação" description={filter ? 'Nenhuma solicitação com este status.' : 'As solicitações de compra aparecem aqui.'} compact />
        ) : (
          <ul className="space-y-3">
            {history.map((p) => {
              const item = itemOf(p.itemId)
              return (
                <li key={p.id} data-surface className="min-w-0 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
                  <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-ink">{item ? itemLabel(item) : 'Item removido'}</p>
                      <p className="text-sm text-ink-2">
                        Quantidade <strong className="tabular-nums text-ink">{qty(p.qty)}</strong> {item ? unitOf(item, p.qty) : ''}
                      </p>
                      <p className="text-sm text-ink-3">
                        Solicitada por {staffName(p.requestedById)} · {formatDateTime(p.at)}
                        {p.decidedById && <> · decisão de {staffName(p.decidedById)}</>}
                      </p>
                      {p.note && <p className="mt-1 break-words text-sm text-ink-2">{p.note}</p>}
                    </div>
                    <PurchaseBadge status={p.status} />
                  </div>
                  {p.status === 'solicitada' && (
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                      <Button leftIcon={<Check className="size-5" />} onClick={() => setApprove(p)} lockedReason={API_GAP}>Aprovar</Button>
                      <Button variant="secondary" leftIcon={<XCircle className="size-5" />} onClick={() => { setReason(''); setRefuse(p) }} lockedReason={API_GAP}>Recusar</Button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {request && <RequestSheet item={request.item} suggested={request.suggested} onClose={() => setRequest(null)} />}
      <ConfirmDialog
        open={!!approve}
        onCancel={() => setApprove(null)}
        onConfirm={doApprove}
        title="Aprovar esta solicitação?"
        description={approve ? `${qty(approve.qty)} ${itemOf(approve.itemId) ? unitOf(itemOf(approve.itemId)!, approve.qty) : ''} de ${itemOf(approve.itemId) ? itemLabel(itemOf(approve.itemId)!) : 'item'}. A decisão fica registrada com o seu nome.` : undefined}
        confirmLabel="Aprovar"
      />
      <ConfirmDialog open={!!refuse} onCancel={() => setRefuse(null)} onConfirm={doRefuse} tone="warn" title="Recusar esta solicitação?" confirmLabel="Recusar solicitação" confirmDisabled={reason.trim().length < 5}>
        <Textarea label="Motivo da recusa" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} hint="Mínimo de 5 caracteres. Fica registrado na solicitação." data-autofocus />
      </ConfirmDialog>
    </div>
  )
}
