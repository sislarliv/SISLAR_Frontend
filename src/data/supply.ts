import type { Administration, Dispensation, Equipment, ImportLog, Inventory, Prescription, PurchaseRequest, Sensor, StockItem, StockMovement, TempAlert, TempReading } from '@/lib/supply-types'
import { at } from './seed'
import { PATIENTS } from './patients'

/** Dados demonstrativos, sempre relativos a "agora". Em produção: /api/estoque, /api/farmacia, /api/temperatura. */
const dayStr = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toISOString().slice(0, 10)
}
function rng(seed: number) {
  let a = seed + 1
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const lot = (id: string, code: string, expiryOffset: number, qty: number, supplier = 'Distribuidora Vale Verde', recv = -40) => ({ id, code, expiry: dayStr(expiryOffset), qty, supplier, receivedAt: at(-recv, 9) })

type Seed = Omit<StockItem, 'active'>
const ITEMS_RAW: Seed[] = [
  { id: 'm01', name: 'Losartana potássica', activeIngredient: 'Losartana', form: 'Comprimido', strength: '50 mg', kind: 'medicamento', unit: 'comprimido', minQty: 400, location: 'Farmácia', lots: [lot('m01a', 'LP2411', 200, 620), lot('m01b', 'LP2503', 380, 900)] },
  { id: 'm02', name: 'Metformina', activeIngredient: 'Cloridrato de metformina', form: 'Comprimido', strength: '850 mg', kind: 'medicamento', unit: 'comprimido', minQty: 500, location: 'Farmácia', lots: [lot('m02a', 'MF2408', 40, 180), lot('m02b', 'MF2502', 300, 240)] },
  { id: 'm03', name: 'Sinvastatina', activeIngredient: 'Sinvastatina', form: 'Comprimido', strength: '20 mg', kind: 'medicamento', unit: 'comprimido', minQty: 300, location: 'Farmácia', lots: [lot('m03a', 'SV2501', 420, 760)] },
  { id: 'm04', name: 'Ácido acetilsalicílico', activeIngredient: 'AAS', form: 'Comprimido', strength: '100 mg', kind: 'medicamento', unit: 'comprimido', minQty: 300, location: 'Farmácia', lots: [lot('m04a', 'AS2410', -12, 150), lot('m04b', 'AS2506', 330, 420)] },
  { id: 'm05', name: 'Omeprazol', activeIngredient: 'Omeprazol', form: 'Cápsula', strength: '20 mg', kind: 'medicamento', unit: 'cápsula', minQty: 300, location: 'Farmácia', lots: [lot('m05a', 'OM2412', 150, 540)] },
  { id: 'm06', name: 'Levotiroxina sódica', activeIngredient: 'Levotiroxina', form: 'Comprimido', strength: '50 mcg', kind: 'medicamento', unit: 'comprimido', minQty: 200, location: 'Farmácia', lots: [lot('m06a', 'LV2503', 260, 120)] },
  { id: 'm07', name: 'Insulina humana NPH', activeIngredient: 'Insulina NPH', form: 'Frasco-ampola 10 mL', strength: '100 UI/mL', kind: 'medicamento', unit: 'frasco', minQty: 10, location: 'Farmácia', coldChain: true, lots: [lot('m07a', 'IN2412', 55, 6), lot('m07b', 'IN2503', 210, 8)] },
  { id: 'm08', name: 'Dipirona sódica', activeIngredient: 'Dipirona', form: 'Solução oral', strength: '500 mg/mL', kind: 'medicamento', unit: 'frasco', minQty: 10, location: 'Farmácia', lots: [lot('m08a', 'DP2505', 360, 24)] },
  { id: 'm09', name: 'Clonazepam', activeIngredient: 'Clonazepam', form: 'Comprimido', strength: '2 mg', kind: 'medicamento', unit: 'comprimido', minQty: 60, controlled: true, location: 'Farmácia', lots: [lot('m09a', 'CZ2409', 300, 90)] },
  { id: 'm10', name: 'Diazepam', activeIngredient: 'Diazepam', form: 'Comprimido', strength: '5 mg', kind: 'medicamento', unit: 'comprimido', minQty: 60, controlled: true, location: 'Farmácia', lots: [lot('m10a', 'DZ2502', 25, 30)] },
  { id: 'm11', name: 'Furosemida', activeIngredient: 'Furosemida', form: 'Comprimido', strength: '40 mg', kind: 'medicamento', unit: 'comprimido', minQty: 200, location: 'Farmácia', lots: [lot('m11a', 'FU2504', 280, 420)] },
  { id: 'm12', name: 'Enalapril', activeIngredient: 'Maleato de enalapril', form: 'Comprimido', strength: '10 mg', kind: 'medicamento', unit: 'comprimido', minQty: 300, location: 'Farmácia', lots: [lot('m12a', 'EN2501', 390, 640)] },
  { id: 'm13', name: 'Donepezila', activeIngredient: 'Cloridrato de donepezila', form: 'Comprimido', strength: '5 mg', kind: 'medicamento', unit: 'comprimido', minQty: 120, location: 'Farmácia', lots: [lot('m13a', 'DO2411', 170, 0)] },
  { id: 'm14', name: 'Lubrificante ocular (colírio)', activeIngredient: 'Carmelose sódica', form: 'Colírio', strength: '5 mg/mL', kind: 'medicamento', unit: 'frasco', minQty: 8, location: 'Farmácia', lots: [lot('m14a', 'CL2412', 18, 5)] },
  { id: 'm15', name: 'Paracetamol', activeIngredient: 'Paracetamol', form: 'Comprimido', strength: '750 mg', kind: 'medicamento', unit: 'comprimido', minQty: 200, location: 'Farmácia', lots: [lot('m15a', 'PA2506', 340, 520)] },

  { id: 'i01', name: 'Fralda geriátrica G', kind: 'higiene', unit: 'pacote', minQty: 60, location: 'Almoxarifado central', lots: [lot('i01a', 'FG-0918', 700, 38, 'Cuidar Descartáveis')] },
  { id: 'i02', name: 'Fralda geriátrica M', kind: 'higiene', unit: 'pacote', minQty: 40, location: 'Almoxarifado central', lots: [lot('i02a', 'FM-0922', 700, 95, 'Cuidar Descartáveis')] },
  { id: 'i03', name: 'Luva de procedimento M', kind: 'epi', unit: 'caixa', minQty: 30, location: 'Almoxarifado central', lots: [lot('i03a', 'LU-2201', 520, 64, 'MedPro Suprimentos')] },
  { id: 'i04', name: 'Máscara cirúrgica descartável', kind: 'epi', unit: 'caixa', minQty: 20, location: 'Almoxarifado central', lots: [lot('i04a', 'MC-1107', 480, 22, 'MedPro Suprimentos')] },
  { id: 'i05', name: 'Seringa descartável 3 mL', kind: 'insumo_enfermagem', unit: 'unidade', minQty: 300, location: 'Posto de enfermagem', lots: [lot('i05a', 'SR-3310', 600, 410, 'MedPro Suprimentos')] },
  { id: 'i06', name: 'Gaze estéril 7,5 x 7,5 cm', kind: 'insumo_enfermagem', unit: 'pacote', minQty: 80, location: 'Posto de enfermagem', lots: [lot('i06a', 'GZ-5521', 45, 120, 'MedPro Suprimentos')] },
  { id: 'i07', name: 'Tira reagente de glicemia', kind: 'insumo_enfermagem', unit: 'caixa', minQty: 12, location: 'Posto de enfermagem', lots: [lot('i07a', 'TG-0841', 20, 7, 'Diagnóstica Sul'), lot('i07b', 'TG-0902', 200, 4, 'Diagnóstica Sul')] },
  { id: 'i08', name: 'Soro fisiológico 0,9% 500 mL', kind: 'insumo_enfermagem', unit: 'bolsa', minQty: 40, location: 'Almoxarifado central', lots: [lot('i08a', 'SF-7710', 330, 88, 'Distribuidora Vale Verde')] },
  { id: 'i09', name: 'Álcool 70% 1 L', kind: 'limpeza', unit: 'frasco', minQty: 24, location: 'Almoxarifado central', lots: [lot('i09a', 'AL-3320', 410, 15, 'Limpa Mais')] },
  { id: 'i10', name: 'Espessante alimentar 225 g', kind: 'alimentacao', unit: 'lata', minQty: 18, location: 'Cozinha', lots: [lot('i10a', 'ES-6602', 150, 21, 'NutriCare')] },
  { id: 'i11', name: 'Suplemento nutricional oral', kind: 'alimentacao', unit: 'unidade', minQty: 60, location: 'Cozinha', lots: [lot('i11a', 'SN-1201', 28, 70, 'NutriCare')] },
  { id: 'i12', name: 'Sabonete líquido 5 L', kind: 'limpeza', unit: 'galão', minQty: 6, location: 'Almoxarifado central', lots: [lot('i12a', 'SB-9013', 800, 0, 'Limpa Mais')] },
]
export const SEED_ITEMS: StockItem[] = ITEMS_RAW.map((i) => ({ ...i, active: true }))

export const SEED_MOVEMENTS: StockMovement[] = (() => {
  const out: StockMovement[] = []
  let n = 1
  const r = rng(11)
  for (const it of SEED_ITEMS) {
    for (const l of it.lots) {
      out.push({ id: `mv${n++}`, itemId: it.id, lotId: l.id, type: 'entrada', delta: l.qty + Math.round(l.qty * 0.3), balanceAfter: l.qty + Math.round(l.qty * 0.3), reason: 'Compra', document: `NF ${String(2000 + n * 7)}`, byId: it.kind === 'medicamento' ? 's08' : 's10', at: l.receivedAt })
      if (l.qty > 0) out.push({ id: `mv${n++}`, itemId: it.id, lotId: l.id, type: 'saida', delta: -Math.round(l.qty * 0.3), balanceAfter: l.qty, reason: it.kind === 'medicamento' ? 'Dispensação' : 'Consumo do setor', byId: it.kind === 'medicamento' ? 's08' : 's10', at: at(Math.floor(r() * 6), 8 + Math.floor(r() * 8), Math.floor(r() * 59)) })
    }
  }
  out.push({ id: `mv${n++}`, itemId: 'm04', lotId: 'm04a', type: 'descarte', delta: -10, balanceAfter: 150, reason: 'Embalagem violada', byId: 's08', at: at(4, 10, 20), note: 'Descarte conforme POP de resíduos.' })
  return out.sort((a, b) => +new Date(b.at) - +new Date(a.at))
})()

/* ---------- Prescrições e administração ---------- */
const MED_PLAN: { item: string; dose: string; units: number; route: string; times: string[] }[] = [
  { item: 'm01', dose: '1 comprimido', units: 1, route: 'Oral', times: ['08:00', '20:00'] },
  { item: 'm02', dose: '1 comprimido', units: 1, route: 'Oral', times: ['08:00', '13:00', '20:00'] },
  { item: 'm03', dose: '1 comprimido', units: 1, route: 'Oral', times: ['21:00'] },
  { item: 'm04', dose: '1 comprimido', units: 1, route: 'Oral', times: ['09:00'] },
  { item: 'm05', dose: '1 cápsula', units: 1, route: 'Oral', times: ['07:00'] },
  { item: 'm06', dose: '1 comprimido', units: 1, route: 'Oral', times: ['06:30'] },
  { item: 'm07', dose: 'Conforme esquema do prescritor', units: 0, route: 'Subcutânea', times: ['07:30', '19:00'] },
  { item: 'm09', dose: '1 comprimido', units: 1, route: 'Oral', times: ['21:30'] },
  { item: 'm11', dose: '1 comprimido', units: 1, route: 'Oral', times: ['08:00'] },
  { item: 'm12', dose: '1 comprimido', units: 1, route: 'Oral', times: ['08:00', '20:00'] },
  { item: 'm13', dose: '1 comprimido', units: 1, route: 'Oral', times: ['20:00'] },
  { item: 'm14', dose: '1 gota em cada olho', units: 0, route: 'Ocular', times: ['09:00', '15:00', '21:00'] },
  { item: 'm15', dose: '1 comprimido se dor', units: 1, route: 'Oral', times: ['12:00'] },
]
export const SEED_PRESCRIPTIONS: Prescription[] = (() => {
  const r = rng(29)
  const out: Prescription[] = []
  let n = 1
  PATIENTS.slice(0, 20).forEach((p, idx) => {
    const count = 2 + Math.floor(r() * 3)
    const used = new Set<number>()
    for (let k = 0; k < count; k++) {
      let i = Math.floor(r() * MED_PLAN.length)
      while (used.has(i)) i = (i + 1) % MED_PLAN.length
      used.add(i)
      const m = MED_PLAN[i]
      out.push({ id: `rx${n++}`, patientId: p.id, itemId: m.item, dose: m.dose, unitsPerDose: m.units, route: m.route, times: m.times, startDate: dayStr(-30 - Math.floor(r() * 200)), prescriberId: 's05', status: 'ativa', createdAt: at(30 + idx, 10), notes: m.item === 'm09' ? 'Medicamento controlado: dupla conferência na administração.' : undefined })
    }
  })
  out.push({ id: `rx${n++}`, patientId: 'p02', itemId: 'm08', dose: '40 gotas', unitsPerDose: 0, route: 'Oral', times: ['06:00'], startDate: dayStr(-90), endDate: dayStr(-10), prescriberId: 's05', status: 'encerrada', createdAt: at(90, 10), statusReason: 'Tratamento concluído' })
  return out
})()

export const SEED_ADMINS: Administration[] = (() => {
  const r = rng(53)
  const out: Administration[] = []
  let n = 1
  const today = new Date()
  const nurseFor = () => (r() > 0.5 ? 's04' : 's13')
  for (const p of SEED_PRESCRIPTIONS.filter((x) => x.status === 'ativa')) {
    for (const t of p.times) {
      const [h, m] = t.split(':').map(Number)
      for (const back of [2, 1, 0]) {
        const d = new Date(today)
        d.setDate(d.getDate() - back)
        d.setHours(h, m, 0, 0)
        if (+d > Date.now() - 75 * 60 * 1000) continue
        if (back === 0 && r() < 0.12) continue // algumas doses de hoje ficam sem registro (atrasadas)
        const roll = r()
        out.push({ id: `ad${n++}`, prescriptionId: p.id, patientId: p.patientId, itemId: p.itemId, scheduledAt: d.toISOString(), status: roll < 0.93 ? 'administrada' : roll < 0.97 ? 'recusada' : 'adiada', reason: roll >= 0.93 ? (roll < 0.97 ? 'Recusou a medicação, orientado(a) e reoferecido(a) depois' : 'Em procedimento de higiene no horário') : undefined, byId: nurseFor(), at: new Date(+d + 6 * 60000).toISOString(), checkerId: p.itemId === 'm09' ? 's03' : undefined })
      }
    }
  }
  return out
})()

export const SEED_DISPENSATIONS: Dispensation[] = (() => {
  const r = rng(71)
  const out: Dispensation[] = []
  for (let i = 0; i < 14; i++) {
    const rx = SEED_PRESCRIPTIONS[Math.floor(r() * 30)]
    const item = SEED_ITEMS.find((x) => x.id === rx.itemId)!
    out.push({ id: `dp${i + 1}`, patientId: rx.patientId, itemId: rx.itemId, lotId: item.lots[0].id, qty: 30 * rx.times.length, prescriptionId: rx.id, byId: 's08', checkerId: item.controlled ? 's03' : undefined, at: at(Math.floor(i / 2), 9 + (i % 6), 10) })
  }
  return out.sort((a, b) => +new Date(b.at) - +new Date(a.at))
})()

export const SEED_PURCHASES: PurchaseRequest[] = [
  { id: 'pr1', itemId: 'm13', qty: 240, status: 'solicitada', requestedById: 's08', at: at(1, 11), note: 'Sem saldo para a próxima dispensação mensal.' },
  { id: 'pr2', itemId: 'i12', qty: 12, status: 'aprovada', requestedById: 's10', at: at(2, 15), decidedById: 's01' },
  { id: 'pr3', itemId: 'i07', qty: 20, status: 'recebida', requestedById: 's10', at: at(9, 9), decidedById: 's01' },
]

export const SEED_INVENTORIES: Inventory[] = [
  { id: 'inv1', title: 'Contagem mensal — Almoxarifado central', location: 'Almoxarifado central', startedAt: at(21, 8), closedAt: at(21, 12), status: 'concluida', byId: 's10', lines: SEED_ITEMS.filter((i) => i.location === 'Almoxarifado central').flatMap((i) => i.lots.map((l, k) => ({ itemId: i.id, lotId: l.id, systemQty: l.qty, countedQty: k === 0 && i.id === 'i09' ? l.qty - 1 : l.qty, justification: k === 0 && i.id === 'i09' ? 'Frasco quebrado durante a limpeza' : undefined }))) },
]

/* ---------- Temperatura ---------- */
export const SEED_EQUIPMENT: Equipment[] = [
  { id: 'eq1', name: 'Geladeira de medicamentos', kind: 'geladeira', location: 'Farmácia', contents: 'Insulinas e medicamentos refrigerados', minC: 2, maxC: 8, sensorId: 'sn1', active: true },
  { id: 'eq2', name: 'Geladeira do posto de enfermagem', kind: 'geladeira', location: 'Posto de enfermagem', contents: 'Insumos refrigerados do plantão', minC: 2, maxC: 8, sensorId: 'sn2', active: true },
  { id: 'eq3', name: 'Freezer da cozinha 01', kind: 'freezer', location: 'Cozinha', contents: 'Carnes e preparações congeladas', minC: -25, maxC: -15, sensorId: 'sn3', active: true },
  { id: 'eq4', name: 'Freezer da cozinha 02', kind: 'freezer', location: 'Cozinha', contents: 'Frutas e polpas', minC: -25, maxC: -15, active: true },
  { id: 'eq5', name: 'Câmara fria de hortifrúti', kind: 'camara', location: 'Cozinha', contents: 'Legumes, verduras e frutas', minC: 0, maxC: 10, active: true },
  { id: 'eq6', name: 'Sala da farmácia', kind: 'ambiente', location: 'Farmácia', contents: 'Armazenamento de medicamentos em temperatura ambiente', minC: 15, maxC: 30, sensorId: 'sn4', active: true },
]
export const SEED_READINGS: TempReading[] = (() => {
  const r = rng(97)
  const out: TempReading[] = []
  let n = 1
  const base: Record<string, number> = { eq1: 4.6, eq2: 5.1, eq3: -19.5, eq4: -20, eq5: 5.5, eq6: 23 }
  const noise: Record<string, number> = { eq1: 0.9, eq2: 1.0, eq3: 1.3, eq4: 1.3, eq5: 1.6, eq6: 1.6 }
  for (let back = 7; back >= 0; back--) {
    for (const eq of SEED_EQUIPMENT) {
      const sensor = !!eq.sensorId
      const hours = sensor ? [0, 4, 8, 12, 16, 20] : [8, 15]
      for (const h of hours) {
        const d = new Date()
        d.setDate(d.getDate() - back)
        d.setHours(h, 0, 0, 0)
        if (+d > Date.now()) continue
        let v = base[eq.id] + (r() - 0.5) * 2 * noise[eq.id]
        if (back === 3 && eq.id === 'eq1' && (h === 12 || h === 16)) v = 9.4 - (h === 16 ? 0.9 : 0)
        if (back === 0 && eq.id === 'eq4' && h >= 8) v = -12.5 + (h - 8) * 0.1
        if (back === 0 && eq.id === 'eq4' && h < 8) v = -18.4
        out.push({ id: `rd${n++}`, equipmentId: eq.id, at: d.toISOString(), valueC: Math.round(v * 10) / 10, source: sensor ? 'sensor' : 'manual', byId: sensor ? undefined : r() > 0.5 ? 's10' : 's04' })
      }
    }
  }
  return out
})()
export const SEED_TEMP_ALERTS: TempAlert[] = (() => {
  const out: TempAlert[] = []
  const first = SEED_READINGS.find((x) => x.equipmentId === 'eq1' && x.valueC > 8)
  if (first) out.push({ id: 'ta1', equipmentId: 'eq1', readingId: first.id, at: first.at, valueC: first.valueC, minC: 2, maxC: 8, status: 'resolvido', ackById: 's08', ackAt: new Date(+new Date(first.at) + 25 * 60000).toISOString(), resolvedById: 's08', resolvedAt: new Date(+new Date(first.at) + 3 * 3600000).toISOString(), action: 'Porta da geladeira estava mal vedada. Vedação ajustada, itens conferidos e temperatura normalizada na leitura seguinte.' })
  const open = SEED_READINGS.filter((x) => x.equipmentId === 'eq4' && x.valueC > -15).sort((a, b) => a.at.localeCompare(b.at))[0]
  if (open) out.push({ id: 'ta2', equipmentId: 'eq4', readingId: open.id, at: open.at, valueC: open.valueC, minC: -25, maxC: -15, status: 'aberto' })
  return out.sort((a, b) => +new Date(b.at) - +new Date(a.at))
})()
export const SEED_SENSORS: Sensor[] = [
  { id: 'sn1', label: 'Sensor geladeira da farmácia', serial: 'TH-0041', protocol: 'MQTT', equipmentId: 'eq1', intervalMin: 240, lastSeenAt: at(0, 0, 0), battery: 86, active: true },
  { id: 'sn2', label: 'Sensor geladeira do posto', serial: 'TH-0042', protocol: 'MQTT', equipmentId: 'eq2', intervalMin: 240, lastSeenAt: at(0, 0, 0), battery: 18, active: true },
  { id: 'sn3', label: 'Sensor freezer 01', serial: 'TH-0057', protocol: 'LoRaWAN', equipmentId: 'eq3', intervalMin: 240, lastSeenAt: at(2, 8, 0), battery: 64, active: true },
  { id: 'sn4', label: 'Sensor sala da farmácia', serial: 'TH-0063', protocol: 'HTTP', equipmentId: 'eq6', intervalMin: 240, lastSeenAt: at(0, 0, 0), battery: 92, active: true },
  { id: 'sn5', label: 'Sensor reserva', serial: 'TH-0070', protocol: 'MQTT', intervalMin: 240, battery: 100, active: true },
]
export const SEED_IMPORTS: ImportLog[] = [
  { id: 'im1', kind: 'estoque', filename: 'planilha-almoxarifado-2024.csv', at: at(30, 14), byId: 's10', total: 48, imported: 46, rejected: 2, errors: ['Linha 12: unidade ausente', 'Linha 31: estoque mínimo não numérico'] },
]
