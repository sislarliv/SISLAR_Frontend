import { useMemo } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, CalendarClock, CalendarX2, CheckCircle2, ClipboardList, Clock, PackageMinus, Pill, ShieldAlert, Snowflake, Syringe, Truck } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, ErrorState, SectionTitle, SkeletonList, Stat } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { useSupplyLoad } from '@/state/store'
import { getPatient } from '@/data/patients'
import { DENIED_REASON } from '@/lib/permissions'
import { dosesForToday, daysToExpiry, lotExpiry, stockLevel, sumQty, usableQty } from '@/lib/supply'
import { formatDate, formatTime, plural } from '@/lib/format'
import { ControlledBadge, DoseBadge, ColdBadge, medLabel, patientName } from './shared'

export default function Visao() {
  const { status, retry } = useSupplyLoad('farmacia')
  const [items] = useCollection('stockItems')
  const [prescriptions] = useCollection('prescriptions')
  const [admins] = useCollection('administrations')
  const can = useCan()

  const meds = useMemo(() => items.filter((i) => i.kind === 'medicamento' && i.active), [items])
  const doses = useMemo(() => dosesForToday(prescriptions, admins), [prescriptions, admins])
  const pending = doses.filter((d) => d.state === 'pendente')
  const late = doses.filter((d) => d.state === 'atrasada')
  const low = meds.filter((i) => stockLevel(i) !== 'ok')
  const expiring = meds.flatMap((i) => i.lots.filter((l) => l.qty > 0 && lotExpiry(l) === 'vencendo').map((l) => ({ item: i, lot: l })))
  const expired = meds.flatMap((i) => i.lots.filter((l) => l.qty > 0 && lotExpiry(l) === 'vencido').map((l) => ({ item: i, lot: l })))
  const controlled = meds.filter((i) => i.controlled)
  const cold = meds.filter((i) => i.coldChain)
  const activeRx = prescriptions.filter((p) => p.status === 'ativa')
  const unmatchedPatients = activeRx.filter((p) => !getPatient(p.patientId)).length

  if (status === 'loading') return <SkeletonList count={4} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  const worklist = [...late, ...pending].slice(0, 6)

  return (
    <div className="min-w-0 space-y-6">
      {unmatchedPatients > 0 && (
        <Alert tone="warn" title={`${unmatchedPatients} prescrições ativas sem morador correspondente`}>
          O diretório de moradores não contém os IDs vinculados a estas prescrições. Verifique o cadastro de moradores e os vínculos retornados pela API antes de registrar novas doses.
        </Alert>
      )}
      {(late.length > 0 || expired.length > 0) && (
        <div className="space-y-2">
          {late.length > 0 && (
            <Alert tone="warn" title={`${plural(late.length, 'dose atrasada', 'doses atrasadas')} hoje`} action={<Button size="sm" variant="secondary" to="/farmacia/administracao">Abrir administração</Button>}>
              Doses com mais de 1 hora de atraso e sem registro. Confirme com a equipe do plantão.
            </Alert>
          )}
          {expired.length > 0 && (
            <Alert tone="danger" title={`${plural(expired.length, 'lote vencido', 'lotes vencidos')} com saldo na farmácia`} action={<Button size="sm" variant="secondary" to="/farmacia/medicamentos">Ver medicamentos</Button>}>
              Lotes vencidos não podem ser dispensados. Encaminhe para descarte conforme o POP.
            </Alert>
          )}
        </div>
      )}

      <section aria-label="Indicadores">
        <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
          <li className="flex min-w-0"><Link to="/farmacia/administracao" className="flex w-full"><Stat label="Doses pendentes hoje" value={pending.length} hint={`de ${doses.length} doses previstas`} icon={<Clock />} tone="petrol" /></Link></li>
          <li className="flex min-w-0"><Link to="/farmacia/administracao" className="flex w-full"><Stat label="Doses atrasadas hoje" value={late.length} hint={late.length ? 'Sem registro há mais de 1 h' : 'Nenhuma atrasada'} icon={<AlertTriangle />} tone="orange" /></Link></li>
          <li className="flex min-w-0"><Link to="/farmacia/medicamentos" className="flex w-full"><Stat label="Abaixo do mínimo" value={low.length} hint="Medicamentos com saldo baixo ou zerado" icon={<PackageMinus />} tone="warn" /></Link></li>
          <li className="flex min-w-0"><Link to="/farmacia/medicamentos" className="flex w-full"><Stat label="Vencendo em 60 dias" value={expiring.length} hint="Lotes com saldo" icon={<CalendarClock />} tone="warn" /></Link></li>
          <li className="flex min-w-0"><Link to="/farmacia/medicamentos" className="flex w-full"><Stat label="Lotes vencidos" value={expired.length} hint="Com saldo no estoque" icon={<CalendarX2 />} tone="danger" /></Link></li>
          <li className="flex min-w-0"><Link to="/farmacia/medicamentos" className="flex w-full"><Stat label="Controlados" value={controlled.length} hint="Exigem dupla conferência" icon={<ShieldAlert />} tone="orange" /></Link></li>
          <li className="flex min-w-0"><Link to="/farmacia/medicamentos" className="flex w-full"><Stat label="Cadeia fria" value={cold.length} hint="Armazenar a 2–8 °C" icon={<Snowflake />} tone="teal" /></Link></li>
          <li className="flex min-w-0"><Link to="/farmacia/prescricoes" className="flex w-full"><Stat label="Prescrições ativas" value={activeRx.length} hint="Em vigor na farmácia" icon={<ClipboardList />} tone="petrol" /></Link></li>
        </ul>
      </section>

      <section aria-label="Atalhos" className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <Button to="/farmacia/administracao" leftIcon={<Syringe className="size-5" />} lockedReason={can('farmacia.administrar') ? undefined : DENIED_REASON}>Administrar doses</Button>
        <Button variant="secondary" to="/farmacia/prescricoes" leftIcon={<ClipboardList className="size-5" />} lockedReason={can('farmacia.prescrever') ? undefined : DENIED_REASON}>Nova prescrição</Button>
        <Button variant="secondary" to="/farmacia/dispensacoes" leftIcon={<Truck className="size-5" />} lockedReason={can('farmacia.dispensar') ? undefined : DENIED_REASON}>Dispensar</Button>
        <Button variant="secondary" to="/farmacia/medicamentos" leftIcon={<Pill className="size-5" />}>Catálogo</Button>
      </section>

      <div className="grid grid-cols-1 min-w-0 gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Doses que precisam de atenção" description="Atrasadas primeiro, depois as próximas pendentes." icon={<Clock />} level={3} />
          {worklist.length === 0 ? (
            <EmptyState compact icon={<CheckCircle2 />} title="Nenhuma dose pendente" description="Todas as doses previstas para hoje já têm registro." />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {worklist.map((d) => (
                <li key={d.key} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{patientName(d.prescription.patientId)}</p>
                    <p className="text-sm text-ink-2">
                      <span className="tabular-nums font-bold">{formatTime(d.scheduledAt)}</span> · {medName(items, d.prescription.itemId)} · {d.prescription.dose}
                    </p>
                  </div>
                  <DoseBadge state={d.state} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <SectionTitle title="Estoque abaixo do mínimo" description="Somente medicamentos. Saldo considera lotes na validade." icon={<PackageMinus />} level={3} />
          {low.length === 0 ? (
            <EmptyState compact icon={<CheckCircle2 />} title="Estoque dentro do mínimo" />
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {low.slice(0, 6).map((i) => (
                <li key={i.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">{medLabel(i)}</p>
                    <p className="text-sm text-ink-2">
                      {usableQty(i)} de {i.minQty} {i.unit}(s) utilizáveis{sumQty(i) !== usableQty(i) ? ` · ${sumQty(i) - usableQty(i)} vencido(s)` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {i.controlled && <ControlledBadge />}
                    {i.coldChain && <ColdBadge />}
                    <Badge tone={stockLevel(i) === 'zerado' ? 'danger' : 'warn'} icon={<PackageMinus />}>{stockLevel(i) === 'zerado' ? 'Sem estoque' : 'Baixo'}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle title="Validade dos lotes" description="Lotes vencidos e que vencem em até 60 dias." icon={<CalendarClock />} level={3} />
          {expired.length + expiring.length === 0 ? (
            <EmptyState compact icon={<CheckCircle2 />} title="Nenhum lote vencido ou próximo do vencimento" />
          ) : (
            <ul className="mt-3 grid grid-cols-1 gap-x-6 divide-y divide-line lg:grid-cols-2 lg:divide-y-0">
              {[...expired, ...expiring].slice(0, 8).map(({ item, lot }) => {
                const exp = lotExpiry(lot) === 'vencido'
                const d = daysToExpiry(lot.expiry)
                return (
                  <li key={lot.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{medLabel(item)}</p>
                      <p className="text-sm text-ink-2">Lote {lot.code} · {lot.qty} {item.unit}(s) · validade {formatDate(lot.expiry + 'T12:00:00')}</p>
                    </div>
                    {exp ? <Badge tone="danger" icon={<CalendarX2 />}>Vencido há {plural(-d, 'dia', 'dias')}</Badge> : <Badge tone="warn" icon={<CalendarClock />}>Vence em {plural(d, 'dia', 'dias')}</Badge>}
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

function medName(items: { id: string; name: string; strength?: string }[], id: string) {
  const i = items.find((x) => x.id === id)
  return i ? medLabel(i) : 'Medicamento'
}
