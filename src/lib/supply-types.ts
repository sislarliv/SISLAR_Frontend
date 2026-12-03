/** Tipos dos módulos E04 Farmácia, E05 Estoque, E06 Temperatura e E15 (parcial) Importação/Sensores. */

export type ItemKind = 'medicamento' | 'insumo_enfermagem' | 'higiene' | 'alimentacao' | 'limpeza' | 'epi' | 'utilitario'
/** Nome do local de armazenamento (vem do cadastro da API) */
export type StockLocation = string

export interface StockLot {
  id: string
  code: string
  /** AAAA-MM-DD ('' quando o lote não tem validade) */
  expiry: string
  qty: number
  supplier?: string
  receivedAt: string
}

export interface StockItem {
  id: string
  name: string
  kind: ItemKind
  unit: string
  minQty: number
  location: StockLocation
  active: boolean
  lots: StockLot[]
  /** Medicamentos */
  activeIngredient?: string
  form?: string
  strength?: string
  controlled?: boolean
  /** Exige armazenamento refrigerado (2–8 °C) */
  coldChain?: boolean
}

export type MovementType = 'entrada' | 'saida' | 'ajuste' | 'descarte'
export interface StockMovement {
  id: string
  itemId: string
  lotId?: string
  type: MovementType
  /** Variação com sinal: entrada positiva, saída/descarte negativa */
  delta: number
  balanceAfter: number
  reason: string
  document?: string
  patientId?: string
  byId: string
  at: string
  note?: string
}

export interface Dispensation {
  id: string
  patientId: string
  itemId: string
  lotId: string
  qty: number
  prescriptionId?: string
  byId: string
  checkerId?: string
  at: string
  note?: string
}

export type PrescriptionStatus = 'ativa' | 'suspensa' | 'encerrada'
export interface Prescription {
  /** id do ITEM da prescrição na API (item_prescricao) */
  id: string
  /** id da prescrição na API (usado para suspender/encerrar) */
  rxId?: string
  patientId: string
  itemId: string
  /** Texto da dose, ex.: "1 comprimido" */
  dose: string
  /** Unidades de estoque consumidas por administração */
  unitsPerDose: number
  route: string
  /** Horários HH:mm */
  times: string[]
  startDate: string
  endDate?: string
  prescriberId: string
  status: PrescriptionStatus
  notes?: string
  statusReason?: string
  createdAt: string
}

export type AdminStatus = 'administrada' | 'recusada' | 'adiada' | 'nao_administrada'
export interface Administration {
  id: string
  prescriptionId: string
  patientId: string
  itemId: string
  scheduledAt: string
  status: AdminStatus
  reason?: string
  byId: string
  checkerId?: string
  at: string
}

export interface PurchaseRequest {
  id: string
  itemId: string
  qty: number
  status: 'solicitada' | 'aprovada' | 'recebida' | 'cancelada'
  requestedById: string
  at: string
  note?: string
  decidedById?: string
}

export interface InventoryLine {
  itemId: string
  lotId: string
  systemQty: number
  countedQty: number | null
  justification?: string
}
export interface Inventory {
  id: string
  title: string
  location: StockLocation | 'Todos'
  startedAt: string
  closedAt?: string
  status: 'em_andamento' | 'concluida'
  byId: string
  lines: InventoryLine[]
}

export type EquipmentKind = 'freezer' | 'geladeira' | 'camara' | 'ambiente'
export interface Equipment {
  id: string
  name: string
  kind: EquipmentKind
  location: string
  contents: string
  minC: number
  maxC: number
  sensorId?: string
  active: boolean
}
export interface TempReading {
  id: string
  equipmentId: string
  at: string
  valueC: number
  source: 'manual' | 'sensor' | 'importacao'
  byId?: string
  note?: string
}
export interface TempAlert {
  id: string
  equipmentId: string
  readingId: string
  at: string
  valueC: number
  minC: number
  maxC: number
  status: 'aberto' | 'reconhecido' | 'resolvido'
  ackById?: string
  ackAt?: string
  resolvedById?: string
  resolvedAt?: string
  action?: string
}
export interface Sensor {
  id: string
  label: string
  serial: string
  protocol: 'MQTT' | 'HTTP' | 'LoRaWAN'
  equipmentId?: string
  intervalMin: number
  lastSeenAt?: string
  battery?: number
  active: boolean
}

export interface ImportLog {
  id: string
  kind: 'estoque' | 'temperatura' | 'prontuario'
  filename: string
  at: string
  byId: string
  total: number
  imported: number
  rejected: number
  errors: string[]
}
