import { addDays, dateKey } from './agenda'
import { CONSULTA_LABEL, type Consulta } from './consultas'
import { PATIENT_NAMES } from './agenda'
import type { MedPro } from './medicina'
import { PATIENTS } from './patients'

export type TreatStatus = 'andamento' | 'concluido' | 'retorno'
export const TREAT_LABEL: Record<TreatStatus, string> = { andamento: 'Em andamento', concluido: 'Concluído', retorno: 'Aguardando retorno' }
export type Periodicity = 'mensal' | 'trimestral' | 'semestral' | 'anual'
export const PERIOD_LABEL: Record<Periodicity, string> = { mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' }
export const PERIOD_MONTHS: Record<Periodicity, number> = { mensal: 1, trimestral: 3, semestral: 6, anual: 12 }

export interface OdontoRec {
  id: string
  kind: 'consulta' | 'externo'
  patient: string
  date: string
  notes: string
  /** Consulta interna */
  proId?: string
  procedures?: string
  status?: TreatStatus
  periodicity?: Periodicity | ''
  nextDate?: string
  /** Tratamento externo */
  place?: string
  treatType?: string
  proName?: string
}

/** Demonstração: em produção, a lista vem do cadastro de moradores. */
export const ELDERS: string[] = [...new Set([...PATIENT_NAMES, ...PATIENTS.slice(0, 8).map((p) => p.name)])]
export const slugOf = (name: string) => name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const elderBySlug = (slug?: string) => ELDERS.find((n) => slugOf(n) === slug)

export const dmy = (k: string) => `${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`
export const addMonthsKey = (k: string, n: number) => {
  const d = new Date(`${k}T12:00:00`)
  const day = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()))
  return dateKey(d)
}
export const daysBetween = (a: string, b: string) => Math.round((+new Date(`${b}T12:00:00`) - +new Date(`${a}T12:00:00`)) / 864e5)

/** Regra do ciclo: duração em meses (3, 6 ou 12) e mês em que o primeiro ciclo do ano começa. */
export interface CycleRule { months: 3 | 6 | 12; startMonth: number }
export const DEFAULT_CYCLE: CycleRule = { months: 6, startMonth: 1 }
export const MONTH_NAMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const MON = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function cycleOf(day: Date, rule: CycleRule) {
  const mi = day.getMonth()
  const rel = (mi - (rule.startMonth - 1) + 12) % 12
  const idx = Math.floor(rel / rule.months)
  const sm = (rule.startMonth - 1 + idx * rule.months) % 12
  const year = sm <= mi ? day.getFullYear() : day.getFullYear() - 1
  const start = dateKey(new Date(year, sm, 1))
  const end = dateKey(new Date(year, sm + rule.months, 0))
  const em = (sm + rule.months - 1) % 12
  const name = rule.months === 6 ? `${idx + 1}º semestre` : rule.months === 3 ? `${idx + 1}º trimestre` : 'Ano'
  return { start, end, label: `${name} de ${year} (${MON[sm]}–${MON[em]})` }
}

const INTRO = ['Limpeza e avaliação geral', 'Restauração dentária', 'Ajuste de prótese', 'Avaliação de prótese total']
export function buildSeedOdonto(today = new Date()): OdontoRec[] {
  const cy = cycleOf(today, DEFAULT_CYCLE)
  const yest = dateKey(addDays(today, -1))
  const inC = (off: number) => { const d = dateKey(addDays(new Date(`${cy.start}T12:00:00`), off)); return d > yest ? yest : d }
  const before = (days: number) => dateKey(addDays(new Date(`${cy.start}T12:00:00`), -days))
  const out: OdontoRec[] = []
  const add = (r: Omit<OdontoRec, 'id' | 'notes'> & { notes?: string }) => out.push({ id: `o${out.length + 1}`, notes: '', ...r })
  add({ kind: 'consulta', patient: 'Francisco Nascimento', date: before(220), proId: 'm2', procedures: 'Restauração do dente 36 (resina composta).', status: 'retorno', periodicity: 'semestral', nextDate: before(40), notes: 'Retornar para revisão da restauração.' })
  add({ kind: 'consulta', patient: 'Francisco Nascimento', date: before(40), proId: 'm2', procedures: 'Revisão da restauração, limpeza e orientação de higiene.', status: 'concluido', periodicity: 'semestral', nextDate: addMonthsKey(before(40), 6), notes: 'Sem queixas. Boa adaptação.' })
  add({ kind: 'consulta', patient: 'Helena Barbosa', date: before(150), proId: 'm2', procedures: 'Avaliação geral e profilaxia.', status: 'concluido', periodicity: 'trimestral', nextDate: addMonthsKey(before(150), 3) })
  add({ kind: 'consulta', patient: 'Helena Barbosa', date: inC(8), proId: 'm2', procedures: 'Tratamento de gengivite; raspagem supragengival.', status: 'andamento', periodicity: 'trimestral', nextDate: dateKey(addDays(today, 25)), notes: 'Reforçar escovação com a equipe de cuidados.' })
  add({ kind: 'consulta', patient: 'Maria das Dores Silva', date: inC(3), proId: 'm2', procedures: 'Moldagem para prótese total superior.', status: 'retorno', periodicity: 'semestral', nextDate: addMonthsKey(inC(3), 6), notes: 'Aguardando retorno da prova da prótese.' })
  add({ kind: 'externo', patient: 'Maria das Dores Silva', date: inC(12), place: 'Clínica Odontológica Sorriso', treatType: 'Extração do dente 28', proName: 'Dra. Letícia Moura', notes: 'Acompanhada pela equipe de enfermagem. Sem intercorrências.' })
  ELDERS.filter((n) => !['Francisco Nascimento', 'Helena Barbosa', 'Maria das Dores Silva', 'José Antônio Pereira'].includes(n)).forEach((patient, i) => {
    if (i % 3 === 2) return
    const date = i % 3 === 0 ? inC(2 + i) : before(60 + i * 25)
    add({ kind: 'consulta', patient, date, proId: 'm2', procedures: INTRO[i % INTRO.length] + '.', status: 'concluido', periodicity: 'semestral', nextDate: addMonthsKey(date, 6) })
  })
  return out
}

/* ---------- Relatório (consultas médicas + odontológicas) ---------- */
export type Area = 'medica' | 'odonto'
export const AREA_LABEL: Record<Area, string> = { medica: 'Médica', odonto: 'Odontológica' }
export type ReportStatus = 'agendada' | 'realizada' | 'cancelada' | 'andamento' | 'concluido' | 'retorno'
export const REPORT_LABEL: Record<ReportStatus, string> = { agendada: CONSULTA_LABEL.agendada, realizada: CONSULTA_LABEL.realizada, cancelada: CONSULTA_LABEL.cancelada, ...TREAT_LABEL }
export interface ReportRow { id: string; date: string; time?: string; patient: string; area: Area; proId?: string; pro: string; what: string; status: ReportStatus }

export function reportRows(consultas: Consulta[], odonto: OdontoRec[], pros: MedPro[]): ReportRow[] {
  const name = (id?: string) => pros.find((p) => p.id === id)?.name ?? '—'
  const mm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  return [
    ...consultas.map<ReportRow>((c) => ({ id: c.id, date: c.date, time: mm(c.from), patient: c.patient, area: 'medica', proId: c.proId, pro: name(c.proId), what: 'Consulta médica', status: c.status })),
    ...odonto.map<ReportRow>((o) => ({
      id: o.id, date: o.date, patient: o.patient, area: 'odonto', proId: o.proId,
      pro: o.kind === 'externo' ? o.proName || o.place || 'Externo' : name(o.proId),
      what: o.kind === 'externo' ? `Tratamento externo — ${o.treatType}` : 'Consulta odontológica',
      status: o.kind === 'externo' ? 'concluido' : o.status ?? 'concluido',
    })),
  ].sort((a, b) => (b.date + (b.time ?? '')).localeCompare(a.date + (a.time ?? '')))
}
