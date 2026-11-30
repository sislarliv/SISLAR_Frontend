import type { ApptStatus } from './agenda'
import { addDays, dateKey } from './agenda'
import type { ProfileId } from '@/lib/types'

export type Origin = 'agenda' | 'fisioterapia' | 'consulta' | 'odontologia' | 'cuidado'
export interface Atendimento {
  id: string
  patientId: string
  date: string
  start: number
  typeId: string
  proName: string
  proRole: string
  status: ApptStatus
  origin: Origin
  note: string
}

export const ORIGIN_LABEL: Record<Origin, string> = { agenda: 'Agenda', fisioterapia: 'Fisioterapia', consulta: 'Consulta médica', odontologia: 'Odontologia', cuidado: 'Cuidado pessoal' }
export const ATEND_TYPES = [
  { id: 't-consulta', name: 'Consulta' },
  { id: 't-fisio', name: 'Fisioterapia' },
  { id: 't-odonto', name: 'Odontologia' },
  { id: 't-cuidado', name: 'Cuidado pessoal' },
  { id: 't-farmacia', name: 'Farmácia' },
  { id: 't-avaliacao', name: 'Avaliação' },
]
export const ATEND_STATUS: ApptStatus[] = ['agendado', 'realizado', 'nao_realizado', 'cancelado']

/** Quem pode ver o conteúdo clínico de cada origem (simulado; em produção, validado no backend). */
const CONTENT_ACCESS: Record<Origin, ProfileId[]> = {
  agenda: ['admin', 'gestor', 'enfermagem', 'tecnico', 'medico', 'fisioterapia', 'odontologia', 'farmacia', 'recepcao', 'estoque', 'voluntario'],
  consulta: ['admin', 'gestor', 'enfermagem', 'medico'],
  fisioterapia: ['admin', 'gestor', 'enfermagem', 'medico', 'fisioterapia'],
  odontologia: ['admin', 'gestor', 'medico', 'odontologia'],
  cuidado: ['admin', 'gestor', 'enfermagem', 'tecnico', 'medico'],
}
export const canSeeContent = (profiles: ProfileId[], origin: Origin) => profiles.some((p) => CONTENT_ACCESS[origin].includes(p))

const KINDS: { typeId: string; origin: Origin; pro: [string, string]; notes: string[] }[] = [
  { typeId: 't-fisio', origin: 'fisioterapia', pro: ['Ana Beatriz Lima', 'Fisioterapeuta'], notes: ['Exercícios de fortalecimento de membros inferiores, boa adesão.', 'Treino de marcha com apoio. Sem queixas de dor.', 'Alongamentos e equilíbrio. Referiu cansaço leve ao final.', 'Mobilização articular de ombros, amplitude melhor que na semana anterior.'] },
  { typeId: 't-consulta', origin: 'consulta', pro: ['Dra. Camila Rocha', 'Clínica geral'], notes: ['Revisão da pressão arterial e dos medicamentos. Mantida a conduta.', 'Queixa de tontura ao levantar. Orientada a hidratação e a mudança lenta de posição.', 'Retorno de rotina. Exames de sangue solicitados.', 'Avaliação do sono e do apetite, sem alterações importantes.'] },
  { typeId: 't-odonto', origin: 'odontologia', pro: ['Dr. Paulo Mendes', 'Cirurgião-dentista'], notes: ['Higienização da prótese e orientação de limpeza.', 'Ajuste da prótese inferior, sem desconforto depois.', 'Avaliação da mucosa oral, sem lesões.'] },
  { typeId: 't-cuidado', origin: 'cuidado', pro: ['Joana Martins', 'Cuidadora de idosos'], notes: ['Banho assistido e hidratação da pele. Aceitou bem o cuidado.', 'Corte de unhas e cuidado com os cabelos.', 'Higiene oral e troca de roupa, colaborou durante todo o cuidado.'] },
  { typeId: 't-avaliacao', origin: 'agenda', pro: ['Dra. Camila Rocha', 'Clínica geral'], notes: ['Avaliação geral agendada pela recepção, sem intercorrências.', 'Avaliação funcional para atualizar o plano de cuidado.'] },
  { typeId: 't-farmacia', origin: 'agenda', pro: ['Rita de Cássia', 'Farmácia'], notes: ['Revisão dos medicamentos de uso contínuo com a equipe.'] },
]
const MISSED = ['Idoso em consulta externa neste horário.', 'Idosa estava descansando e preferiu não ser acordada.', 'Profissional ausente; atendimento a remarcar.']
const CANCELLED = ['Cancelado a pedido da família.', 'Cancelado por indisponibilidade do profissional.', 'Cancelado: idosa com mal-estar naquela manhã.']
const UPCOMING = ['Aguardando o horário marcado.', 'Lembrar de levar a bengala e de usar calçado fechado.']

function build(patientId: string, count: number, seed: number): Atendimento[] {
  const today = new Date()
  const out: Atendimento[] = []
  const upcoming = Math.min(3, Math.ceil(count / 12))
  for (let n = 0; n < count; n++) {
    const k = KINDS[(n * 7 + seed) % KINDS.length]
    const h = Math.abs(n * 37 + seed * 11)
    const future = n < upcoming
    const day = future ? addDays(today, 1 + n * 3) : addDays(today, -(2 + (n - upcoming) * 9 + (h % 5)))
    const start = 480 + (h % 9) * 45
    let status: ApptStatus = future ? 'agendado' : 'realizado'
    let note = k.notes[h % k.notes.length]
    if (future) note = UPCOMING[h % 2]
    else if (h % 11 === 0) (status = 'nao_realizado', (note = MISSED[h % 3]))
    else if (h % 13 === 0) (status = 'cancelado', (note = CANCELLED[h % 3]))
    out.push({ id: `${patientId}-at${n}`, patientId, date: dateKey(day), start, typeId: k.typeId, proName: k.pro[0], proRole: k.pro[1], status, origin: h % 5 === 0 && k.origin !== 'agenda' ? 'agenda' : k.origin, note })
  }
  return out.sort((a, b) => (a.date === b.date ? b.start - a.start : a.date < b.date ? 1 : -1))
}

/** Demonstração. Em produção: GET /api/idosos/:id/atendimentos?de=&ate=&tipo=&profissional=&status= */
export function atendimentosOf(patientId: string): Atendimento[] {
  if (patientId === 'p53') return build(patientId, 48, 3)
  const idx = Number(patientId.slice(1)) - 1
  if (idx % 11 === 0) return []
  return build(patientId, 4 + ((idx * 5) % 17), idx)
}
