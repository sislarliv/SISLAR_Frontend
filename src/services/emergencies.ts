import { EMERGENCY_OUTCOME_LABEL, EMERGENCY_SEVERITY_LABEL, EMERGENCY_TYPE_LABEL, type Emergency, type EmergencyEvent, type EmergencyEventKind, type EmergencyOutcome, type EmergencySeverity, type EmergencyStatus, type EmergencyType } from '@/data/emergencies'
import { api } from '@/lib/api'
import { formatDateTime } from '@/lib/format'

export interface CreateEmergencyInput {
  patientId?: string
  type: EmergencyType
  severity: EmergencySeverity
  location: string
  description: string
}

export interface CreateEmergencyEventInput {
  type: 'conduta' | 'samu' | 'familia'
  description: string
  occurredAt?: string
  metadata?: Record<string, unknown>
}

export interface ForwardEmergencyInput {
  destination: string
  description: string
}

export interface ResolveEmergencyInput {
  outcome: string
  closureSummary: string
}

export interface ApiEmergencyRecord {
  id: string
  patientId?: string | null
  patient?: { id: string; name: string } | null
  type: EmergencyType
  severity: EmergencySeverity
  location: string
  description: string
  status?: EmergencyStatus
  triggeredAt?: string
  openedAt?: string
  createdAt?: string
  triggeredBy?: { id?: string; name?: string } | string | null
  responsible?: { id?: string; name?: string } | string | null
  responder?: { id?: string; name?: string } | string | null
  samuCalledAt?: string | null
  familyNotifiedAt?: string | null
  destination?: string | null
  outcome?: string | null
  closedAt?: string | null
  closureSummary?: string | null
  summary?: string | null
  events?: Emergency['events']
}

export interface ApiEmergencyEvent {
  id: string
  type?: string
  action?: string
  description?: string | null
  occurredAt?: string
  createdAt?: string
  actorId?: string
  actor?: { id?: string; name?: string } | null
  author?: { id?: string; name?: string } | null
  metadata?: Record<string, unknown> | null
}

export interface ApiEmergencyEventListResponse {
  data: ApiEmergencyEvent[]
}

type CreateEmergencyResponse = ApiEmergencyRecord | { data: ApiEmergencyRecord }

function actorName(actor: ApiEmergencyRecord['triggeredBy']): string | undefined {
  return typeof actor === 'string' ? actor : actor?.name
}

function unwrapEmergency(response: CreateEmergencyResponse): ApiEmergencyRecord {
  return 'data' in response ? response.data : response
}

const OUTCOME_BY_LABEL = Object.fromEntries(
  Object.entries(EMERGENCY_OUTCOME_LABEL).map(([key, label]) => [label.toLocaleLowerCase('pt-BR'), key]),
) as Record<string, EmergencyOutcome>

function mapOutcome(outcome: string | null | undefined): EmergencyOutcome | undefined {
  if (!outcome) return undefined
  if (outcome in EMERGENCY_OUTCOME_LABEL) return outcome as EmergencyOutcome
  const normalized = outcome.toLocaleLowerCase('pt-BR')
  return OUTCOME_BY_LABEL[normalized] ?? {
    estabilizado: 'estabilizado',
    'encaminhado e internado': 'hospital',
    'encaminhado e retornou': 'alta_hospital',
    óbito: 'obito',
  }[normalized]
}

export function toEmergency(
  record: ApiEmergencyRecord,
  fallback?: { triggeredAt: string; triggeredBy: string },
): Emergency {
  return {
    id: record.id,
    patientId: record.patientId ?? record.patient?.id ?? '',
    patientName: record.patient?.name,
    type: record.type,
    severity: record.severity,
    location: record.location,
    description: record.description,
    status: record.status ?? 'aberta',
    openedAt: record.triggeredAt ?? record.openedAt ?? record.createdAt ?? fallback?.triggeredAt ?? '',
    openedBy: actorName(record.triggeredBy) ?? fallback?.triggeredBy ?? 'Equipe',
    responder: actorName(record.responsible) ?? actorName(record.responder),
    samuCalledAt: record.samuCalledAt ?? undefined,
    familyNotifiedAt: record.familyNotifiedAt ?? undefined,
    destination: record.destination ?? undefined,
    outcome: mapOutcome(record.outcome),
    closedAt: record.closedAt ?? undefined,
    summary: record.closureSummary ?? record.summary ?? undefined,
    events: record.events ?? [],
  }
}

const EVENT_KIND: Record<string, EmergencyEventKind> = {
  acionamento: 'acionamento',
  created: 'acionamento',
  opened: 'acionamento',
  triggered: 'acionamento',
  assumir: 'assumiu',
  assumiu: 'assumiu',
  assumido: 'assumiu',
  assumed: 'assumiu',
  conduta: 'conduta',
  samu: 'samu',
  familia: 'familia',
  encaminhamento: 'encaminhamento',
  encaminhar: 'encaminhamento',
  encaminhada: 'encaminhamento',
  encaminhado: 'encaminhamento',
  forwarded: 'encaminhamento',
  resolver: 'encerramento',
  encerramento: 'encerramento',
  resolvida: 'encerramento',
  resolvido: 'encerramento',
  resolved: 'encerramento',
}

const EVENT_KIND_LABEL: Record<EmergencyEventKind, string> = {
  acionamento: 'Emergência registrada.',
  assumiu: 'Atendimento assumido.',
  conduta: 'Conduta registrada.',
  samu: 'SAMU (192) acionado.',
  familia: 'Familiar comunicado.',
  encaminhamento: 'Encaminhamento realizado.',
  encerramento: 'Emergência encerrada.',
}

const METADATA_LABEL: Record<string, string> = {
  closure_summary: 'Resumo do encerramento',
  destination: 'Destino',
  location: 'Local',
  outcome: 'Desfecho',
  protocol: 'Protocolo',
  protocolo: 'Protocolo',
  reason: 'Motivo',
  severity: 'Gravidade',
}

const HIDDEN_METADATA_KEYS = new Set([
  'id',
  'status',
  'status_anterior',
  'status_novo',
  'previous_status',
  'new_status',
])

function normalizeMetadataKey(key: string): string {
  return key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[\s-]+/g, '_').toLowerCase()
}

function metadataLabel(key: string): string {
  const normalized = normalizeMetadataKey(key)
  return METADATA_LABEL[normalized] ?? normalized.replace(/_/g, ' ').replace(/(^|\s)\S/g, (letter) => letter.toLocaleUpperCase('pt-BR'))
}

function metadataValue(key: string, value: unknown): string | undefined {
  if (value === null || value === undefined || HIDDEN_METADATA_KEYS.has(normalizeMetadataKey(key))) return undefined
  const normalizedKey = normalizeMetadataKey(key)
  if (normalizedKey.endsWith('_id') || normalizedKey === 'id') return undefined
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não'
  if (typeof value === 'string') {
    if (normalizedKey === 'severity' && value in EMERGENCY_SEVERITY_LABEL) {
      return EMERGENCY_SEVERITY_LABEL[value as EmergencySeverity]
    }
    if (normalizedKey === 'type' && value in EMERGENCY_TYPE_LABEL) {
      return EMERGENCY_TYPE_LABEL[value as EmergencyType]
    }
    if (normalizedKey === 'outcome') {
      const outcome = mapOutcome(value)
      if (outcome) return EMERGENCY_OUTCOME_LABEL[outcome]
    }
    if (/^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value))) return formatDateTime(value)
    return value
  }
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map((item) => String(item)).join(', ')
  return Object.entries(value)
    .map(([nestedKey, nestedValue]) => {
      const formatted = metadataValue(nestedKey, nestedValue)
      return formatted ? `${metadataLabel(nestedKey)}: ${formatted}` : ''
    })
    .filter(Boolean)
    .join(', ') || undefined
}

function formatEventMetadata(metadata: Record<string, unknown> | null | undefined): string {
  if (!metadata) return ''
  return Object.entries(metadata)
    .map(([key, value]) => {
      const formatted = metadataValue(key, value)
      return formatted ? `${metadataLabel(key)}: ${formatted}` : ''
    })
    .filter(Boolean)
    .join(' · ')
}

export function toEmergencyEvent(event: ApiEmergencyEvent): EmergencyEvent {
  const action = event.type ?? event.action ?? 'conduta'
  const occurredAt = event.occurredAt ?? event.createdAt ?? ''
  const kind = EVENT_KIND[action] ?? 'conduta'
  const description = event.description?.trim() || EVENT_KIND_LABEL[kind]
  const metadata = formatEventMetadata(event.metadata)
  const text = /[.!?…]$/.test(description) ? description : `${description}.`
  return {
    id: event.id,
    at: occurredAt,
    by: event.actor?.name ?? event.author?.name ?? event.actorId ?? event.author?.id ?? 'Equipe',
    kind,
    text: metadata ? `${text} ${metadata}.` : text,
  }
}

export async function createEmergency(
  body: CreateEmergencyInput,
  fallback: { triggeredAt: string; triggeredBy: string },
): Promise<Emergency> {
  const response = await api<CreateEmergencyResponse>('/api/emergencias', { method: 'POST', body })
  return toEmergency(unwrapEmergency(response), fallback)
}

export async function listEmergencyEvents(id: string): Promise<ApiEmergencyEventListResponse> {
  return api<ApiEmergencyEventListResponse>(`/api/emergencias/${encodeURIComponent(id)}/eventos`)
}

export function assumeEmergency(id: string): Promise<void> {
  return api<void>(`/api/emergencias/${encodeURIComponent(id)}/assumir`, { method: 'PATCH' })
}

export function registerEmergencyEvent(id: string, body: CreateEmergencyEventInput): Promise<void> {
  return api<void>(`/api/emergencias/${encodeURIComponent(id)}/eventos`, { method: 'POST', body })
}

export function forwardEmergency(id: string, body: ForwardEmergencyInput): Promise<void> {
  return api<void>(`/api/emergencias/${encodeURIComponent(id)}/encaminhar`, { method: 'PATCH', body })
}

export function resolveEmergency(id: string, body: ResolveEmergencyInput): Promise<void> {
  return api<void>(`/api/emergencias/${encodeURIComponent(id)}/resolver`, { method: 'PATCH', body })
}
