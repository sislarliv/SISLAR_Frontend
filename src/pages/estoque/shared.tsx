import { Link } from 'react-router'
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, CheckCircle2, Clock, PenLine, Trash2, XCircle } from 'lucide-react'
import type { ExpiryState, StockLevel } from '@/lib/supply'
import { ITEM_KIND_LABEL, itemLabel } from '@/lib/supply'
import type { MovementType, StockItem, StockLocation, StockMovement } from '@/lib/supply-types'
import { formatDateTime } from '@/lib/format'
import { staffName } from '@/data/staff'
import { getPatient } from '@/data/patients'
import { Badge } from '@/components/ui'

export const LOCATIONS: StockLocation[] = ['Farmácia', 'Almoxarifado central', 'Posto de enfermagem', 'Cozinha']
export const LOCATION_OPTIONS = LOCATIONS.map((l) => ({ value: l, label: l }))
export const KIND_OPTIONS = (Object.keys(ITEM_KIND_LABEL) as StockItem['kind'][]).map((k) => ({ value: k, label: ITEM_KIND_LABEL[k] }))

export const qty = (n: number) => n.toLocaleString('pt-BR')
export const itemHref = (id: string) => `/estoque/itens?item=${id}`
export const unitOf = (i: Pick<StockItem, 'unit'>, n: number) => (n === 1 ? i.unit : `${i.unit}s`)

export function LevelBadge({ level }: { level: StockLevel }) {
  if (level === 'zerado') return <Badge tone="danger" icon={<XCircle />}>Zerado</Badge>
  if (level === 'baixo') return <Badge tone="warn" icon={<AlertTriangle />}>Abaixo do mínimo</Badge>
  return <Badge tone="ok" icon={<CheckCircle2 />}>Estoque ok</Badge>
}

export function ExpiryBadge({ state, days }: { state: ExpiryState; days?: number }) {
  if (state === 'vencido') return <Badge tone="danger" icon={<XCircle />}>Vencido</Badge>
  if (state === 'vencendo') return <Badge tone="warn" icon={<Clock />}>{days !== undefined ? `Vence em ${days} ${days === 1 ? 'dia' : 'dias'}` : 'Vencendo'}</Badge>
  return <Badge tone="ok" icon={<CheckCircle2 />}>Na validade</Badge>
}

export const MOVE_LABEL: Record<MovementType, string> = { entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste', descarte: 'Descarte' }
export function MoveBadge({ type }: { type: MovementType }) {
  if (type === 'entrada') return <Badge tone="ok" icon={<ArrowDownToLine />}>Entrada</Badge>
  if (type === 'saida') return <Badge tone="petrol" icon={<ArrowUpFromLine />}>Saída</Badge>
  if (type === 'ajuste') return <Badge tone="warn" icon={<PenLine />}>Ajuste</Badge>
  return <Badge tone="danger" icon={<Trash2 />}>Descarte</Badge>
}

/** Lista compacta e somente leitura de movimentações (registros imutáveis). */
export function MovementList({ movements, items, showItem = true }: { movements: StockMovement[]; items: StockItem[]; showItem?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {movements.map((m) => {
        const item = items.find((i) => i.id === m.itemId)
        const lot = item?.lots.find((l) => l.id === m.lotId)
        const patient = m.patientId ? getPatient(m.patientId) : undefined
        return (
          <li key={m.id} className="flex min-w-0 flex-col gap-1.5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <MoveBadge type={m.type} />
              <span className="font-display text-lg font-extrabold tabular-nums text-ink">{m.delta > 0 ? `+${qty(m.delta)}` : qty(m.delta)}</span>
              {item && <span className="text-sm text-ink-3">{unitOf(item, Math.abs(m.delta))}</span>}
              <span className="ml-auto text-sm text-ink-3">{formatDateTime(m.at)}</span>
            </div>
            {showItem && item && (
              <Link to={itemHref(item.id)} className="min-w-0 break-words font-semibold text-primary underline-offset-4 hover:underline">
                {itemLabel(item)}
              </Link>
            )}
            <p className="min-w-0 break-words text-sm text-ink-2">
              {m.reason}
              {lot && <> · lote {lot.code}</>}
              {m.document && <> · {m.document}</>}
              {patient && <> · destino: {patient.name}</>}
            </p>
            {m.note && <p className="min-w-0 break-words text-sm text-ink-3">Observação: {m.note}</p>}
            <p className="text-sm text-ink-3">
              Por {staffName(m.byId)} · saldo após: <span className="tabular-nums">{qty(m.balanceAfter)}</span>
            </p>
          </li>
        )
      })}
    </ul>
  )
}
