import { dateKey } from '@/data/agenda'
import { VISIT_STATUS_LABEL, type Visit, type VisitHistoryItem, type VisitStatus } from '@/data/visits'
import { api } from '@/lib/api'
import { formatDateTime, formatTime } from '@/lib/format'

export interface ApiVisit {
  id: string
  patientId: string
  patient?: { id: string; name: string }
  visitorName: string
  relation: string
  document: string | null
  phone: string | null
  companions: number
  visitType: 'agendada' | 'avulsa'
  status: VisitStatus
  visitStartAt: string
  visitEndAt: string
  checkInAt: string | null
  checkOutAt: string | null
  notes: string | null
  cancelReason: string | null
  history?: Visit['history']
}

export interface ApiVisitList {
  data: ApiVisit[]
}

export interface ApiVisitHistoryEvent {
  id: string
  visitId: string
  actorId: string
  action: string
  details: Record<string, unknown> | null
  createdAt: string
  actor?: { id: string; name: string } | null
}

export interface ApiVisitHistoryResponse {
  data: ApiVisitHistoryEvent[]
}

export interface CreateVisitInput {
  patientId: string
  visitorName: string
  relation: string
  visitType: 'agendada' | 'avulsa'
  visitStartAt: string
  visitEndAt: string
  document?: string
  phone?: string
  companions: number
  notes?: string
}

export interface RescheduleVisitInput {
  visitStartAt: string
  visitEndAt: string
}

export function toVisit(visit: ApiVisit): Visit {
  return {
    id: visit.id,
    patientId: visit.patientId,
    patient: visit.patient,
    visitorName: visit.visitorName,
    relation: visit.relation,
    document: visit.document ?? undefined,
    phone: visit.phone ?? undefined,
    companions: visit.companions,
    visitType: visit.visitType,
    date: dateKey(new Date(visit.visitStartAt)),
    start: formatTime(visit.visitStartAt),
    end: formatTime(visit.visitEndAt),
    status: visit.status,
    checkInAt: visit.checkInAt ?? undefined,
    checkOutAt: visit.checkOutAt ?? undefined,
    notes: visit.notes ?? undefined,
    cancelReason: visit.cancelReason ?? undefined,
    history: visit.history ?? [],
  }
}

const HISTORY_ACTION_LABEL: Record<string, string> = {
  created: 'Visita cadastrada',
  scheduled: 'Visita agendada',
  checked_in: 'Entrada registrada',
  checked_out: 'Saída registrada',
  rescheduled: 'Visita reagendada',
  no_show: 'Visitante não compareceu',
  canceled: 'Visita cancelada',
  cancelled: 'Visita cancelada',
}

const HISTORY_DETAIL_LABEL: Record<string, string> = {
  reason: 'Motivo',
  cancel_reason: 'Motivo do cancelamento',
  visit_start_at: 'Novo início',
  visit_end_at: 'Novo término',
  previous_visit_start_at: 'Início anterior',
  previous_visit_end_at: 'Término anterior',
  notes: 'Observações',
  visitor_name: 'Visitante',
  relation: 'Vínculo',
  companions: 'Acompanhantes',
  visit_type: 'Tipo de visita',
}

const ACTION_STATUS: Record<string, VisitStatus> = {
  created: 'agendada',
  scheduled: 'agendada',
  checked_in: 'presente',
  checked_out: 'realizada',
  no_show: 'nao_compareceu',
  canceled: 'cancelada',
  cancelled: 'cancelada',
}

function historyDetailValue(value: unknown): string {
  if (value === null) return '—'
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value))) return formatDateTime(value)
    if (value in VISIT_STATUS_LABEL) return VISIT_STATUS_LABEL[value as VisitStatus]
    if (value === 'agendada') return 'Agendada'
    if (value === 'avulsa') return 'Sem agendamento'
    return value
  }
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não'
  if (typeof value !== 'object') return String(value)
  return JSON.stringify(value)
}

function formatHistoryDetails(action: string, details: Record<string, unknown> | null): string[] {
  if (!details) return []
  const entries = Object.entries(details).map(([key, value]) => [
    key.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/[\s-]+/g, '_').toLowerCase(),
    value,
  ] as const)
  const previousStatus = entries.find(([key]) => ['status_anterior', 'previous_status'].includes(key))?.[1]
  const newStatus = entries.find(([key]) => ['status_novo', 'new_status', 'status'].includes(key))?.[1]
  const lines: string[] = []

  if (previousStatus !== undefined && newStatus !== undefined) {
    lines.push(`Situação alterada de ${historyDetailValue(previousStatus)} para ${historyDetailValue(newStatus)}`)
  } else if (newStatus !== undefined && ACTION_STATUS[action] !== newStatus) {
    lines.push(`Situação: ${historyDetailValue(newStatus)}`)
  }

  for (const [key, value] of entries) {
    if (['status_anterior', 'previous_status', 'status_novo', 'new_status', 'status'].includes(key)) continue
    if (key === 'visit_type' && (action === 'created' || action === 'scheduled')) continue
    if (/^(.*_)?id$/.test(key)) continue
    const label = HISTORY_DETAIL_LABEL[key] ?? 'Detalhe'
    lines.push(`${label}: ${historyDetailValue(value)}`)
  }

  return lines
}

export function toVisitHistoryItem(event: ApiVisitHistoryEvent): VisitHistoryItem {
  const action = HISTORY_ACTION_LABEL[event.action] ?? 'Atualização da visita registrada'
  const details = formatHistoryDetails(event.action, event.details).join('. ')
  return {
    id: event.id,
    at: event.createdAt,
    by: event.actor?.name ?? event.actorId,
    text: details ? `${action}. ${details}.` : `${action}.`,
  }
}

export async function createVisit(body: CreateVisitInput): Promise<Visit> {
  const created = await api<ApiVisit>('/api/visitas', { method: 'POST', body })
  return toVisit(created)
}

async function patchVisit(id: string, action: string, body?: object): Promise<Visit> {
  const updated = await api<ApiVisit>(`/api/visitas/${encodeURIComponent(id)}/${action}`, { method: 'PATCH', body })
  return toVisit(updated)
}

export function checkInVisit(id: string): Promise<Visit> {
  return patchVisit(id, 'check-in')
}

export function checkOutVisit(id: string): Promise<Visit> {
  return patchVisit(id, 'check-out')
}

export function rescheduleVisit(id: string, body: RescheduleVisitInput): Promise<Visit> {
  return patchVisit(id, 'reschedule', body)
}

export function markVisitNoShow(id: string, reason: string): Promise<Visit> {
  return patchVisit(id, 'no-show', { reason })
}

export function cancelVisit(id: string, reason: string): Promise<Visit> {
  return patchVisit(id, 'cancel', { reason })
}
