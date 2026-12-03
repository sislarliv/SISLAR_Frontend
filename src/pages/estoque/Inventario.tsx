import { useMemo, useState } from 'react'
import { ArrowLeft, CheckCircle2, ClipboardCheck, Clock, Plus, XCircle } from 'lucide-react'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useSupplyLoad } from '@/state/store'
import { DENIED_REASON } from '@/lib/permissions'
import { itemLabel } from '@/lib/supply'
import type { Inventory, StockLocation } from '@/lib/supply-types'
import { formatDate, formatDateTime, plural } from '@/lib/format'
import { staffName } from '@/data/staff'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, ProgressBar, ReadOnlyNotice, SelectInput, Sheet, SkeletonList, Textarea, TextInput, useToast } from '@/components/ui'
import { LOCATION_OPTIONS, qty, unitOf } from './shared'

const JUSTIFY_MIN = 5

function StatusBadge({ inv }: { inv: Inventory }) {
  return inv.status === 'concluida' ? <Badge tone="ok" icon={<CheckCircle2 />}>Concluída</Badge> : <Badge tone="warn" icon={<Clock />}>Em andamento</Badge>
}

function StartSheet({ onClose, onStarted }: { onClose: () => void; onStarted: (id: string) => void }) {
  const supply = useSupply()
  const { user } = useSession()
  const toast = useToast()
  const [location, setLocation] = useState<string>('Almoxarifado central')
  const [title, setTitle] = useState('')
  const [error, setError] = useState<string>()
  const submit = async () => {
    if (!user) return
    const r = await supply.startInventory({ title: title.trim() || `Contagem — ${location}`, location: location as StockLocation | 'Todos', byId: user.id })
    if (!r.ok) return setError(r.error)
    toast.success('Contagem iniciada', location)
    onStarted(r.id)
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title="Iniciar inventário"
      description="Serão listados os lotes com saldo no local escolhido."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit}>Iniciar contagem</Button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <Alert tone="danger" title="Não foi possível iniciar">{error}</Alert>}
        <SelectInput label="Local" required value={location} onChange={(e) => setLocation(e.target.value)} options={[...LOCATION_OPTIONS, { value: 'Todos', label: 'Todos os locais' }]} />
        <TextInput label="Título da contagem" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`Contagem — ${location}`} hint="Se vazio, usamos o nome do local." />
      </div>
    </Sheet>
  )
}

function Counting({ inv, onBack }: { inv: Inventory; onBack: () => void }) {
  const can = useCan()
  const supply = useSupply()
  const { user } = useSession()
  const toast = useToast()
  const [items] = useCollection('stockItems')
  const [confirmClose, setConfirmClose] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [error, setError] = useState<string>()
  const editable = inv.status === 'em_andamento' && can('estoque.inventario')

  const stats = useMemo(() => {
    const counted = inv.lines.filter((l) => l.countedQty !== null).length
    const diffs = inv.lines.filter((l) => l.countedQty !== null && l.countedQty !== l.systemQty)
    const missingJustify = diffs.filter((l) => (l.justification ?? '').trim().length < JUSTIFY_MIN).length
    return { counted, diffs: diffs.length, missingJustify, total: inv.lines.length }
  }, [inv])
  const ready = stats.counted === stats.total && stats.missingJustify === 0

  const update = (idx: number, raw: string, justification: string | undefined) => {
    const v = raw === '' ? null : Math.max(0, Math.floor(Number(raw)))
    supply.setCount(inv.id, idx, v, justification)
  }

  const close = async () => {
    if (!user) return
    const r = await supply.closeInventory(inv.id, user.id)
    setConfirmClose(false)
    if (!r.ok) return setError(r.error)
    toast.success('Inventário concluído', r.adjusted === 0 ? 'Nenhuma divergência.' : `${plural(r.adjusted, 'ajuste gerado', 'ajustes gerados')}.`)
  }
  const cancel = async () => {
    const r = await supply.cancelInventory(inv.id)
    setConfirmCancel(false)
    if (!r.ok) return setError(r.error)
    toast.info('Contagem cancelada', 'Nenhum saldo foi alterado.')
    onBack()
  }

  return (
    <div className="min-w-0 space-y-4">
      <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="size-5" />} onClick={onBack}>Voltar aos inventários</Button>
      <Card>
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="break-words font-display text-xl font-extrabold text-ink">{inv.title}</h2>
            <p className="mt-1 text-sm text-ink-2">
              {inv.location === 'Todos' ? 'Todos os locais' : inv.location} · iniciado em {formatDateTime(inv.startedAt)} por {staffName(inv.byId)}
              {inv.closedAt && <> · concluído em {formatDateTime(inv.closedAt)}</>}
            </p>
          </div>
          <StatusBadge inv={inv} />
        </div>
        <div className="mt-4">
          <ProgressBar value={stats.total ? Math.round((stats.counted / stats.total) * 100) : 0} label={`${stats.counted} de ${stats.total} lotes contados`} tone="teal" />
          <p className="mt-2 text-sm text-ink-2">{stats.counted} de {stats.total} lotes contados · {plural(stats.diffs, 'divergência', 'divergências')}</p>
        </div>
      </Card>

      {inv.status === 'concluida' && <ReadOnlyNotice>Inventário fechado: somente leitura. Os ajustes foram registrados nas movimentações.</ReadOnlyNotice>}
      {inv.status === 'em_andamento' && !editable && <ReadOnlyNotice>{DENIED_REASON} Você pode apenas consultar esta contagem.</ReadOnlyNotice>}
      {error && <Alert tone="danger" title="Não foi possível concluir">{error}</Alert>}

      <ul className="space-y-3">
        {inv.lines.map((l, idx) => {
          const item = items.find((i) => i.id === l.itemId)
          const lot = item?.lots.find((x) => x.id === l.lotId)
          const diff = l.countedQty === null ? null : l.countedQty - l.systemQty
          const needJ = diff !== null && diff !== 0
          const jShort = needJ && (l.justification ?? '').trim().length < JUSTIFY_MIN
          return (
            <li key={`${l.itemId}-${l.lotId}`} data-surface className="min-w-0 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
              <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-ink">{item ? itemLabel(item) : 'Item removido'}</p>
                  <p className="text-sm text-ink-3">Lote {lot?.code ?? '—'}{lot && <> · validade {formatDate(lot.expiry + 'T12:00:00')}</>}</p>
                </div>
                <p className="text-sm text-ink-2">Sistema: <strong className="tabular-nums text-ink">{qty(l.systemQty)}</strong> {item ? unitOf(item, l.systemQty) : ''}</p>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                <TextInput
                  label="Quantidade contada"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={l.countedQty === null ? '' : String(l.countedQty)}
                  disabled={!editable}
                  onChange={(e) => update(idx, e.target.value, l.justification)}
                />
                <div className="flex flex-col justify-end pb-1" aria-live="polite">
                  {diff === null ? <Badge tone="neutral">Não contado</Badge> : diff === 0 ? <Badge tone="ok" icon={<CheckCircle2 />}>Sem diferença</Badge> : <Badge tone="warn" icon={<XCircle />}>Diferença {diff > 0 ? '+' : ''}{qty(diff)}</Badge>}
                </div>
              </div>
              {needJ && (
                <div className="mt-3">
                  <Textarea
                    label="Justificativa da divergência"
                    required
                    rows={2}
                    value={l.justification ?? ''}
                    disabled={!editable}
                    error={editable && jShort ? `Informe a justificativa (mín. ${JUSTIFY_MIN} caracteres).` : undefined}
                    onChange={(e) => update(idx, String(l.countedQty), e.target.value)}
                  />
                </div>
              )}
              {!needJ && inv.status === 'concluida' && l.justification && <p className="mt-2 text-sm text-ink-3">Justificativa: {l.justification}</p>}
            </li>
          )
        })}
      </ul>

      {editable && (
        <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:rounded-[var(--r-lg)] sm:border">
          <Button variant="secondary" onClick={() => setConfirmCancel(true)}>Cancelar contagem</Button>
          <Button onClick={() => setConfirmClose(true)} disabled={!ready} leftIcon={<ClipboardCheck className="size-5" />}>Fechar inventário</Button>
        </div>
      )}
      {editable && !ready && <p className="text-sm text-ink-3">Para fechar: conte todos os lotes e justifique cada divergência.</p>}

      <ConfirmDialog
        open={confirmClose}
        onCancel={() => setConfirmClose(false)}
        onConfirm={close}
        tone={stats.diffs > 0 ? 'warn' : 'info'}
        title="Fechar este inventário?"
        description={stats.diffs > 0 ? `Serão gerados ${plural(stats.diffs, 'ajuste', 'ajustes')} de saldo, registrados nas movimentações. Depois de fechado, o inventário fica somente leitura.` : 'Nenhuma divergência: nenhum ajuste será gerado. Depois de fechado, o inventário fica somente leitura.'}
        confirmLabel="Fechar inventário"
      />
      <ConfirmDialog
        open={confirmCancel}
        onCancel={() => setConfirmCancel(false)}
        onConfirm={cancel}
        tone="warn"
        title="Cancelar esta contagem?"
        description="As contagens digitadas serão descartadas. Nenhum saldo é alterado."
        confirmLabel="Cancelar contagem"
        cancelLabel="Continuar contando"
      />
    </div>
  )
}

export default function Inventario() {
  const { status, retry } = useSupplyLoad('estoque')
  const can = useCan()
  const [inventories] = useCollection('inventories')
  const [openId, setOpenId] = useState<string | null>(null)
  const [start, setStart] = useState(false)
  const sorted = useMemo(() => [...inventories].sort((a, b) => +new Date(b.startedAt) - +new Date(a.startedAt)), [inventories])
  const current = inventories.find((i) => i.id === openId)

  if (status === 'loading') return <SkeletonList count={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (current) return <Counting inv={current} onBack={() => setOpenId(null)} />

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-ink-2">Contagens físicas por local. Diferenças viram ajustes ao fechar.</p>
        <Button leftIcon={<Plus className="size-5" />} onClick={() => setStart(true)} lockedReason={can('estoque.inventario') ? undefined : DENIED_REASON}>Iniciar inventário</Button>
      </div>
      {sorted.length === 0 ? (
        <EmptyState icon={<ClipboardCheck />} title="Nenhum inventário realizado" description="Inicie uma contagem por local para conferir o estoque físico com o sistema." />
      ) : (
        <ul className="space-y-3">
          {sorted.map((inv) => {
            const counted = inv.lines.filter((l) => l.countedQty !== null).length
            const diffs = inv.lines.filter((l) => l.countedQty !== null && l.countedQty !== l.systemQty).length
            return (
              <li key={inv.id} data-surface className="flex min-w-0 flex-col gap-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-ink">{inv.title}</p>
                  <p className="text-sm text-ink-3">
                    {inv.location === 'Todos' ? 'Todos os locais' : inv.location} · {formatDateTime(inv.startedAt)} · {staffName(inv.byId)}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-2">
                    <StatusBadge inv={inv} />
                    {counted}/{inv.lines.length} lotes contados · {plural(diffs, 'divergência', 'divergências')}
                  </p>
                </div>
                <Button variant={inv.status === 'em_andamento' ? 'primary' : 'secondary'} onClick={() => setOpenId(inv.id)}>
                  {inv.status === 'em_andamento' ? 'Continuar contagem' : 'Ver detalhes'}
                </Button>
              </li>
            )
          })}
        </ul>
      )}
      {start && <StartSheet onClose={() => setStart(false)} onStarted={(id) => { setStart(false); setOpenId(id) }} />}
    </div>
  )
}
