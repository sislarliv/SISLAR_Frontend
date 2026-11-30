import { Activity, Bed, BedDouble, BellRing, Building2, CircleDot, DoorOpen, Footprints, HelpCircle, UsersRound, type LucideIcon } from 'lucide-react'
import { Badge, Tabs, type TabItem, type Tone } from '@/components/ui'
import { useCan } from '@/state/session'
import {
  ELDER_ALERT_PRIORITY_LABEL,
  ELDER_ALERT_STATUS_LABEL,
  ELDER_REGISTRATION_LABEL,
  ELDER_SITUATION_LABEL,
  type ElderAlertPriority,
  type ElderAlertStatus,
  type ElderRegistrationStatus,
  type ElderSituation,
} from '@/data/elders'

const SITUATION: Record<ElderSituation, { tone: Tone; Icon: LucideIcon }> = {
  no_leito: { tone: 'ok', Icon: Bed },
  em_atendimento: { tone: 'petrol', Icon: Activity },
  em_atividade: { tone: 'teal', Icon: Footprints },
  saida_externa: { tone: 'orange', Icon: DoorOpen },
  outra: { tone: 'neutral', Icon: HelpCircle },
}

export function ElderSituationBadge({ situation }: { situation: ElderSituation }) {
  const { tone, Icon } = SITUATION[situation]
  return <Badge tone={tone} icon={<Icon />}>{ELDER_SITUATION_LABEL[situation]}</Badge>
}

export function RegistrationBadge({ status }: { status: ElderRegistrationStatus }) {
  return <Badge tone={status === 'ativo' ? 'ok' : 'neutral'} icon={<CircleDot />}>{ELDER_REGISTRATION_LABEL[status]}</Badge>
}

export function SignalPriorityBadge({ priority }: { priority: ElderAlertPriority }) {
  const tone: Tone = priority === 'alta' ? 'danger' : priority === 'media' ? 'warn' : 'neutral'
  return <Badge tone={tone}>{ELDER_ALERT_PRIORITY_LABEL[priority]}</Badge>
}

export function SignalStatusBadge({ status }: { status: ElderAlertStatus }) {
  return <Badge tone={status === 'ativa' ? 'orange' : 'ok'}>{ELDER_ALERT_STATUS_LABEL[status]}</Badge>
}

export function IdososTabs() {
  const can = useCan()
  const tabs: TabItem[] = [
    { id: 'cadastros', label: 'Cadastros', to: '/modulos/idosos', end: true, icon: <UsersRound /> },
    { id: 'ocupacao', label: 'Ocupação', to: '/modulos/idosos/ocupacao', icon: <BedDouble /> },
    ...(can('idoso.signal.view') ? [{ id: 'sinalizacoes', label: 'Sinalizações', to: '/modulos/idosos/sinalizacoes', icon: <BellRing /> }] : []),
    ...(can('acomodacao.manage') ? [{ id: 'acomodacoes', label: 'Quartos e leitos', to: '/modulos/idosos/acomodacoes', icon: <Building2 /> }] : []),
  ]
  return <Tabs items={tabs} label="Seções do Cadastro de idosos" className="mb-5" />
}
