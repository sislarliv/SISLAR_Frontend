import { Badge, Tabs, type Tone } from '@/components/ui'
import { EMERGENCY_SEVERITY_LABEL, EMERGENCY_STATUS_LABEL, type Emergency, type EmergencySeverity, type EmergencyStatus } from '@/data/emergencies'
import { PATIENTS } from '@/data/patients'

export const SEVERITY_TONE: Record<EmergencySeverity, Tone> = { critica: 'danger', alta: 'orange', moderada: 'warn' }
export const STATUS_TONE: Record<EmergencyStatus, Tone> = { aberta: 'danger', em_atendimento: 'petrol', encaminhada: 'teal', resolvida: 'ok' }
export const SeverityBadge = ({ severity }: { severity: EmergencySeverity }) => <Badge tone={SEVERITY_TONE[severity]}>{EMERGENCY_SEVERITY_LABEL[severity]}</Badge>
export const EmergencyStatusBadge = ({ status }: { status: EmergencyStatus }) => <Badge tone={STATUS_TONE[status]}>{EMERGENCY_STATUS_LABEL[status]}</Badge>
export const patientOf = (id: string) => PATIENTS.find((p) => p.id === id)
export const isActive = (e: Emergency) => e.status !== 'resolvida'
export const SEVERITY_ORDER: Record<EmergencySeverity, number> = { critica: 0, alta: 1, moderada: 2 }

export function minutesBetween(a: string, b: string | number = Date.now()) {
  return Math.max(0, Math.round((+new Date(b) - +new Date(a)) / 60000))
}
export function durationLabel(min: number) {
  if (min < 1) return 'menos de 1 min'
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ${String(min % 60).padStart(2, '0')} min`
  return `${Math.floor(h / 24)} d ${h % 24} h`
}
/** Minutos entre o acionamento e o início do atendimento (evento "assumiu"). */
export function responseMinutes(e: Emergency) {
  const first = e.events.find((x) => x.kind === 'assumiu')
  return first ? minutesBetween(e.openedAt, first.at) : null
}

export function EmergencyTabs() {
  return (
    <Tabs
      label="Navegação de emergências"
      items={[
        { id: 'painel', label: 'Painel', to: '/modulos/emergencias', end: true },
        { id: 'historico', label: 'Histórico', to: '/modulos/emergencias/historico' },
        { id: 'contatos', label: 'Contatos de emergência', to: '/modulos/emergencias/contatos' },
      ]}
      className="mb-5"
    />
  )
}
