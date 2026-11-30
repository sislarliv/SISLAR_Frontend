export type ApptStatus = 'agendado' | 'reagendado' | 'realizado' | 'nao_realizado' | 'cancelado'
export type ColorId = 'azul' | 'turquesa' | 'verde' | 'amarelo' | 'laranja' | 'violeta' | 'cinza'

export interface ApptType {
  id: string
  name: string
  color: ColorId
  duration: number
  active: boolean
  requireReason: boolean
  allowOverlap: boolean
}
export interface Professional {
  id: string
  name: string
  role: string
}
export type HistKind = 'agendado' | 'excecao' | 'reagendado' | 'cancelado' | 'realizado' | 'nao_realizado'
export interface HistItem {
  id: string
  kind: HistKind
  /** AAAA-MM-DDTHH:mm, horário local */
  at: string
  by: string
  text: string
}
export type CareService = 'cabelo' | 'barba' | 'unhas'
export const CARE_LABEL: Record<CareService, string> = { cabelo: 'Cabelo', barba: 'Barba', unhas: 'Unhas' }
export interface Appt {
  id: string
  date: string
  start: number
  duration: number
  patient: string
  typeId: string
  proId: string
  status: ApptStatus
  notes?: string
  history?: HistItem[]
  /** Cuidados pessoais */
  service?: CareService
}

/** Demonstração. Em produção: GET /api/agenda/profissionais, /tipos e /atendimentos */
export const LOGGED_PRO_ID = 'p-ana'
export const PROFESSIONALS: Professional[] = [
  { id: 'p-ana', name: 'Ana Beatriz Lima', role: 'Fisioterapeuta' },
  { id: 'p-carlos', name: 'Carlos Eduardo', role: 'Enfermeiro' },
  { id: 'p-rita', name: 'Rita de Cássia', role: 'Farmácia' },
  { id: 'p-camila', name: 'Dra. Camila Rocha', role: 'Clínica geral' },
  { id: 'p-henrique', name: 'Dr. Henrique Moura', role: 'Cirurgião-dentista' },
  { id: 'p-marcos', name: 'Marcos Vinícius Teles', role: 'Fisioterapeuta' },
  { id: 'p-joana', name: 'Joana Martins', role: 'Cabeleireira voluntária' },
]
export const PATIENT_ROOMS: Record<string, { room: string; bed: string }> = {
  'Maria das Dores Silva': { room: 'Quarto 12', bed: 'Leito A' },
  'José Antônio Pereira': { room: 'Quarto 08', bed: 'Leito B' },
  'Helena Barbosa': { room: 'Quarto 15', bed: 'Leito A' },
  'Francisco Nascimento': { room: 'Quarto 03', bed: 'Leito C' },
}
export const PATIENT_NAMES = ['Maria das Dores Silva', 'José Antônio Pereira', 'Helena Barbosa', 'Francisco Nascimento']

export const SEED_TYPES: ApptType[] = [
  { id: 't-consulta', name: 'Consulta', color: 'azul', duration: 30, active: true, requireReason: true, allowOverlap: false },
  { id: 't-farmacia', name: 'Farmácia', color: 'turquesa', duration: 15, active: true, requireReason: false, allowOverlap: false },
  { id: 't-cuidado', name: 'Cuidado pessoal', color: 'verde', duration: 30, active: true, requireReason: false, allowOverlap: false },
  { id: 't-avaliacao', name: 'Avaliação', color: 'amarelo', duration: 45, active: true, requireReason: true, allowOverlap: false },
  { id: 't-fisio', name: 'Fisioterapia', color: 'laranja', duration: 45, active: true, requireReason: true, allowOverlap: false },
  { id: 't-odonto', name: 'Odontologia', color: 'violeta', duration: 40, active: true, requireReason: true, allowOverlap: false },
]

export const STATUS_LABEL: Record<ApptStatus, string> = { agendado: 'Agendado', reagendado: 'Reagendado', realizado: 'Realizado', nao_realizado: 'Não realizado', cancelado: 'Cancelado' }

/* ---------- datas ---------- */
const pad = (n: number) => String(n).padStart(2, '0')
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseKey = (k: string) => new Date(`${k}T12:00:00`)
export const addDays = (d: Date, n: number) => {
  const x = new Date(d)
  x.setDate(x.getDate() + n)
  return x
}
export const mondayOf = (d: Date) => addDays(d, -((d.getDay() + 6) % 7))
export const minToTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
export const timeToMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

/* ---------- conflitos: mesmo profissional, horários sobrepostos, ignorando cancelados ---------- */
export function findConflicts(list: Appt[], allow: Set<string> = new Set()): { ids: Set<string>; pairs: number } {
  const ids = new Set<string>()
  let pairs = 0
  const live = list.filter((a) => a.status !== 'cancelado')
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i]
      const b = live[j]
      if (!allow.has(a.typeId) && !allow.has(b.typeId) && a.proId === b.proId && a.date === b.date && a.start < b.start + b.duration && b.start < a.start + a.duration) {
        ids.add(a.id).add(b.id)
        pairs++
      }
    }
  }
  return { ids, pairs }
}

/* ---------- dados de exemplo, ancorados na data atual ---------- */
const SLOTS: { start: number; typeId: string; proId: string }[] = [
  { start: 480, typeId: 't-fisio', proId: 'p-ana' },
  { start: 540, typeId: 't-consulta', proId: 'p-camila' },
  { start: 630, typeId: 't-cuidado', proId: 'p-carlos' },
  { start: 810, typeId: 't-farmacia', proId: 'p-rita' },
  { start: 870, typeId: 't-avaliacao', proId: 'p-ana' },
  { start: 930, typeId: 't-odonto', proId: 'p-henrique' },
]

export function buildSeedAppointments(today = new Date()): Appt[] {
  const out: Appt[] = []
  const todayKey = dateKey(today)
  const monday = mondayOf(today)
  const typeDur = (id: string) => SEED_TYPES.find((t) => t.id === id)!.duration
  const conflictDay = (today.getDay() + 6) % 7 === 2 ? 3 : 2

  for (let w = -4; w <= 4; w++) {
    for (let d = 0; d < 5; d++) {
      const day = addDays(monday, w * 7 + d)
      const key = dateKey(day)
      if (key === todayKey) continue
      const count = 3 + ((w * 5 + d * 3 + 10) % 3)
      for (let k = 0; k < count; k++) {
        const slot = SLOTS[(k + d + Math.abs(w)) % SLOTS.length]
        const seed = Math.abs(w * 31 + d * 7 + k * 13)
        const past = key < todayKey
        const status: ApptStatus = !past ? (seed % 17 === 0 ? 'cancelado' : 'agendado') : seed % 9 === 0 ? 'nao_realizado' : seed % 13 === 0 ? 'cancelado' : 'realizado'
        out.push({ id: `a-${key}-${k}`, date: key, start: slot.start, duration: typeDur(slot.typeId), patient: PATIENT_NAMES[seed % 4], typeId: slot.typeId, proId: slot.proId, status })
      }
    }
  }
  // dias-chave: hoje (Ana Beatriz com 1 conflito) e um conflito de Carlos Eduardo na mesma semana
  const t = todayKey
  const today6: Omit<Appt, 'id' | 'date'>[] = [
    { start: 480, duration: 45, patient: 'Maria das Dores Silva', typeId: 't-fisio', proId: 'p-ana', status: 'realizado' },
    { start: 540, duration: 45, patient: 'José Antônio Pereira', typeId: 't-avaliacao', proId: 'p-ana', status: 'realizado' },
    { start: 630, duration: 45, patient: 'Helena Barbosa', typeId: 't-fisio', proId: 'p-ana', status: 'nao_realizado' },
    { start: 690, duration: 30, patient: 'Francisco Nascimento', typeId: 't-consulta', proId: 'p-camila', status: 'realizado' },
    { start: 720, duration: 45, patient: 'Maria das Dores Silva', typeId: 't-fisio', proId: 'p-ana', status: 'realizado' },
    { start: 840, duration: 60, patient: 'Francisco Nascimento', typeId: 't-fisio', proId: 'p-ana', status: 'agendado' },
    { start: 870, duration: 45, patient: 'Maria das Dores Silva', typeId: 't-avaliacao', proId: 'p-ana', status: 'agendado' },
    { start: 900, duration: 15, patient: 'José Antônio Pereira', typeId: 't-farmacia', proId: 'p-rita', status: 'agendado' },
    { start: 570, duration: 15, patient: 'Helena Barbosa', typeId: 't-farmacia', proId: 'p-rita', status: 'realizado' },
  ]
  today6.forEach((a, i) => out.push({ ...a, id: `a-hoje-${i}`, date: t }))
  const cd = dateKey(addDays(monday, conflictDay))
  out.push(
    { id: 'a-cf-1', date: cd, start: 960, duration: 30, patient: 'Helena Barbosa', typeId: 't-cuidado', proId: 'p-carlos', status: cd < t ? 'realizado' : 'agendado' },
    { id: 'a-cf-2', date: cd, start: 975, duration: 30, patient: 'José Antônio Pereira', typeId: 't-avaliacao', proId: 'p-carlos', status: cd < t ? 'realizado' : 'agendado' },
  )
  const demoDay = dateKey(addDays(today, 5))
  const oldDay = dateKey(addDays(today, 4))
  out.push(
    {
      id: 'a-demo-hist', date: demoDay, start: 540, duration: 45, patient: 'Helena Barbosa', typeId: 't-fisio', proId: 'p-ana', status: 'reagendado',
      notes: 'Levar a bengala e usar calçado fechado. Trabalhar equilíbrio e fortalecimento de membros inferiores.',
      history: [
        { id: 'dh0', kind: 'agendado', at: `${dateKey(addDays(today, -8))}T09:12`, by: 'Rita de Cássia', text: `Agendado por Rita de Cássia em ${fmtStamp(`${dateKey(addDays(today, -8))}T09:12`)}` },
        { id: 'dh1', kind: 'reagendado', at: `${dateKey(addDays(today, -2))}T16:40`, by: 'Ana Beatriz Lima', text: `Reagendado de ${fmtDM(oldDay)} 14:00 para ${fmtDM(demoDay)} 09:00 — motivo: idoso em consulta externa` },
      ],
    },
    { id: 'a-demo-carlos', date: t, start: 840, duration: 30, patient: 'José Antônio Pereira', typeId: 't-cuidado', proId: 'p-carlos', status: 'agendado' },
  )
  const ph = (id: string, start: number, patient: string, status: ApptStatus): Appt => ({ id, date: t, start, duration: 15, patient, typeId: 't-farmacia', proId: 'p-rita', status })
  out.push(
    ph('a-ph-1', 480, 'Maria das Dores Silva', 'realizado'), ph('a-ph-2', 510, 'Francisco Nascimento', 'realizado'), ph('a-ph-3', 600, 'José Antônio Pereira', 'realizado'), ph('a-ph-4', 660, 'Maria das Dores Silva', 'realizado'),
    ph('a-ph-5', 810, 'Helena Barbosa', 'agendado'), ph('a-ph-6', 930, 'Francisco Nascimento', 'agendado'), ph('a-ph-7', 960, 'Maria das Dores Silva', 'agendado'),
    { id: 'a-demo-helena', date: t, start: 840, duration: 30, patient: 'Helena Barbosa', typeId: 't-consulta', proId: 'p-camila', status: 'agendado', notes: 'Consulta de rotina.' },
  )
  const dayThu = addDays(monday, 3)
  const thu = dateKey(dayThu)
  for (let i = 0; i < 8; i++) {
    out.push({ id: `a-fx-${i}`, date: thu, start: 480 + i * 45, duration: 45, patient: PATIENT_NAMES[i % 4], typeId: 't-fisio', proId: 'p-marcos', status: thu < t ? (i % 5 === 4 ? 'nao_realizado' : 'realizado') : 'agendado' })
  }
  for (let w = -8; w <= -5; w++) {
    for (let d = 0; d < 5; d += 2) {
      for (let k = 0; k < 3; k++) {
        const key = dateKey(addDays(monday, w * 7 + d))
        const seed = Math.abs(w * 7 + d * 3 + k)
        out.push({ id: `a-fh-${w}-${d}-${k}`, date: key, start: 480 + k * 60 + (seed % 2) * 15, duration: 45, patient: PATIENT_NAMES[seed % 4], typeId: 't-fisio', proId: k === 2 ? 'p-marcos' : 'p-ana', status: seed % 6 === 0 ? 'nao_realizado' : 'realizado' })
      }
    }
  }
  const care: [number, number, number, string, CareService][] = [
    [0, 540, 0, 'Helena Barbosa', 'cabelo'], [1, 600, 0, 'Francisco Nascimento', 'barba'], [2, 570, 0, 'Maria das Dores Silva', 'unhas'], [2, 630, 0, 'Helena Barbosa', 'unhas'],
    [3, 540, 0, 'Francisco Nascimento', 'cabelo'], [3, 600, 0, 'Maria das Dores Silva', 'cabelo'], [4, 570, 0, 'Francisco Nascimento', 'barba'], [4, 630, 0, 'Helena Barbosa', 'cabelo'],
    [0, 570, -1, 'Maria das Dores Silva', 'cabelo'], [1, 540, -1, 'Helena Barbosa', 'unhas'], [3, 600, -1, 'Francisco Nascimento', 'barba'], [2, 540, -2, 'Maria das Dores Silva', 'unhas'],
    [1, 600, -2, 'Helena Barbosa', 'cabelo'], [4, 570, -2, 'Francisco Nascimento', 'cabelo'], [0, 600, -3, 'Maria das Dores Silva', 'cabelo'], [2, 570, -3, 'Helena Barbosa', 'unhas'],
  ]
  care.forEach(([d, start, w, patient, service], i) => {
    const date = dateKey(addDays(monday, w * 7 + d))
    out.push({ id: `a-care-${i}`, date, start, duration: 30, patient, typeId: 't-cuidado', proId: 'p-joana', service, status: date < t ? (i === 9 ? 'nao_realizado' : 'realizado') : 'agendado' })
  })
  return out
}

export const uid0 = () => `a-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`

/* ---------- histórico, conflitos e horários livres ---------- */
export const isOpen = (a: Appt) => a.status === 'agendado' || a.status === 'reagendado'
export const fmtDM = (key: string) => key.slice(8, 10) + '/' + key.slice(5, 7)
export const fmtStamp = (at: string) => `${fmtDM(at.slice(0, 10))} às ${at.slice(11, 16)}`
export const nowStamp = () => {
  const d = new Date()
  return `${dateKey(d)}T${minToTime(d.getHours() * 60 + d.getMinutes())}`
}
export const nowLocal = () => {
  const d = new Date()
  return { date: dateKey(d), time: minToTime(d.getHours() * 60 + d.getMinutes()) }
}

/** Atendimentos antigos não têm histórico: cria o registro inicial de agendamento. */
export function historyOf(a: Appt): HistItem[] {
  if (a.history) return a.history
  const at = `${dateKey(addDays(parseKey(a.date), -7))}T09:12`
  return [{ id: `${a.id}-h0`, kind: 'agendado', at, by: 'Rita de Cássia', text: `Agendado por Rita de Cássia em ${fmtStamp(at)}` }]
}
export const withHistory = (a: Appt, item: Omit<HistItem, 'id' | 'at'>): Appt => {
  const base = historyOf(a)
  return { ...a, history: [...base, { ...item, id: `${a.id}-h${base.length}`, at: nowStamp() }] }
}

export interface SlotQuery {
  id?: string
  date: string
  start: number
  duration: number
  proId: string
  typeId?: string
}
export function conflictsFor(list: Appt[], q: SlotQuery, types: ApptType[]): Appt[] {
  if (types.find((t) => t.id === q.typeId)?.allowOverlap) return []
  return list.filter((o) => o.id !== q.id && o.proId === q.proId && o.date === q.date && o.status !== 'cancelado' && o.start < q.start + q.duration && q.start < o.start + o.duration)
}
export const DAY_START = 7 * 60
export const DAY_END = 19 * 60
/** Horários livres (de 15 em 15 min) do mesmo dia, os mais próximos do horário pedido primeiro. */
export function freeSlots(list: Appt[], q: SlotQuery, types: ApptType[], max = 6): number[] {
  const out: number[] = []
  for (let s = DAY_START; s + q.duration <= DAY_END; s += 15) if (conflictsFor(list, { ...q, start: s }, types).length === 0) out.push(s)
  return out.sort((a, b) => Math.abs(a - q.start) - Math.abs(b - q.start)).slice(0, max).sort((a, b) => a - b)
}
