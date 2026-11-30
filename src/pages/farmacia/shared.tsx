import { AlertTriangle, CheckCircle2, Clock, Snowflake, ShieldAlert, Ban, PauseCircle, XCircle, CircleDashed, PackageX, PackageMinus, CalendarX2, CalendarClock } from 'lucide-react'
import { PATIENTS, getPatient } from '@/data/patients'
import { STAFF } from '@/data/staff'
import { stockLevel, worstExpiry, lotExpiry, type DoseSlot, type ExpiryState, type StockLevel } from '@/lib/supply'
import type { Prescription, StockItem, StockLot } from '@/lib/supply-types'
import type { SearchOption } from '@/components/ui'
import { Badge } from '@/components/ui'

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const patientName = (id: string) => getPatient(id)?.name ?? 'Morador não identificado'

export const PATIENT_OPTIONS: SearchOption[] = [...PATIENTS].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((p) => ({ value: p.id, label: p.name, description: `${p.wing} · Quarto ${p.room}` }))
export const PATIENT_FILTER_OPTIONS: SearchOption[] = [{ value: '', label: 'Todos os moradores' }, ...PATIENT_OPTIONS]

export const CLINICAL_STAFF = STAFF.filter((s) => s.profiles.some((p) => ['enfermagem', 'tecnico', 'medico', 'farmacia', 'gestor'].includes(p)))
export const checkerOptions = (userId: string) => CLINICAL_STAFF.filter((s) => s.id !== userId).map((s) => ({ value: s.id, label: `${s.name} — ${s.roleLabel}` }))
export const staffOptions = CLINICAL_STAFF.map((s) => ({ value: s.id, label: `${s.name} — ${s.roleLabel}` }))

export const medLabel = (i: Pick<StockItem, 'name' | 'strength'>) => (i.strength ? `${i.name} ${i.strength}` : i.name)

export const ROUTES = ['Oral', 'Sublingual', 'Subcutânea', 'Intramuscular', 'Inalatória', 'Tópica', 'Oftálmica', 'Nasal', 'Retal', 'Outra'].map((r) => ({ value: r, label: r }))

export const RX_STATUS_LABEL: Record<Prescription['status'], string> = { ativa: 'Ativa', suspensa: 'Suspensa', encerrada: 'Encerrada' }
export function RxStatusBadge({ status }: { status: Prescription['status'] }) {
  return status === 'ativa' ? (
    <Badge tone="ok" icon={<CheckCircle2 />}>Ativa</Badge>
  ) : status === 'suspensa' ? (
    <Badge tone="warn" icon={<PauseCircle />}>Suspensa</Badge>
  ) : (
    <Badge tone="neutral" icon={<Ban />}>Encerrada</Badge>
  )
}

export const DOSE_LABEL: Record<DoseSlot['state'], string> = {
  pendente: 'Pendente',
  atrasada: 'Atrasada',
  administrada: 'Administrada',
  recusada: 'Recusada',
  adiada: 'Adiada',
  nao_administrada: 'Não administrada',
}
export function DoseBadge({ state }: { state: DoseSlot['state'] }) {
  switch (state) {
    case 'administrada':
      return <Badge tone="ok" icon={<CheckCircle2 />}>Administrada</Badge>
    case 'pendente':
      return <Badge tone="petrol" icon={<Clock />}>Pendente</Badge>
    case 'atrasada':
      return <Badge tone="orange" icon={<AlertTriangle />}>Atrasada</Badge>
    case 'recusada':
      return <Badge tone="warn" icon={<XCircle />}>Recusada</Badge>
    case 'adiada':
      return <Badge tone="warn" icon={<CircleDashed />}>Adiada</Badge>
    default:
      return <Badge tone="neutral" icon={<Ban />}>Não administrada</Badge>
  }
}

export function ControlledBadge() {
  return (
    <Badge tone="orange" icon={<ShieldAlert />}>
      Controlado
    </Badge>
  )
}
export function ColdBadge() {
  return (
    <Badge tone="teal" icon={<Snowflake />}>
      Cadeia fria
    </Badge>
  )
}
export function ItemFlags({ item }: { item: Pick<StockItem, 'controlled' | 'coldChain'> }) {
  if (!item.controlled && !item.coldChain) return null
  return (
    <>
      {item.controlled && <ControlledBadge />}
      {item.coldChain && <ColdBadge />}
    </>
  )
}

export function LevelBadge({ item }: { item: StockItem }) {
  const l: StockLevel = stockLevel(item)
  return l === 'zerado' ? (
    <Badge tone="danger" icon={<PackageX />}>Sem estoque</Badge>
  ) : l === 'baixo' ? (
    <Badge tone="warn" icon={<PackageMinus />}>Abaixo do mínimo</Badge>
  ) : (
    <Badge tone="ok" icon={<CheckCircle2 />}>Estoque adequado</Badge>
  )
}
export function ExpiryBadge({ state }: { state: ExpiryState }) {
  return state === 'vencido' ? (
    <Badge tone="danger" icon={<CalendarX2 />}>Vencido</Badge>
  ) : state === 'vencendo' ? (
    <Badge tone="warn" icon={<CalendarClock />}>Vence em breve</Badge>
  ) : (
    <Badge tone="ok" icon={<CheckCircle2 />}>Na validade</Badge>
  )
}
export const itemExpiry = (i: StockItem) => worstExpiry(i)
export const lotState = (l: StockLot) => lotExpiry(l)

export const MED_FORMS = ['Comprimido', 'Cápsula', 'Solução oral', 'Gotas', 'Xarope', 'Injetável', 'Pomada ou creme', 'Colírio', 'Inalatório', 'Adesivo', 'Supositório', 'Outra'].map((f) => ({ value: f, label: f }))
export const MED_UNITS = ['comprimido', 'cápsula', 'frasco', 'ampola', 'bisnaga', 'tubo', 'sachê', 'adesivo', 'caixa'].map((u) => ({ value: u, label: u }))
export const LOCATIONS = ['Farmácia', 'Almoxarifado central', 'Posto de enfermagem', 'Cozinha'].map((l) => ({ value: l, label: l }))
