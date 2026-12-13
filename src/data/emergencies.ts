import { PATIENTS } from './patients'

export type EmergencyType = 'queda' | 'mal_estar' | 'dor_toracica' | 'falta_de_ar' | 'convulsao' | 'engasgo' | 'hipoglicemia' | 'sangramento' | 'outro'
export type EmergencySeverity = 'critica' | 'alta' | 'moderada'
export type EmergencyStatus = 'aberta' | 'em_atendimento' | 'encaminhada' | 'resolvida'

export const EMERGENCY_TYPE_LABEL: Record<EmergencyType, string> = {
  queda: 'Queda',
  mal_estar: 'Mal-estar ou desmaio',
  dor_toracica: 'Dor no peito',
  falta_de_ar: 'Falta de ar',
  convulsao: 'Convulsão',
  engasgo: 'Engasgo',
  hipoglicemia: 'Hipoglicemia',
  sangramento: 'Sangramento',
  outro: 'Outra situação',
}
export const EMERGENCY_SEVERITY_LABEL: Record<EmergencySeverity, string> = { critica: 'Crítica', alta: 'Alta', moderada: 'Moderada' }
export const EMERGENCY_STATUS_LABEL: Record<EmergencyStatus, string> = {
  aberta: 'Aberta, aguardando equipe',
  em_atendimento: 'Em atendimento',
  encaminhada: 'Encaminhada ao hospital',
  resolvida: 'Resolvida',
}
export const EMERGENCY_OUTCOME_LABEL = { estabilizado: 'Estabilizado na instituição', hospital: 'Encaminhado e internado', alta_hospital: 'Encaminhado e retornou', obito: 'Óbito' } as const
export type EmergencyOutcome = keyof typeof EMERGENCY_OUTCOME_LABEL

export type EmergencyEventKind = 'acionamento' | 'assumiu' | 'conduta' | 'samu' | 'familia' | 'encaminhamento' | 'encerramento'
export interface EmergencyEvent {
  id: string
  at: string
  by: string
  kind: EmergencyEventKind
  text: string
}

export interface Emergency {
  id: string
  patientId: string
  patientName?: string
  type: EmergencyType
  severity: EmergencySeverity
  location: string
  description: string
  status: EmergencyStatus
  openedAt: string
  openedBy: string
  responder?: string
  samuCalledAt?: string
  familyNotifiedAt?: string
  destination?: string
  outcome?: EmergencyOutcome
  closedAt?: string
  summary?: string
  events: EmergencyEvent[]
}

/** Contatos institucionais de emergência (fictícios, exceto números públicos). */
export const EMERGENCY_CONTACTS = [
  { id: 'samu', name: 'SAMU', role: 'Serviço de Atendimento Móvel de Urgência', phone: '192', public: true },
  { id: 'bombeiros', name: 'Corpo de Bombeiros', role: 'Resgate e incêndio', phone: '193', public: true },
  { id: 'hosp', name: 'Hospital de referência', role: 'Pronto-socorro geriátrico (fictício)', phone: '(11) 3000-0100', public: false },
  { id: 'rt', name: 'Enfermeira responsável técnica', role: 'Carla Beatriz Nunes, plantão 24 h (fictício)', phone: '(11) 90000-0103', public: false },
  { id: 'med', name: 'Médico geriatra de sobreaviso', role: 'Dr. Paulo Ferraz Neto (fictício)', phone: '(11) 90000-0105', public: false },
  { id: 'adm', name: 'Direção administrativa', role: 'Marta Oliveira Lima (fictício)', phone: '(11) 90000-0101', public: false },
] as const

const iso = (minAgo: number) => new Date(Date.now() - minAgo * 60000).toISOString()
const find = (n: number) => PATIENTS[n % PATIENTS.length]

function seed(): Emergency[] {
  if (PATIENTS.length === 0) return []

  const p1 = find(14)
  const p2 = find(2)
  const p3 = find(9)
  const p4 = find(25)
  return [
    {
      id: 'emg-1', patientId: p1.id, type: 'queda', severity: 'alta', location: `${p1.wing}, quarto ${p1.room}`, description: 'Encontrada no chão ao lado da cama, consciente, queixando dor no quadril direito.',
      status: 'em_atendimento', openedAt: iso(18), openedBy: 'Joana Paiva Rocha', responder: 'Carla Beatriz Nunes',
      events: [
        { id: 'e1a', at: iso(18), by: 'Joana Paiva Rocha', kind: 'acionamento', text: 'Emergência acionada: Queda (alta).' },
        { id: 'e1b', at: iso(15), by: 'Carla Beatriz Nunes', kind: 'assumiu', text: 'Assumiu o atendimento.' },
        { id: 'e1c', at: iso(12), by: 'Carla Beatriz Nunes', kind: 'conduta', text: 'Mantida imobilizada. Sinais vitais: PA 150/90, FC 88, SpO2 96%.' },
      ],
    },
    {
      id: 'emg-2', patientId: p2.id, type: 'dor_toracica', severity: 'critica', location: 'Refeitório', description: 'Dor forte no peito durante o almoço, sudorese e palidez.',
      status: 'encaminhada', openedAt: iso(95), openedBy: 'Eliane Santos', responder: 'Marcos Vinícius Teles', samuCalledAt: iso(90), familyNotifiedAt: iso(80), destination: 'Hospital de referência',
      events: [
        { id: 'e2a', at: iso(95), by: 'Eliane Santos', kind: 'acionamento', text: 'Emergência acionada: Dor no peito (crítica).' },
        { id: 'e2b', at: iso(93), by: 'Marcos Vinícius Teles', kind: 'assumiu', text: 'Assumiu o atendimento.' },
        { id: 'e2c', at: iso(90), by: 'Marcos Vinícius Teles', kind: 'samu', text: 'SAMU (192) acionado. Previsão de chegada: 15 minutos.' },
        { id: 'e2d', at: iso(80), by: 'Marcos Vinícius Teles', kind: 'familia', text: 'Familiar de referência comunicado por telefone.' },
        { id: 'e2e', at: iso(70), by: 'Marcos Vinícius Teles', kind: 'encaminhamento', text: 'Encaminhada ao Hospital de referência pela equipe do SAMU.' },
      ],
    },
    {
      id: 'emg-3', patientId: p3.id, type: 'hipoglicemia', severity: 'moderada', location: `${p3.wing}, quarto ${p3.room}`, description: 'Sonolência e tremores. Glicemia capilar 52 mg/dL.',
      status: 'resolvida', openedAt: iso(60 * 26), openedBy: 'Patrícia Souza Lacerda', responder: 'Carla Beatriz Nunes', familyNotifiedAt: iso(60 * 25), outcome: 'estabilizado', closedAt: iso(60 * 25 - 20), summary: 'Oferecido suco e lanche. Glicemia 118 mg/dL após 15 minutos. Médico informado, ajuste de dose avaliado.',
      events: [
        { id: 'e3a', at: iso(60 * 26), by: 'Patrícia Souza Lacerda', kind: 'acionamento', text: 'Emergência acionada: Hipoglicemia (moderada).' },
        { id: 'e3b', at: iso(60 * 26 - 3), by: 'Carla Beatriz Nunes', kind: 'assumiu', text: 'Assumiu o atendimento.' },
        { id: 'e3c', at: iso(60 * 26 - 8), by: 'Carla Beatriz Nunes', kind: 'conduta', text: 'Oferecido suco com açúcar e lanche.' },
        { id: 'e3d', at: iso(60 * 25), by: 'Carla Beatriz Nunes', kind: 'familia', text: 'Familiar de referência comunicado por telefone.' },
        { id: 'e3e', at: iso(60 * 25 - 20), by: 'Carla Beatriz Nunes', kind: 'encerramento', text: 'Emergência encerrada: Estabilizado na instituição.' },
      ],
    },
    {
      id: 'emg-4', patientId: p4.id, type: 'engasgo', severity: 'alta', location: 'Refeitório', description: 'Engasgo com alimento sólido, resolvido com manobra de desengasgo.',
      status: 'resolvida', openedAt: iso(60 * 24 * 5), openedBy: 'Rosângela Pires', responder: 'Rosângela Pires', outcome: 'estabilizado', closedAt: iso(60 * 24 * 5 - 25), summary: 'Manobra de Heimlich realizada com sucesso. Dieta revisada com a nutrição.',
      events: [
        { id: 'e4a', at: iso(60 * 24 * 5), by: 'Rosângela Pires', kind: 'acionamento', text: 'Emergência acionada: Engasgo (alta).' },
        { id: 'e4b', at: iso(60 * 24 * 5 - 25), by: 'Rosângela Pires', kind: 'encerramento', text: 'Emergência encerrada: Estabilizado na instituição.' },
      ],
    },
  ]
}
export const SEED_EMERGENCIES: Emergency[] = seed()
export const newEmergencyId = () => `emg-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`
