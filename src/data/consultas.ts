import { addDays, dateKey, mondayOf } from './agenda'
import type { MedPro, Place, Shift } from './medicina'

export type ConsultaStatus = 'agendada' | 'realizada' | 'cancelada'
export const CONSULTA_LABEL: Record<ConsultaStatus, string> = { agendada: 'Agendada', realizada: 'Realizada', cancelada: 'Cancelada' }

/** Campos genéricos: a instituição ainda vai definir o modelo definitivo do registro. */
export interface ConsultaRecord { reason: string; assessment: string; conduct: string; notes: string; savedAt: string }
export interface Consulta {
  id: string
  patient: string
  proId: string
  place: Place
  date: string
  from: number
  to: number
  status: ConsultaStatus
  record?: ConsultaRecord
}

export const SLOT_MIN = 30
export const DAY_FROM = 8 * 60
export const DAY_TO = 18 * 60
export const holdsSlot = (c: Consulta) => c.status !== 'cancelada'

export type SlotState = 'livre' | 'ocupado' | 'fora'
export interface Slot { from: number; state: SlotState; place?: Place }

/** Horários de 30 min do dia: livre (dentro da escala e sem consulta), ocupado ou fora da escala. */
export function slotsFor(proId: string, date: string, shifts: Shift[], consultas: Consulta[], ignoreId?: string): Slot[] {
  const cover = shifts.filter((s) => s.proId === proId && s.date === date && s.status !== 'cancelada')
  const taken = consultas.filter((c) => c.id !== ignoreId && c.proId === proId && c.date === date && holdsSlot(c))
  const out: Slot[] = []
  for (let m = DAY_FROM; m < DAY_TO; m += SLOT_MIN) {
    const sh = cover.find((s) => s.from <= m && s.to >= m + SLOT_MIN)
    if (!sh) out.push({ from: m, state: 'fora' })
    else if (taken.some((c) => c.from < m + SLOT_MIN && c.to > m)) out.push({ from: m, state: 'ocupado', place: sh.place })
    else out.push({ from: m, state: 'livre', place: sh.place })
  }
  return out
}

/** Próximas datas (a partir de amanhã da data escolhida) em que o profissional tem horário livre. */
export function nextDates(proId: string, after: string, shifts: Shift[], consultas: Consulta[], max = 4): { date: string; free: number }[] {
  const today = dateKey(new Date())
  const out: { date: string; free: number }[] = []
  const start = after > today ? after : today
  for (let i = 1; i <= 90 && out.length < max; i++) {
    const d = dateKey(addDays(new Date(`${start}T12:00:00`), i))
    const free = slotsFor(proId, d, shifts, consultas).filter((s) => s.state === 'livre').length
    if (free) out.push({ date: d, free })
  }
  return out
}

export const isMedical = (p: MedPro) => p.specialty !== 'Dentista'

/** Demonstração. Em produção: GET/POST /api/medicina/consultas */
export function buildSeedConsultas(today = new Date()): Consulta[] {
  const monday = mondayOf(today)
  const day = (w: number, d: number) => dateKey(addDays(monday, w * 7 + d))
  const rec = (reason: string, assessment: string, conduct: string, notes: string, date: string): ConsultaRecord => ({ reason, assessment, conduct, notes, savedAt: `${date}T10:00` })
  const mk = (id: string, patient: string, proId: string, date: string, from: number, status: ConsultaStatus, record?: ConsultaRecord): Consulta => ({ id, patient, proId, place: 'medico', date, from, to: from + SLOT_MIN, status, record })
  const d1 = day(-1, 0), d2 = day(-1, 1)
  return [
    mk('c1', 'Maria das Dores Silva', 'm1', d1, 510, 'realizada', rec('Controle de pressão arterial e queixa de tontura ao levantar.', 'PA 130x80 mmHg, sem sinais de desidratação. Bom estado geral.', 'Mantida a medicação atual. Orientado levantar-se devagar. Retorno em 30 dias.', 'Família informada por telefone.', d1)),
    mk('c2', 'José Antônio Pereira', 'm3', d2, 540, 'realizada', rec('Avaliação geriátrica de rotina.', 'Marcha estável, sem queixas novas. Apetite preservado.', 'Solicitados exames de rotina. Manter fisioterapia.', '', d2)),
    mk('c3', 'Maria das Dores Silva', 'm1', day(-1, 2), 540, 'cancelada'),
    mk('c4', 'José Antônio Pereira', 'm1', day(0, 0), 600, 'agendada'),
    mk('c5', 'Maria das Dores Silva', 'm3', day(0, 3), 540, 'agendada'),
    mk('c6', 'José Antônio Pereira', 'm3', day(1, 0), 14 * 60, 'agendada'),
    mk('c7', 'Maria das Dores Silva', 'm1', day(1, 2), 570, 'agendada'),
  ]
}
