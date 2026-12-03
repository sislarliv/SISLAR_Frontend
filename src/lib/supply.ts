import type { Equipment, Prescription, StockItem, StockLot, TempReading, Administration } from './supply-types'
import { diffDays, startOfDay } from './format'

export const sumQty = (item: StockItem) => item.lots.reduce((s, l) => s + l.qty, 0)

export type ExpiryState = 'vencido' | 'vencendo' | 'ok'
export const EXPIRY_WARN_DAYS = 60
/** dias até o vencimento (negativo = vencido) */
export const daysToExpiry = (expiry: string) => diffDays(expiry + 'T12:00:00')
export const lotExpiry = (l: Pick<StockLot, 'expiry'>): ExpiryState => {
  if (!l.expiry) return 'ok'
  const d = daysToExpiry(l.expiry)
  return d < 0 ? 'vencido' : d <= EXPIRY_WARN_DAYS ? 'vencendo' : 'ok'
}
export const usableQty = (item: StockItem) => item.lots.filter((l) => lotExpiry(l) !== 'vencido').reduce((s, l) => s + l.qty, 0)

export type StockLevel = 'zerado' | 'baixo' | 'ok'
export const stockLevel = (item: StockItem): StockLevel => {
  const q = usableQty(item)
  return q <= 0 ? 'zerado' : q < item.minQty ? 'baixo' : 'ok'
}
export const worstExpiry = (item: StockItem): ExpiryState => {
  const lots = item.lots.filter((l) => l.qty > 0)
  if (lots.some((l) => lotExpiry(l) === 'vencido')) return 'vencido'
  if (lots.some((l) => lotExpiry(l) === 'vencendo')) return 'vencendo'
  return 'ok'
}
/** Lotes em ordem FEFO (primeiro a vencer, primeiro a sair), sem vencidos e sem saldo zero */
export const fefoLots = (item: StockItem) => item.lots.filter((l) => l.qty > 0 && lotExpiry(l) !== 'vencido').sort((a, b) => (a.expiry || '9999-12-31').localeCompare(b.expiry || '9999-12-31'))

export const ITEM_KIND_LABEL: Record<StockItem['kind'], string> = {
  medicamento: 'Medicamento',
  insumo_enfermagem: 'Insumo de enfermagem',
  higiene: 'Higiene e conforto',
  alimentacao: 'Alimentação e nutrição',
  limpeza: 'Limpeza',
  epi: 'EPI',
  utilitario: 'Utilitário',
}

export const itemLabel = (i: Pick<StockItem, 'name' | 'strength'>) => (i.strength ? `${i.name} ${i.strength}` : i.name)

/* ---------- Temperatura ---------- */
export type TempState = 'ok' | 'fora' | 'sem_leitura'
export const inRange = (v: number, e: Pick<Equipment, 'minC' | 'maxC'>) => v >= e.minC && v <= e.maxC
export const fmtC = (v: number) => `${v.toFixed(1).replace('.', ',')} °C`
export const lastReading = (readings: TempReading[], equipmentId: string) =>
  readings.filter((r) => r.equipmentId === equipmentId).sort((a, b) => +new Date(b.at) - +new Date(a.at))[0]
export const tempState = (e: Equipment, readings: TempReading[]): TempState => {
  const r = lastReading(readings, e.id)
  return !r ? 'sem_leitura' : inRange(r.valueC, e) ? 'ok' : 'fora'
}
export const EQUIP_KIND_LABEL: Record<Equipment['kind'], string> = { freezer: 'Freezer', geladeira: 'Geladeira', camara: 'Câmara fria', ambiente: 'Ambiente' }
/** Leituras manuais esperadas por dia (manhã e tarde) */
export const REQUIRED_SLOTS = [
  { id: 'manha', label: 'Manhã', from: 5, to: 12 },
  { id: 'tarde', label: 'Tarde', from: 12, to: 20 },
] as const
export const slotDone = (readings: TempReading[], equipmentId: string, slot: (typeof REQUIRED_SLOTS)[number]) =>
  readings.some((r) => {
    if (r.equipmentId !== equipmentId || diffDays(r.at) !== 0) return false
    const h = new Date(r.at).getHours()
    return h >= slot.from && h < slot.to
  })

/* ---------- Medicação ---------- */
export const todayAt = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const d = startOfDay(new Date())
  d.setHours(h, m, 0, 0)
  return d
}
export interface DoseSlot {
  key: string
  prescription: Prescription
  scheduledAt: string
  administration?: Administration
  state: 'administrada' | 'recusada' | 'adiada' | 'nao_administrada' | 'atrasada' | 'pendente'
}
/** Doses previstas para hoje (a partir das prescrições ativas) cruzadas com os registros de administração */
export function dosesForToday(prescriptions: Prescription[], admins: Administration[]): DoseSlot[] {
  const today = new Date().toISOString().slice(0, 10)
  const out: DoseSlot[] = []
  for (const p of prescriptions) {
    if (p.status !== 'ativa' || p.startDate > today || (p.endDate && p.endDate < today)) continue
    for (const t of p.times) {
      const scheduledAt = todayAt(t).toISOString()
      const administration = admins.find((a) => a.prescriptionId === p.id && a.scheduledAt === scheduledAt)
      const late = Date.now() - +new Date(scheduledAt) > 60 * 60 * 1000
      out.push({ key: `${p.id}@${t}`, prescription: p, scheduledAt, administration, state: administration ? administration.status : late ? 'atrasada' : 'pendente' })
    }
  }
  return out.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
}
