/**
 * Serviços dos módulos do Grupo 2 — Farmácia (E04), Estoque/Almoxarifado (E05) e Temperatura (E06).
 * Cada função chama a API real e converte a resposta para os tipos usados pelas telas (adapters).
 */
import { ApiError, api, list } from '@/lib/api'
import type {
  AdminStatus,
  Administration,
  Dispensation,
  Equipment,
  ItemKind,
  MovementType,
  Prescription,
  Sensor,
  StockItem,
  StockLot,
  StockMovement,
  TempAlert,
  TempReading,
} from '@/lib/supply-types'

/* ============================== Formatos da API ============================== */

interface ApiLote {
  id: string
  codigo: string
  validade: string | null
  saldo: number
  fornecedor?: string | null
  localId?: string
}
interface ApiMedicamento {
  id: string
  nome: string
  unidade: string
  ativo: boolean
  principioAtivo?: string | null
  apresentacao?: string | null
  concentracao?: string | null
  controlado?: boolean
  cadeiaFrio?: boolean
  quantidadeMinima: number
  saldo: number
  lotes: ApiLote[]
}
interface ApiItem {
  id: string
  nome: string
  categoria: string
  unidade: string
  ativo: boolean
  saldo: number
  quantidadeMinima: number
  localNome?: string | null
  lotes?: ApiLote[]
}
interface ApiMovimentacao {
  id: string
  loteId: string | null
  produtoId: string
  tipo: string
  quantidade: number
  variacao: number
  saldoApos: number
  motivo: string | null
  ocorridoEm: string
}
interface ApiPrescricao {
  id: string
  situacao: Prescription['status']
  inicioEm: string
  terminoEm: string | null
  motivoSituacao: string | null
  criadoEm: string
  patientId: string
  itens: { id: string; produtoId: string; nome: string; dose: string; unidadesPorDose: number; via: string; instrucoes: string | null; horarios: string[] }[]
}
interface ApiAdministracao {
  id: string
  itemPrescricaoId: string
  patientId: string
  agendadoEm: string
  situacao: AdminStatus | 'cancelada'
  quantidadeAdministrada: number | null
  motivo: string | null
  registradoEm: string
}
interface ApiDispensacao {
  id: string
  dispensadoEm: string
  observacao: string | null
  patientId: string
  itens: { id: string; produtoId: string; loteId: string; quantidade: number }[]
}
interface ApiEquipamento {
  id: string
  name: string
  location: string
  kind: Equipment['kind']
  content: string | null
  minTemp: number
  maxTemp: number
  active: boolean
  lastValue: number | null
  sensors: { id: string; code: string; active: boolean; protocolo?: string | null; intervaloMinutos?: number | null }[]
}
interface ApiEquipamentoDetalhe extends ApiEquipamento {
  readings: { id: string; medidoEm: string; temperaturaC: number; origem: TempReading['source']; observacao: string | null }[]
  alerts: { id: string; situacao: string; motivoReconhecimento: string | null; motivoResolucao: string | null; medidoEm: string; temperaturaC: number }[]
}
interface ApiAlerta {
  id: string
  situacao: 'aberta' | 'reconhecida' | 'resolvida'
  equipamentoId: string
  medidoEm: string
  temperaturaC: number
  limiteMinimoC: number
  limiteMaximoC: number
}

/* ============================== Adapters ============================== */

const KINDS: ItemKind[] = ['medicamento', 'insumo_enfermagem', 'higiene', 'alimentacao', 'limpeza', 'epi', 'utilitario']
const toLot = (l: ApiLote): StockLot => ({ id: l.id, code: l.codigo, expiry: l.validade ?? '', qty: Number(l.saldo), supplier: l.fornecedor ?? undefined, receivedAt: '' })

export const toMedItem = (m: ApiMedicamento): StockItem => ({
  id: m.id,
  name: m.nome,
  kind: 'medicamento',
  unit: m.unidade,
  minQty: Number(m.quantidadeMinima),
  location: 'Farmácia',
  active: m.ativo,
  lots: (m.lotes ?? []).map(toLot),
  activeIngredient: m.principioAtivo ?? undefined,
  form: m.apresentacao ?? undefined,
  strength: m.concentracao ?? undefined,
  controlled: !!m.controlado,
  coldChain: !!m.cadeiaFrio,
})
export const toStockItem = (i: ApiItem): StockItem => ({
  id: i.id,
  name: i.nome,
  kind: (KINDS as string[]).includes(i.categoria) ? (i.categoria as ItemKind) : 'utilitario',
  unit: i.unidade,
  minQty: Number(i.quantidadeMinima),
  location: i.localNome ?? 'Almoxarifado central',
  active: i.ativo,
  lots: (i.lotes ?? []).map(toLot),
})
/** Junta o cadastro geral (estoque) com os dados clínicos dos medicamentos (farmácia). */
export function mergeItems(general: StockItem[], meds: StockItem[]): StockItem[] {
  const byId = new Map(general.map((i) => [i.id, i]))
  for (const m of meds) {
    const g = byId.get(m.id)
    byId.set(m.id, g ? { ...g, ...m, location: g.location, lots: m.lots.length ? m.lots : g.lots } : m)
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
}

const MOVE_TYPES: MovementType[] = ['entrada', 'saida', 'ajuste', 'descarte']
const toMovement = (m: ApiMovimentacao): StockMovement => ({
  id: m.id,
  itemId: m.produtoId,
  lotId: m.loteId ?? undefined,
  type: (MOVE_TYPES as string[]).includes(m.tipo) ? (m.tipo as MovementType) : m.variacao >= 0 ? 'entrada' : 'saida',
  delta: Number(m.variacao),
  balanceAfter: Number(m.saldoApos),
  reason: m.motivo ?? '',
  byId: '',
  at: m.ocorridoEm,
})

const toPrescriptions = (p: ApiPrescricao): Prescription[] =>
  p.itens.map((it) => ({
    id: it.id,
    rxId: p.id,
    patientId: p.patientId,
    itemId: it.produtoId,
    dose: it.dose,
    unitsPerDose: Number(it.unidadesPorDose),
    route: it.via,
    times: it.horarios,
    startDate: p.inicioEm.slice(0, 10),
    endDate: p.terminoEm ? p.terminoEm.slice(0, 10) : undefined,
    prescriberId: '',
    status: p.situacao,
    notes: it.instrucoes ?? undefined,
    statusReason: p.motivoSituacao ?? undefined,
    createdAt: p.criadoEm,
  }))

const toAdministration = (a: ApiAdministracao, rxs: Prescription[]): Administration => ({
  id: a.id,
  prescriptionId: a.itemPrescricaoId,
  patientId: a.patientId,
  itemId: rxs.find((r) => r.id === a.itemPrescricaoId)?.itemId ?? '',
  scheduledAt: a.agendadoEm,
  status: a.situacao === 'cancelada' ? 'nao_administrada' : a.situacao,
  reason: a.motivo ?? undefined,
  byId: '',
  at: a.registradoEm,
})

const toDispensations = (d: ApiDispensacao): Dispensation[] =>
  d.itens.map((it) => ({ id: it.id, patientId: d.patientId, itemId: it.produtoId, lotId: it.loteId, qty: Number(it.quantidade), byId: '', at: d.dispensadoEm, note: d.observacao ?? undefined }))

const toEquipment = (e: ApiEquipamento): Equipment => ({
  id: e.id,
  name: e.name,
  kind: e.kind,
  location: e.location,
  contents: e.content ?? '',
  minC: Number(e.minTemp),
  maxC: Number(e.maxTemp),
  sensorId: e.sensors[0]?.id,
  active: e.active,
})
const toSensors = (e: ApiEquipamento): Sensor[] =>
  e.sensors.map((s) => ({
    id: s.id,
    label: s.code,
    serial: s.code,
    protocol: (['MQTT', 'HTTP', 'LoRaWAN'].includes(String(s.protocolo)) ? s.protocolo : 'HTTP') as Sensor['protocol'],
    equipmentId: e.id,
    intervalMin: s.intervaloMinutos ?? 0,
    active: s.active,
  }))
const ALERT_STATUS: Record<ApiAlerta['situacao'], TempAlert['status']> = { aberta: 'aberto', reconhecida: 'reconhecido', resolvida: 'resolvido' }

/* ============================== Leitura por módulo ============================== */

export async function loadFarmacia() {
  const [meds, rx, adm, disp] = await Promise.all([
    list<ApiMedicamento>('/api/farmacia/medicamentos'),
    list<ApiPrescricao>('/api/farmacia/prescricoes'),
    list<ApiAdministracao>('/api/farmacia/administracoes'),
    list<ApiDispensacao>('/api/farmacia/dispensacoes'),
  ])
  const prescriptions = rx.flatMap(toPrescriptions)
  return {
    meds: meds.map(toMedItem),
    prescriptions,
    administrations: adm.map((a) => toAdministration(a, prescriptions)),
    dispensations: disp.flatMap(toDispensations),
  }
}

export async function loadEstoque() {
  const [items, moves] = await Promise.all([list<ApiItem>('/api/estoque/itens'), list<ApiMovimentacao>('/api/estoque/movimentacoes')])
  return { items: items.map(toStockItem), movements: moves.map(toMovement) }
}

export async function loadTemperatura() {
  const eqs = await list<ApiEquipamento>('/api/temperatura/equipamentos')
  // Leituras só existem no detalhe de cada equipamento (últimas 50).
  const details = await Promise.all(eqs.map((e) => api<ApiEquipamentoDetalhe>(`/api/temperatura/equipamentos/${e.id}`)))
  let alerts: ApiAlerta[] = []
  try {
    alerts = await list<ApiAlerta>('/api/temperatura/alertas')
  } catch (e) {
    // Perfil sem `temperatura.alertas`: usa as ocorrências que vêm no detalhe de cada equipamento.
    if (!(e instanceof ApiError) || e.status !== 403) throw e
    alerts = details.flatMap((d) =>
      d.alerts.map((a) => ({ id: a.id, situacao: a.situacao as ApiAlerta['situacao'], equipamentoId: d.id, medidoEm: a.medidoEm, temperaturaC: a.temperaturaC, limiteMinimoC: d.minTemp, limiteMaximoC: d.maxTemp })),
    )
  }
  const extra = new Map(details.flatMap((d) => d.alerts.map((a) => [a.id, a] as const)))
  return {
    equipment: details.map(toEquipment),
    sensors: details.flatMap(toSensors),
    readings: details.flatMap((d) =>
      d.readings.map((r): TempReading => ({ id: r.id, equipmentId: d.id, at: r.medidoEm, valueC: Number(r.temperaturaC), source: r.origem, note: r.observacao ?? undefined })),
    ),
    tempAlerts: alerts.map((a): TempAlert => {
      const x = extra.get(a.id)
      return {
        id: a.id,
        equipmentId: a.equipamentoId,
        readingId: '',
        at: a.medidoEm,
        valueC: Number(a.temperaturaC),
        minC: Number(a.limiteMinimoC),
        maxC: Number(a.limiteMaximoC),
        status: ALERT_STATUS[a.situacao] ?? 'aberto',
        action: x?.motivoResolucao ?? undefined,
      }
    }),
  }
}

/* ============================== Escrita ============================== */

export const supplyApi = {
  createMedicine: (b: { name: string; activeIngredient: string; form: string; strength: string; unit: string; minQty: number; location: string; coldChain?: boolean; controlled?: boolean }) =>
    api<{ id: string }>('/api/farmacia/medicamentos', { method: 'POST', body: b }),
  addMedicineLot: (medId: string, b: { code: string; expiry: string | null; qty: number; supplier: string }) =>
    api<{ id: string }>(`/api/farmacia/medicamentos/${medId}/lotes`, { method: 'POST', body: b }),
  createItem: (b: { name: string; category: ItemKind; unit: string; minQty: number; location: string; qty?: number; lotCode?: string; expiry?: string | null; form?: string; strength?: string }) =>
    api<{ id: string }>('/api/estoque/itens', { method: 'POST', body: b }),
  move: (b: { loteId: string; type: 'entrada' | 'saida' | 'descarte'; qty: number; reason: string }) => api('/api/estoque/movimentacoes', { method: 'POST', body: b }),
  inventory: (b: { titulo: string; lines: { loteId: string; quantidadeContada: number; justificativa?: string }[] }) => api('/api/estoque/inventarios', { method: 'POST', body: b }),
  createPrescription: (b: { patientId: string; startDate: string; endDate?: string | null; itens: { produtoId: string; dose: string; unidadesPorDose: number; via: string; instrucoes?: string | null; horarios: string[] }[] }) =>
    api<{ id: string }>('/api/farmacia/prescricoes', { method: 'POST', body: b }),
  setPrescriptionStatus: (rxId: string, b: { status: Prescription['status']; motivo: string }) => api(`/api/farmacia/prescricoes/${rxId}`, { method: 'PATCH', body: b }),
  administer: (b: { itemPrescricaoId: string; scheduledAt: string; status: AdminStatus; quantidade?: number; motivo?: string }) => api('/api/farmacia/administracoes', { method: 'POST', body: b }),
  dispense: (b: { lotId: string; patientId: string; qty: number; itemPrescricaoId?: string; notes?: string }) => api('/api/farmacia/dispensacoes', { method: 'POST', body: b }),
  createEquipment: (b: { name: string; location: string; kind: Equipment['kind']; minTemp: number; maxTemp: number; content?: string }) =>
    api<{ id: string }>('/api/temperatura/equipamentos', { method: 'POST', body: b }),
  addSensor: (equipmentId: string, b: { code: string; protocol?: string; intervalMinutes?: number }) =>
    api<{ id: string }>(`/api/temperatura/equipamentos/${equipmentId}/sensores`, { method: 'POST', body: b }),
  reading: (b: { equipmentId: string; sensorId?: string; value: number; at?: string; note?: string }) =>
    api<{ reading: { id: string }; alert: { id: string; situacao: string; kind: string | null } | null }>('/api/temperatura/leituras', { method: 'POST', body: b }),
  ackAlert: (id: string, motivo: string) => api(`/api/temperatura/alertas/${id}/reconhecer`, { method: 'POST', body: { motivo } }),
  alertAction: (id: string, acao: string) => api(`/api/temperatura/alertas/${id}/acoes`, { method: 'POST', body: { acao } }),
  resolveAlert: (id: string, motivo: string) => api(`/api/temperatura/alertas/${id}/resolver`, { method: 'POST', body: { motivo } }),
}
