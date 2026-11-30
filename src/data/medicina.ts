import { addDays, dateKey, mondayOf, minToTime } from './agenda'

export type Bond = 'contratado' | 'voluntario' | 'externo'
export const BOND_LABEL: Record<Bond, string> = { contratado: 'Contratado', voluntario: 'Voluntário', externo: 'Externo' }
export type Place = 'medico' | 'odonto'
export const PLACE_LABEL: Record<Place, string> = { medico: 'Consultório médico', odonto: 'Consultório odontológico' }
export const GAP_WORD: Record<Place, string> = { medico: 'médico', odonto: 'dentista' }
export type ShiftStatus = 'confirmada' | 'pendente' | 'cancelada'
export const SHIFT_LABEL: Record<ShiftStatus, string> = { confirmada: 'Confirmada', pendente: 'Pendente', cancelada: 'Cancelada' }

/** Especialidades de exemplo. A lista definitiva será definida pela instituição. */
export const SPECIALTIES: { label: string; place: Place }[] = [
  { label: 'Clínica geral', place: 'medico' },
  { label: 'Geriatria', place: 'medico' },
  { label: 'Cardiologia', place: 'medico' },
  { label: 'Psiquiatria', place: 'medico' },
  { label: 'Dentista', place: 'odonto' },
]
export const placeOfSpecialty = (s: string): Place => SPECIALTIES.find((x) => x.label === s)?.place ?? 'medico'

/** Faixa de horário preenchida manualmente, por dia da semana (0 = domingo). */
export interface Band {
  day: number
  from: string
  to: string
}
export interface MedPro {
  id: string
  name: string
  specialty: string
  registry: string
  bond: Bond
  active: boolean
  phone: string
  email: string
  availability: Band[]
}
export interface Shift {
  id: string
  proId: string
  place: Place
  date: string
  from: number
  to: number
  status: ShiftStatus
}
export interface Need {
  id: string
  label: string
  place: Place
  days: number[]
  from: number
  to: number
}

export const DAY_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
export const newId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`
export const hLabel = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`
export const tMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m }
const hLabelT = (t: string) => hLabel(tMin(t))

export function joinDays(days: number[]) {
  const names = DAY_ORDER.filter((d) => days.includes(d)).map((d) => DAY_SHORT[d])
  const full = names.length === 5 && !days.includes(0) && !days.includes(6)
  if (full) return 'Seg a sex'
  const txt = names.length > 1 ? `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}` : names[0] ?? ''
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}
export function availabilityText(bands: Band[]) {
  if (!bands.length) return 'Sem disponibilidade informada'
  const g = new Map<string, number[]>()
  bands.forEach((b) => g.set(`${b.from}-${b.to}`, [...(g.get(`${b.from}-${b.to}`) ?? []), b.day]))
  return [...g.entries()].map(([k, d]) => { const [f, t] = k.split('-'); return `${joinDays(d)}, ${hLabelT(f)}–${hLabelT(t)}` }).join(' · ')
}
export const needText = (n: Need) => `${joinDays(n.days)}, ${hLabel(n.from)}–${hLabel(n.to)}`

/** Lacunas: trechos de cada necessidade, em cada dia, sem escala não cancelada no mesmo local. */
export interface Gap { key: string; date: string; place: Place; from: number; to: number; need: Need }
export function gapsFor(dates: string[], needs: Need[], shifts: Shift[]): Gap[] {
  const out: Gap[] = []
  dates.forEach((date) => {
    const dow = new Date(`${date}T12:00:00`).getDay()
    needs.filter((n) => n.days.includes(dow)).forEach((n) => {
      const cov = shifts.filter((s) => s.date === date && s.place === n.place && s.status !== 'cancelada').sort((a, b) => a.from - b.from)
      let cur = n.from
      for (const s of cov) {
        if (s.to <= cur) continue
        if (s.from >= n.to) break
        if (s.from > cur) out.push({ key: `${date}-${n.id}-${cur}`, date, place: n.place, from: cur, to: Math.min(s.from, n.to), need: n })
        cur = Math.max(cur, s.to)
      }
      if (cur < n.to) out.push({ key: `${date}-${n.id}-${cur}`, date, place: n.place, from: cur, to: n.to, need: n })
    })
  })
  return out
}
export const gapText = (g: Gap) => `Sem ${GAP_WORD[g.place]} — ${minToTime(g.from)} às ${minToTime(g.to)}`

/** Demonstração. Em produção: GET /api/medicina/profissionais, /escala, /necessidades */
export const SEED_PROS: MedPro[] = [
  { id: 'm1', name: 'Dra. Camila Rocha', specialty: 'Clínica geral', registry: 'CRM 123456-SP', bond: 'voluntario', active: true, phone: '(11) 91234-5601', email: 'camila.rocha@exemplo.org', availability: [1, 3, 5].map((day) => ({ day, from: '08:00', to: '12:00' })) },
  { id: 'm2', name: 'Dr. Paulo Mendes', specialty: 'Dentista', registry: 'CRO 45678-SP', bond: 'voluntario', active: true, phone: '(11) 91234-5602', email: 'paulo.mendes@exemplo.org', availability: [2, 4].map((day) => ({ day, from: '13:00', to: '17:00' })) },
  { id: 'm3', name: 'Dr. Roberto Alves', specialty: 'Geriatria', registry: 'CRM 654321-SP', bond: 'contratado', active: true, phone: '(11) 91234-5603', email: 'roberto.alves@exemplo.org', availability: [1, 2, 3, 4, 5].map((day) => ({ day, from: '08:00', to: '18:00' })) },
  { id: 'm4', name: 'Dra. Helena Prado', specialty: 'Cardiologia', registry: 'CRM 222333-SP', bond: 'externo', active: false, phone: '(11) 91234-5604', email: '', availability: [{ day: 4, from: '09:00', to: '11:00' }] },
]
export const SEED_NEEDS: Need[] = [
  { id: 'n1', label: 'Clínico geral', place: 'medico', days: [1, 2, 3, 4, 5], from: 480, to: 720 },
  { id: 'n2', label: 'Médico (tarde)', place: 'medico', days: [1, 2, 3, 4, 5], from: 840, to: 1080 },
  { id: 'n3', label: 'Dentista', place: 'odonto', days: [2, 4], from: 780, to: 1020 },
]
export function buildSeedShifts(today = new Date()): Shift[] {
  const out: Shift[] = []
  const monday = mondayOf(today)
  for (let w = -2; w <= 3; w++) {
    const day = (d: number) => dateKey(addDays(monday, w * 7 + d))
    const add = (proId: string, place: Place, d: number, from: number, to: number, status: ShiftStatus = 'confirmada') => out.push({ id: `s-${w}-${out.length}`, proId, place, date: day(d), from, to, status })
    add('m1', 'medico', 0, 480, 720); add('m1', 'medico', 2, 480, 720); add('m1', 'medico', 4, 480, 720, w === 0 ? 'pendente' : 'confirmada')
    add('m3', 'medico', 1, 480, 720); add('m3', 'medico', 3, 480, 720)
    add('m3', 'medico', 0, 840, 1080); add('m3', 'medico', 2, 840, 1080); add('m3', 'medico', 4, 840, 960)
    add('m2', 'odonto', 1, 780, 1020); add('m2', 'odonto', 3, 780, 1020, 'pendente')
    add('m2', 'odonto', 2, 780, 1020, 'cancelada')
  }
  return out
}
