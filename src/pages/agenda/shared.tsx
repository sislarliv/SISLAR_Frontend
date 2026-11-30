import { createContext, useContext } from 'react'
import { AlertTriangle, CalendarCheck, CalendarClock, CalendarX2, CircleCheck, CircleX } from 'lucide-react'
import { Badge, TONE, type Tone } from '@/components/ui'
import type { Appt, ApptStatus, ApptType, ColorId } from '@/data/agenda'
import { STATUS_LABEL } from '@/data/agenda'

export interface AgendaCtx {
  appts: Appt[]
  setAppts: React.Dispatch<React.SetStateAction<Appt[]>>
  types: ApptType[]
  setTypes: React.Dispatch<React.SetStateAction<ApptType[]>>
}
export const AgendaContext = createContext<AgendaCtx | null>(null)
export const useAgenda = () => {
  const c = useContext(AgendaContext)
  if (!c) throw new Error('AgendaContext ausente')
  return c
}

export const COLORS: Record<ColorId, { label: string; card: string; bar: string; dot: string; ink: string }> = {
  azul: { label: 'Azul', card: 'bg-primary-soft', bar: 'bg-primary', dot: 'bg-primary', ink: 'text-primary' },
  turquesa: { label: 'Turquesa', card: 'bg-teal-soft', bar: 'bg-teal', dot: 'bg-teal', ink: 'text-teal-ink' },
  verde: { label: 'Verde', card: 'bg-ok-soft', bar: 'bg-ok', dot: 'bg-ok', ink: 'text-ok-ink' },
  amarelo: { label: 'Amarelo', card: 'bg-warn-soft', bar: 'bg-warn', dot: 'bg-warn', ink: 'text-warn-ink' },
  laranja: { label: 'Laranja', card: 'bg-orange-soft', bar: 'bg-orange', dot: 'bg-orange', ink: 'text-orange-ink' },
  violeta: { label: 'Violeta', card: 'bg-violet-soft', bar: 'bg-violet', dot: 'bg-violet', ink: 'text-violet-ink' },
  cinza: { label: 'Cinza', card: 'bg-surface-2', bar: 'bg-ink-3', dot: 'bg-ink-3', ink: 'text-ink-2' },
}

export const STATUS_TONE: Record<ApptStatus, Tone> = { agendado: 'petrol', reagendado: 'teal', realizado: 'ok', nao_realizado: 'warn', cancelado: 'neutral' }
const STATUS_ICON = { agendado: <CalendarCheck />, reagendado: <CalendarClock />, realizado: <CircleCheck />, nao_realizado: <CircleX />, cancelado: <CalendarX2 /> }
export const StatusIcon = ({ status }: { status: ApptStatus }) => <span className={`flex [&>svg]:size-4 ${TONE[STATUS_TONE[status]].ink}`}>{STATUS_ICON[status]}</span>
export const StatusBadge = ({ status }: { status: ApptStatus }) => (
  <Badge tone={STATUS_TONE[status]} icon={STATUS_ICON[status]}>
    {STATUS_LABEL[status]}
  </Badge>
)
export const ConflictBadge = () => (
  <Badge tone="danger" icon={<AlertTriangle />}>
    Conflito de horário
  </Badge>
)

export const norm = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const WEEKDAYS_SHORT = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
export const WEEKDAYS_LONG = ['segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado', 'domingo']
