import { addDays, dateKey } from './agenda'

export type EventStatus = 'planejado' | 'confirmado' | 'realizado' | 'cancelado'
export type EventCategory = 'convivencia' | 'comemoracao' | 'cultura' | 'saude' | 'institucional'
export type ParticipantKind = 'idoso' | 'funcionario' | 'voluntario' | 'convidado'

export interface EventParticipant {
  id: string
  kind: ParticipantKind
  referenceId?: string
  name: string
}

export interface EventScheduleItem {
  id: string
  time: string
  title: string
}

export interface EventHistoryItem {
  id: string
  at: string
  by: string
  text: string
}

export interface InstitutionalEvent {
  id: string
  name: string
  description: string
  date: string
  start: string
  end: string
  location: string
  responsibleIds: string[]
  category: EventCategory
  status: EventStatus
  schedule: EventScheduleItem[]
  participants: EventParticipant[]
  history: EventHistoryItem[]
  demo: boolean
}

export const EVENT_STATUS_LABEL: Record<EventStatus, string> = {
  planejado: 'Planejado',
  confirmado: 'Confirmado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
}

export const EVENT_CATEGORY_LABEL: Record<EventCategory, string> = {
  convivencia: 'Convivência',
  comemoracao: 'Comemoração',
  cultura: 'Cultura e lazer',
  saude: 'Saúde e bem-estar',
  institucional: 'Institucional',
}

export const PARTICIPANT_KIND_LABEL: Record<ParticipantKind, string> = {
  idoso: 'Idoso',
  funcionario: 'Funcionário',
  voluntario: 'Voluntário',
  convidado: 'Convidado',
}

const today = new Date()
const iso = (days: number, hour: number) => {
  const value = addDays(today, days)
  value.setHours(hour, 0, 0, 0)
  return value.toISOString()
}

/** Eventos demonstrativos. Em produção: GET /api/eventos. */
export const SEED_EVENTS: InstitutionalEvent[] = [
  {
    id: 'ev-inst-1',
    name: 'Tarde musical com voluntários',
    description: 'Encontro de convivência com repertório escolhido pelos idosos e lanche coletivo.',
    date: dateKey(addDays(today, 4)),
    start: '14:00',
    end: '16:00',
    location: 'Salão de convivência',
    responsibleIds: ['s02', 's11'],
    category: 'cultura',
    status: 'confirmado',
    schedule: [
      { id: 'ev-inst-1-p1', time: '14:00', title: 'Acolhida e apresentação' },
      { id: 'ev-inst-1-p2', time: '14:20', title: 'Apresentação musical' },
      { id: 'ev-inst-1-p3', time: '15:30', title: 'Lanche coletivo' },
    ],
    participants: [
      { id: 'ev-inst-1-a1', kind: 'idoso', referenceId: 'p01', name: 'Maria das Graças Ferreira' },
      { id: 'ev-inst-1-a2', kind: 'idoso', referenceId: 'p02', name: 'Antônio Carlos Pereira' },
      { id: 'ev-inst-1-a3', kind: 'voluntario', referenceId: 'v02', name: 'Helena Duarte' },
    ],
    history: [{ id: 'ev-inst-1-h1', at: iso(-10, 9), by: 'Ricardo Almeida Teixeira', text: 'Evento criado como demonstração.' }],
    demo: true,
  },
  {
    id: 'ev-inst-2',
    name: 'Celebração dos aniversariantes do mês',
    description: 'Comemoração mensal com os idosos, familiares convidados e equipe.',
    date: dateKey(addDays(today, 12)),
    start: '15:00',
    end: '17:00',
    location: 'Jardim interno',
    responsibleIds: ['s01', 's09'],
    category: 'comemoracao',
    status: 'planejado',
    schedule: [
      { id: 'ev-inst-2-p1', time: '15:00', title: 'Recepção das famílias' },
      { id: 'ev-inst-2-p2', time: '15:30', title: 'Parabéns e confraternização' },
    ],
    participants: [
      { id: 'ev-inst-2-a1', kind: 'idoso', referenceId: 'p05', name: 'Terezinha Alves Moreira' },
      { id: 'ev-inst-2-a2', kind: 'convidado', name: 'Familiar convidado (demonstração)' },
    ],
    history: [{ id: 'ev-inst-2-h1', at: iso(-6, 11), by: 'Marta Oliveira Lima', text: 'Evento criado como demonstração.' }],
    demo: true,
  },
  {
    id: 'ev-inst-3',
    name: 'Roda de conversa sobre prevenção de quedas',
    description: 'Atividade educativa com orientações práticas para idosos e equipe.',
    date: dateKey(addDays(today, -8)),
    start: '10:00',
    end: '11:30',
    location: 'Sala multiuso',
    responsibleIds: ['s06', 's03'],
    category: 'saude',
    status: 'realizado',
    schedule: [
      { id: 'ev-inst-3-p1', time: '10:00', title: 'Orientação da fisioterapia' },
      { id: 'ev-inst-3-p2', time: '10:45', title: 'Demonstração de exercícios' },
    ],
    participants: [
      { id: 'ev-inst-3-a1', kind: 'idoso', referenceId: 'p03', name: 'Aparecida Rodrigues de Souza' },
      { id: 'ev-inst-3-a2', kind: 'funcionario', referenceId: 'f01', name: 'Carlos Eduardo Souza' },
    ],
    history: [
      { id: 'ev-inst-3-h1', at: iso(-20, 10), by: 'Ricardo Almeida Teixeira', text: 'Evento criado como demonstração.' },
      { id: 'ev-inst-3-h2', at: iso(-8, 12), by: 'Ricardo Almeida Teixeira', text: 'Evento marcado como realizado.' },
    ],
    demo: true,
  },
  {
    id: 'ev-inst-4',
    name: 'Reunião institucional com familiares',
    description: 'Apresentação de informes gerais e espaço para dúvidas dos familiares.',
    date: dateKey(addDays(today, 25)),
    start: '18:30',
    end: '20:00',
    location: 'Auditório',
    responsibleIds: ['s01', 's02'],
    category: 'institucional',
    status: 'confirmado',
    schedule: [{ id: 'ev-inst-4-p1', time: '18:30', title: 'Informes da administração e gestão assistencial' }],
    participants: [],
    history: [{ id: 'ev-inst-4-h1', at: iso(-3, 14), by: 'Marta Oliveira Lima', text: 'Evento criado como demonstração.' }],
    demo: true,
  },
]

export const newEventId = () => `evento-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`
