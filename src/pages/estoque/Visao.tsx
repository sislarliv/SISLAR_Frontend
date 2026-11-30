import { useMemo } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, CalendarClock, Package, PackageX, ShieldAlert, TrendingDown } from 'lucide-react'
import { useCollection } from '@/state/store'
import { useLoadState } from '@/hooks/useLoadState'
import { daysToExpiry, ITEM_KIND_LABEL, itemLabel, lotExpiry, stockLevel, usableQty } from '@/lib/supply'
import { formatDate, plural } from '@/lib/format'
import { Badge, Card, EmptyState, ErrorState, SectionTitle, SkeletonList, Stat } from '@/components/ui'
import { ExpiryBadge, itemHref, LevelBadge, LOCATIONS, MovementList, qty, unitOf } from './shared'

export default function Visao() {
  const { status, retry } = useLoadState('estoque:visao')
  const [items] = useCollection('stockItems')
  const [movements] = useCollection('movements')

  const d = useMemo(() => {
    const active = items.filter((i) => i.active)
    const low = active.filter((i) => stockLevel(i) === 'baixo')
    const zero = active.filter((i) => stockLevel(i) === 'zerado')
    const lots = active.flatMap((i) => i.lots.filter((l) => l.qty > 0).map((l) => ({ item: i, lot: l, state: lotExpiry(l), days: daysToExpiry(l.expiry) })))
    const expiring = lots.filter((x) => x.state === 'vencendo').sort((a, b) => a.days - b.days)
    const expired = lots.filter((x) => x.state === 'vencido').sort((a, b) => a.days - b.days)
    const byLocation = LOCATIONS.map((loc) => {
      const list = active.filter((i) => i.location === loc)
      return { name: loc, total: list.length, alerts: list.filter((i) => stockLevel(i) !== 'ok').length }
    })
    const byKind = (Object.keys(ITEM_KIND_LABEL) as (keyof typeof ITEM_KIND_LABEL)[])
      .map((k) => {
        const list = active.filter((i) => i.kind === k)
        return { name: ITEM_KIND_LABEL[k], total: list.length, alerts: list.filter((i) => stockLevel(i) !== 'ok').length }
      })
      .filter((x) => x.total > 0)
    return { active, low, zero, expiring, expired, byLocation, byKind }
  }, [items])

  if (status === 'loading') return <SkeletonList count={4} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (items.length === 0) return <EmptyState icon={<Package />} title="Nenhum item cadastrado" description="Cadastre itens na aba Itens para acompanhar saldos e validades." action={<Link to="/estoque/itens" className="font-bold text-primary underline">Ir para Itens</Link>} />

  const needAttention = [...d.zero, ...d.low]
  const lotAlerts = [...d.expired, ...d.expiring]

  return (
    <div className="min-w-0 space-y-6">
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-5">
        <Stat label="Itens ativos" value={d.active.length} icon={<Package />} tone="petrol" />
        <Stat label="Abaixo do mínimo" value={d.low.length} icon={<TrendingDown />} tone="warn" />
        <Stat label="Zerados" value={d.zero.length} icon={<PackageX />} tone={d.zero.length ? 'orange' : 'neutral'} />
        <Stat label="Lotes vencendo" value={d.expiring.length} hint="em até 60 dias" icon={<CalendarClock />} tone="warn" />
        <Stat label="Lotes vencidos" value={d.expired.length} hint="com saldo em estoque" icon={<ShieldAlert />} tone={d.expired.length ? 'danger' : 'neutral'} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Itens para atenção" description="Zerados ou abaixo do mínimo" icon={<AlertTriangle />} />
          {needAttention.length === 0 ? (
            <p className="text-ink-2">Nenhum item abaixo do mínimo no momento.</p>
          ) : (
            <ul className="divide-y divide-line">
              {needAttention.map((i) => (
                <li key={i.id}>
                  <Link to={itemHref(i.id)} className="flex min-h-[var(--tap)] min-w-0 flex-col gap-1.5 py-3 hover:bg-primary-soft/40 sm:flex-row sm:items-center sm:justify-between">
                    <span className="min-w-0">
                      <span className="block break-words font-semibold text-ink">{itemLabel(i)}</span>
                      <span className="block text-sm text-ink-3">
                        Saldo utilizável <span className="tabular-nums">{qty(usableQty(i))}</span> de mínimo <span className="tabular-nums">{qty(i.minQty)}</span> {unitOf(i, i.minQty)} · {i.location}
                      </span>
                    </span>
                    <LevelBadge level={stockLevel(i)} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle title="Validades" description="Lotes vencidos e que vencem em até 60 dias" icon={<CalendarClock />} />
          {lotAlerts.length === 0 ? (
            <p className="text-ink-2">Nenhum lote vencido ou próximo do vencimento.</p>
          ) : (
            <ul className="divide-y divide-line">
              {lotAlerts.map(({ item, lot, state, days }) => (
                <li key={lot.id}>
                  <Link to={itemHref(item.id)} className="flex min-h-[var(--tap)] min-w-0 flex-col gap-1.5 py-3 hover:bg-primary-soft/40 sm:flex-row sm:items-center sm:justify-between">
                    <span className="min-w-0">
                      <span className="block break-words font-semibold text-ink">{itemLabel(item)}</span>
                      <span className="block text-sm text-ink-3">
                        Lote {lot.code} · {qty(lot.qty)} {unitOf(item, lot.qty)} · validade {formatDate(lot.expiry + 'T12:00:00')}
                      </span>
                    </span>
                    <ExpiryBadge state={state} days={days} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Resumo por local" />
          <ul className="divide-y divide-line">
            {d.byLocation.map((x) => (
              <li key={x.name} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
                <span className="font-semibold text-ink">{x.name}</span>
                <span className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
                  {plural(x.total, 'item', 'itens')}
                  {x.alerts > 0 ? <Badge tone="warn" icon={<AlertTriangle />}>{plural(x.alerts, 'alerta', 'alertas')}</Badge> : <Badge tone="ok">Sem alertas</Badge>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <SectionTitle title="Resumo por categoria" />
          <ul className="divide-y divide-line">
            {d.byKind.map((x) => (
              <li key={x.name} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
                <span className="font-semibold text-ink">{x.name}</span>
                <span className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
                  {plural(x.total, 'item', 'itens')}
                  {x.alerts > 0 ? <Badge tone="warn" icon={<AlertTriangle />}>{plural(x.alerts, 'alerta', 'alertas')}</Badge> : <Badge tone="ok">Sem alertas</Badge>}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <SectionTitle title="Últimas movimentações" action={<Link to="/estoque/movimentacoes" className="inline-flex min-h-11 items-center font-bold text-primary underline-offset-4 hover:underline">Ver todas</Link>} />
        {movements.length === 0 ? <p className="text-ink-2">Nenhuma movimentação registrada.</p> : <MovementList movements={movements.slice(0, 6)} items={items} />}
      </Card>
    </div>
  )
}
