import { PATIENTS } from './patients'
import { addDays, dateKey } from './agenda'

export type VisitStatus = 'agendada' | 'presente' | 'realizada' | 'cancelada' | 'nao_compareceu'

export const VISIT_STATUS_LABEL: Record<VisitStatus, string> = {
  agendada: 'Agendada',
  presente: 'Na instituição',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
  nao_compareceu: 'Não compareceu',
}

export type GuardianStatus = 'pendente' | 'confirmada' | 'recusada'
export const GUARDIAN_LABEL: Record<GuardianStatus, string> = { pendente: 'Aguardando responsável legal', confirmada: 'Confirmada pelo responsável legal', recusada: 'Recusada pelo responsável legal' }
export const GUARDIAN_CHANNELS = ['Telefone', 'WhatsApp', 'E-mail', 'Presencialmente'] as const

export const VISIT_RELATIONS = ['Filho(a)', 'Neto(a)', 'Cônjuge', 'Irmão(ã)', 'Sobrinho(a)', 'Amigo(a)', 'Representante legal', 'Outro'] as const

export interface VisitHistoryItem {
  id: string
  at: string
  by: string
  text: string
}

export interface Visit {
  id: string
  patientId: string
  visitorName: string
  relation: string
  document?: string
  phone?: string
  /** Acompanhantes além do visitante principal */
  companions: number
  date: string
  start: string
  end: string
  status: VisitStatus
  checkInAt?: string
  checkOutAt?: string
  cancelReason?: string
  notes?: string
  /** Responsável legal do idoso, que precisa confirmar a visita agendada. */
  guardian?: { name: string; phone?: string }
  guardianStatus?: GuardianStatus
  guardianChannel?: string
  guardianAt?: string
  guardianNote?: string
  history: VisitHistoryItem[]
}

/** Limite de visitantes simultâneos por idoso (principal + acompanhantes). */
export const MAX_PEOPLE_PER_ELDER = 4
/** Horário de visitação da instituição. */
export const VISIT_HOURS = { from: '09:00', to: '18:00' }

export const visitPeople = (v: Pick<Visit, 'companions'>) => 1 + v.companions
const overlaps = (a: Pick<Visit, 'start' | 'end'>, b: Pick<Visit, 'start' | 'end'>) => a.start < b.end && b.start < a.end

/** Pessoas já previstas para o mesmo idoso, dia e faixa de horário (ignora canceladas e ausentes). */
export function peopleInSlot(visits: Visit[], q: { patientId: string; date: string; start: string; end: string; ignoreId?: string }) {
  return visits
    .filter((v) => v.id !== q.ignoreId && v.patientId === q.patientId && v.date === q.date && v.status !== 'cancelada' && v.status !== 'nao_compareceu' && v.status !== 'realizada' && overlaps(v, q))
    .reduce((n, v) => n + visitPeople(v), 0)
}

const at = (date: string, time: string) => new Date(`${date}T${time}:00`).toISOString()

function seed(): Visit[] {
  const patientsWithContacts = PATIENTS.filter((patient) => patient.contacts.length > 0)
  if (patientsWithContacts.length === 0) return []

  const today = new Date()
  const rows: { p: number; day: number; start: string; end: string; status: VisitStatus; companions?: number; notes?: string; reason?: string }[] = [
    { p: 52, day: 0, start: '09:30', end: '10:30', status: 'presente', companions: 1 },
    { p: 3, day: 0, start: '10:00', end: '11:00', status: 'presente' },
    { p: 0, day: 0, start: '14:00', end: '15:00', status: 'agendada', companions: 2, notes: 'Trazem bolo de aniversário.' },
    { p: 1, day: 0, start: '15:30', end: '16:30', status: 'agendada' },
    { p: 16, day: 0, start: '16:00', end: '17:00', status: 'agendada', companions: 1 },
    { p: 7, day: 0, start: '09:00', end: '09:45', status: 'nao_compareceu' },
    { p: 12, day: 1, start: '10:00', end: '11:00', status: 'agendada' },
    { p: 20, day: 1, start: '15:00', end: '16:00', status: 'agendada', companions: 1 },
    { p: 5, day: 2, start: '14:30', end: '15:30', status: 'agendada' },
    { p: 30, day: 3, start: '11:00', end: '12:00', status: 'agendada', companions: 3 },
    { p: 52, day: -1, start: '15:00', end: '16:00', status: 'realizada' },
    { p: 9, day: -1, start: '10:00', end: '10:45', status: 'realizada' },
    { p: 14, day: -2, start: '14:00', end: '15:00', status: 'realizada', companions: 1 },
    { p: 22, day: -2, start: '16:00', end: '17:00', status: 'cancelada', reason: 'Visitante com sintomas gripais.' },
    { p: 3, day: -3, start: '09:30', end: '10:30', status: 'realizada' },
    { p: 40, day: -4, start: '15:00', end: '16:00', status: 'realizada', companions: 2 },
    { p: 18, day: -5, start: '10:30', end: '11:30', status: 'nao_compareceu' },
    { p: 27, day: -6, start: '14:00', end: '15:00', status: 'realizada' },
    { p: 33, day: -8, start: '16:00', end: '17:00', status: 'cancelada', reason: 'Imprevisto da família.' },
    { p: 45, day: -9, start: '09:00', end: '10:00', status: 'realizada' },
  ]
  return rows.map((r, i) => {
    const patient = patientsWithContacts[r.p % patientsWithContacts.length]
    const c = patient.contacts[i % patient.contacts.length] ?? patient.contacts[0]
    const date = dateKey(addDays(today, r.day))
    const id = `vis-${i + 1}`
    const by = 'Aline Barros'
    const created = at(dateKey(addDays(today, Math.min(r.day, 0) - 2)), '09:00')
    const history: VisitHistoryItem[] = [{ id: `${id}-h0`, at: created, by, text: 'Visita agendada.' }]
    let checkInAt: string | undefined
    let checkOutAt: string | undefined
    if (r.status === 'presente' || r.status === 'realizada') {
      checkInAt = at(date, r.start)
      history.push({ id: `${id}-h1`, at: checkInAt, by, text: 'Entrada registrada na portaria.' })
    }
    if (r.status === 'realizada') {
      checkOutAt = at(date, r.end)
      history.push({ id: `${id}-h2`, at: checkOutAt, by, text: 'Saída registrada na portaria. Visita concluída.' })
    }
    if (r.status === 'cancelada') history.push({ id: `${id}-h3`, at: created, by, text: `Visita cancelada. Motivo: ${r.reason}` })
    if (r.status === 'nao_compareceu') history.push({ id: `${id}-h4`, at: at(date, r.end), by, text: 'Visitante não compareceu no horário combinado.' })
    const legal = patient.contacts[0]
    const pending = r.status === 'agendada' && (i === 3 || i === 7)
    if (pending) history.push({ id: `${id}-h5`, at: created, by, text: `Confirmação solicitada ao responsável legal ${legal.name}.` })
    else history.push({ id: `${id}-h5`, at: created, by, text: `Visita confirmada pelo responsável legal ${legal.name} (Telefone).` })
    return {
      id,
      guardian: { name: legal.name, phone: legal.phone },
      guardianStatus: pending ? ('pendente' as const) : ('confirmada' as const),
      guardianChannel: pending ? undefined : 'Telefone',
      guardianAt: pending ? undefined : created,
      patientId: patient.id,
      visitorName: c.name,
      relation: c.relation,
      phone: c.phone,
      companions: r.companions ?? 0,
      date,
      start: r.start,
      end: r.end,
      status: r.status,
      checkInAt,
      checkOutAt,
      cancelReason: r.reason,
      notes: r.notes,
      history,
    }
  })
}

export const SEED_VISITS: Visit[] = seed()
export const newVisitId = () => `vis-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`
