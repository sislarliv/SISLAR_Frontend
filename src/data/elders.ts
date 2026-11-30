import { PATIENTS } from './patients'

export type ElderRegistrationStatus = 'ativo' | 'inativo'
export type ElderSituation = 'no_leito' | 'em_atendimento' | 'em_atividade' | 'saida_externa' | 'outra'
export type ElderAlertCategory = 'acessibilidade' | 'alimentacao' | 'documentacao' | 'preferencia' | 'seguranca' | 'outro'
export type ElderAlertPriority = 'baixa' | 'media' | 'alta'
export type ElderAlertStatus = 'ativa' | 'resolvida'
export type BedAvailability = 'disponivel' | 'indisponivel'
export type RoomStatus = 'ativo' | 'inativo'

export interface ElderContact {
  id: string
  name: string
  relation: string
  phone: string
  alternatePhone?: string
  email?: string
  legalResponsible: boolean
  emergencyContact: boolean
}

export interface ElderSituationHistory {
  id: string
  situation: ElderSituation
  at: string
  note?: string
  by: string
}

export interface ElderTransfer {
  id: string
  fromRoomId?: string
  fromBedId?: string
  toRoomId: string
  toBedId: string
  at: string
  reason: string
  notes?: string
  by: string
}

export interface ElderSignal {
  id: string
  title: string
  category: ElderAlertCategory
  description: string
  at: string
  by: string
  priority: ElderAlertPriority
  status: ElderAlertStatus
}

export interface ElderRecord {
  id: string
  code: string
  name: string
  socialName?: string
  birthDate: string
  document?: string
  address?: string
  photoUrl?: string
  admissionDate: string
  registrationStatus: ElderRegistrationStatus
  notes?: string
  roomId?: string
  bedId?: string
  contacts: ElderContact[]
  situation: ElderSituation
  situationUpdatedAt: string
  situationHistory: ElderSituationHistory[]
  transferHistory: ElderTransfer[]
  signals: ElderSignal[]
  demo: boolean
}

export interface BedRecord {
  id: string
  label: string
  availability: BedAvailability
}

export interface RoomRecord {
  id: string
  code: string
  wing: string
  status: RoomStatus
  beds: BedRecord[]
}

export const ELDER_REGISTRATION_LABEL: Record<ElderRegistrationStatus, string> = { ativo: 'Ativo', inativo: 'Inativo' }
export const ELDER_SITUATION_LABEL: Record<ElderSituation, string> = {
  no_leito: 'No leito',
  em_atendimento: 'Em atendimento',
  em_atividade: 'Em atividade',
  saida_externa: 'Em saída externa',
  outra: 'Outra situação',
}
export const ELDER_ALERT_CATEGORY_LABEL: Record<ElderAlertCategory, string> = {
  acessibilidade: 'Acessibilidade',
  alimentacao: 'Alimentação',
  documentacao: 'Documentação',
  preferencia: 'Preferência e convivência',
  seguranca: 'Segurança',
  outro: 'Outro',
}
export const ELDER_ALERT_PRIORITY_LABEL: Record<ElderAlertPriority, string> = { baixa: 'Baixa', media: 'Média', alta: 'Alta' }
export const ELDER_ALERT_STATUS_LABEL: Record<ElderAlertStatus, string> = { ativa: 'Ativa', resolvida: 'Resolvida' }
export const BED_AVAILABILITY_LABEL: Record<BedAvailability, string> = { disponivel: 'Disponível', indisponivel: 'Indisponível' }

const roomId = (wing: string, room: string) =>
  `quarto-${wing.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${room}`
const bedId = (room: string, bed: string) => `${room}-leito-${bed.toLowerCase()}`

export const SEED_ROOMS: RoomRecord[] = (() => {
  const map = new Map<string, RoomRecord>()
  PATIENTS.forEach((patient) => {
    const id = roomId(patient.wing, patient.room)
    const room = map.get(id) ?? { id, code: patient.room, wing: patient.wing, status: 'ativo' as const, beds: [] }
    if (!room.beds.some((bed) => bed.label === patient.bed)) room.beds.push({ id: bedId(id, patient.bed), label: patient.bed, availability: 'disponivel' })
    map.set(id, room)
  })
  const rooms = [...map.values()].sort((a, b) => a.wing.localeCompare(b.wing, 'pt-BR') || a.code.localeCompare(b.code, 'pt-BR', { numeric: true }))
  rooms.slice(0, 6).forEach((room, index) => {
    if (!room.beds.some((bed) => bed.label === 'C')) room.beds.push({ id: bedId(room.id, 'C'), label: 'C', availability: index === 5 ? 'indisponivel' : 'disponivel' })
  })
  return rooms
})()

const situationFromPatient = (status: (typeof PATIENTS)[number]['status']): ElderSituation => {
  if (status === 'hospital') return 'saida_externa'
  if (status === 'observacao') return 'em_atendimento'
  if (status === 'cuidado_especial') return 'em_atividade'
  return 'no_leito'
}

const alertCategory = (kind: (typeof PATIENTS)[number]['alerts'][number]['kind']): ElderAlertCategory => {
  if (kind === 'alimentacao') return 'alimentacao'
  if (kind === 'mobilidade') return 'acessibilidade'
  if (kind === 'comportamento') return 'preferencia'
  return kind === 'alergia' ? 'seguranca' : 'outro'
}

/** Cadastros demonstrativos derivados dos idosos já existentes. Em produção: GET /api/idosos. */
export const SEED_ELDERS: ElderRecord[] = PATIENTS.map((patient, index) => {
  const rid = roomId(patient.wing, patient.room)
  const bid = bedId(rid, patient.bed)
  const updatedAt = new Date(Date.now() - (index % 5) * 3_600_000).toISOString()
  return {
    id: patient.id,
    code: patient.code,
    name: patient.name,
    birthDate: patient.birthDate.slice(0, 10),
    admissionDate: patient.admissionDate.slice(0, 10),
    registrationStatus: 'ativo',
    roomId: rid,
    bedId: bid,
    contacts: patient.contacts.map((contact, contactIndex) => ({
      id: `${patient.id}-contato-${contactIndex + 1}`,
      name: contact.name,
      relation: contact.relation,
      phone: contact.phone,
      legalResponsible: !!contact.primary,
      emergencyContact: contactIndex === 0,
    })),
    situation: situationFromPatient(patient.status),
    situationUpdatedAt: updatedAt,
    situationHistory: [{
      id: `${patient.id}-situacao-1`,
      situation: situationFromPatient(patient.status),
      at: updatedAt,
      note: 'Situação inicial convertida do cadastro demonstrativo existente.',
      by: 'Sistema demonstrativo',
    }],
    transferHistory: [{
      id: `${patient.id}-transferencia-1`,
      toRoomId: rid,
      toBedId: bid,
      at: patient.admissionDate,
      reason: 'Acomodação inicial',
      by: 'Sistema demonstrativo',
    }],
    signals: patient.alerts.map((alert, alertIndex) => ({
      id: `${patient.id}-sinal-${alertIndex + 1}`,
      title: alert.label,
      category: alertCategory(alert.kind),
      description: alert.detail ?? alert.label,
      at: updatedAt,
      by: 'Sistema demonstrativo',
      priority: alert.kind === 'alergia' ? 'alta' : 'media',
      status: 'ativa',
    })),
    demo: true,
  }
})

export const newElderId = () => `idoso-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`
export const newRoomId = () => `quarto-${Math.random().toString(36).slice(2, 8)}`
