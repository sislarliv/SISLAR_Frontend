import { addDays, dateKey } from './agenda'
import type { Band } from './medicina'

export type MemberKind = 'funcionario' | 'voluntario' | 'externo'
export const KIND_LABEL: Record<MemberKind, string> = { funcionario: 'Funcionário', voluntario: 'Voluntário', externo: 'Colaborador externo' }
export type Period = 'manha' | 'tarde' | 'noite'
export const PERIOD_LABEL: Record<Period, string> = { manha: 'Manhã', tarde: 'Tarde', noite: 'Noite' }
/** Horários de referência dos turnos dos funcionários. */
export const SHIFT_TIMES: Record<Period, { in: string; out: string }> = { manha: { in: '07:00', out: '15:00' }, tarde: { in: '13:00', out: '21:00' }, noite: { in: '19:00', out: '07:00' } }

export interface Member {
  id: string
  kind: MemberKind
  name: string
  /** Cargo (funcionário) ou ocupação (voluntário/externo) */
  role: string
  /** Setor (funcionário) ou área de atuação (voluntário/externo) */
  area: string
  active: boolean
  phone: string
  email: string
  notes: string
  shift: Period
  userId?: string
  availability: Band[]
}
export interface Presence { id: string; memberId: string; date: string; period: Period; notes: string }

export const SECTORS = ['Enfermagem', 'Cuidados diários', 'Farmácia', 'Fisioterapia', 'Nutrição e cozinha', 'Limpeza e lavanderia', 'Administração', 'Recepção', 'Manutenção']

export const newMemberId = (p = 'e') => `${p}-${Math.random().toString(36).slice(2, 8)}`
export const timeOf = (m: Member, p: Period) => (m.kind === 'funcionario' ? `Entrada ${SHIFT_TIMES[p].in} · Saída ${SHIFT_TIMES[p].out}` : `Período: ${PERIOD_LABEL[p].toLowerCase()}`)

const phone = (i: number) => `(11) 9${String(3000 + ((i * 173) % 6999)).padStart(4, '0')}-${String(1000 + ((i * 331) % 8999))}`
const mail = (n: string) => `${n.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@exemplo.org`

/* [nome, cargo, setor, turno, ativo] — Demonstração. Em produção: GET /api/equipe */
const FUNC: [string, string, string, Period, boolean][] = [
  ['Carlos Eduardo Souza', 'Enfermeiro', 'Enfermagem', 'manha', true],
  ['Mariana Vieira', 'Enfermeira', 'Enfermagem', 'tarde', true],
  ['Paulo Henrique Dias', 'Técnico de enfermagem', 'Enfermagem', 'manha', true],
  ['Luciana Ferraz', 'Técnica de enfermagem', 'Enfermagem', 'tarde', true],
  ['Edson Ramos', 'Técnico de enfermagem', 'Enfermagem', 'noite', true],
  ['Sílvia Mota', 'Técnica de enfermagem', 'Enfermagem', 'noite', true],
  ['Denise Aguiar', 'Auxiliar de enfermagem', 'Enfermagem', 'manha', true],
  ['Rita de Cássia Moreira', 'Farmacêutica', 'Farmácia', 'manha', true],
  ['Igor Santana', 'Auxiliar de farmácia', 'Farmácia', 'tarde', true],
  ['Ana Beatriz Lima', 'Fisioterapeuta', 'Fisioterapia', 'manha', true],
  ['Rodrigo Pacheco', 'Fisioterapeuta', 'Fisioterapia', 'tarde', true],
  ['Aparecida Lima', 'Cuidadora de idosos', 'Cuidados diários', 'manha', true],
  ['Benedita Costa', 'Cuidadora de idosos', 'Cuidados diários', 'manha', true],
  ['Cláudia Nogueira', 'Cuidadora de idosos', 'Cuidados diários', 'tarde', true],
  ['Daniela Freitas', 'Cuidadora de idosos', 'Cuidados diários', 'tarde', true],
  ['Elisa Montenegro', 'Cuidadora de idosos', 'Cuidados diários', 'noite', true],
  ['Fátima Rocha', 'Cuidadora de idosos', 'Cuidados diários', 'noite', true],
  ['Gilberto Prado', 'Cuidador de idosos', 'Cuidados diários', 'noite', true],
  ['Heloísa Cardoso', 'Cuidadora de idosos', 'Cuidados diários', 'manha', true],
  ['Juliana Barreto', 'Nutricionista', 'Nutrição e cozinha', 'manha', true],
  ['Lúcia Andrade', 'Cozinheira', 'Nutrição e cozinha', 'manha', true],
  ['Osvaldo Pinto', 'Cozinheiro', 'Nutrição e cozinha', 'manha', true],
  ['Marta Rezende', 'Auxiliar de cozinha', 'Nutrição e cozinha', 'tarde', true],
  ['Neide Cunha', 'Auxiliar de cozinha', 'Nutrição e cozinha', 'manha', true],
  ['Odete Silveira', 'Auxiliar de limpeza', 'Limpeza e lavanderia', 'manha', true],
  ['Pedro Alcântara', 'Auxiliar de limpeza', 'Limpeza e lavanderia', 'tarde', true],
  ['Quitéria Maia', 'Lavadeira', 'Limpeza e lavanderia', 'manha', true],
  ['Rosa Helena Gomes', 'Auxiliar de limpeza', 'Limpeza e lavanderia', 'tarde', true],
  ['Sônia Albuquerque', 'Assistente administrativa', 'Administração', 'manha', true],
  ['Tomás Ribeiro', 'Analista financeiro', 'Administração', 'manha', true],
  ['Úrsula Brandão', 'Assistente de RH', 'Administração', 'tarde', true],
  ['Valéria Campos', 'Recepcionista', 'Recepção', 'manha', true],
  ['Wagner Lins', 'Porteiro', 'Recepção', 'noite', true],
  ['Xavier Duarte', 'Auxiliar de manutenção', 'Manutenção', 'manha', true],
  ['Yuri Seixas', 'Auxiliar de manutenção', 'Manutenção', 'tarde', false],
]
// 35 registros: 33 ativos (Yuri e Gilberto Prado inativos).
const INACTIVE = new Set(['Gilberto Prado'])
const bandsOf = (days: number[], from: string, to: string): Band[] => days.map((day) => ({ day, from, to }))

const VOL: [string, 'voluntario' | 'externo', string, string, Period, boolean, Band[]][] = [
  ['Joana Martins', 'voluntario', 'Cabeleireira', 'Cuidados pessoais', 'tarde', true, bandsOf([2, 4], '14:00', '17:00')],
  ['Helena Duarte', 'voluntario', 'Recreação e música', 'Recreação', 'tarde', true, bandsOf([3, 6], '14:00', '17:00')],
  ['Isadora Bastos', 'voluntario', 'Leitura e companhia', 'Convivência', 'manha', true, bandsOf([1, 5], '09:00', '11:30')],
  ['Lauro Menezes', 'voluntario', 'Jardinagem', 'Jardim e áreas externas', 'manha', true, bandsOf([6], '08:00', '12:00')],
  ['Antônio Carvalho', 'voluntario', 'Assistência espiritual', 'Assistência espiritual', 'tarde', false, bandsOf([0], '15:00', '17:00')],
  ['Mirela Tavares', 'externo', 'Podóloga', 'Cuidados pessoais', 'manha', true, bandsOf([3], '09:00', '12:00')],
  ['Clóvis Pacheco', 'externo', 'Eletricista', 'Manutenção', 'manha', true, bandsOf([2], '08:00', '12:00')],
  ['Renato Figueira', 'externo', 'Barbeiro', 'Cuidados pessoais', 'tarde', true, bandsOf([5], '13:00', '16:00')],
]

export function buildSeedMembers(): Member[] {
  const f = FUNC.map<Member>(([name, role, area, shift, active], i) => ({
    id: `f${String(i + 1).padStart(2, '0')}`, kind: 'funcionario', name, role, area, active: active && !INACTIVE.has(name), phone: phone(i + 1), email: mail(name), notes: '', shift, availability: [],
  }))
  const v = VOL.map<Member>(([name, kind, role, area, shift, active, availability], i) => ({
    id: `v${String(i + 1).padStart(2, '0')}`, kind, name, role, area, active, phone: phone(i + 60), email: mail(name), notes: '', shift, availability,
  }))
  return [...f, ...v]
}

/** Presenças dos últimos 30 dias; hoje: 18 funcionários e 3 voluntários. */
export function buildSeedPresence(members: Member[], today = new Date()): Presence[] {
  const funcs = members.filter((m) => m.kind === 'funcionario' && m.active)
  const vols = members.filter((m) => m.kind === 'voluntario' && m.active)
  const exts = members.filter((m) => m.kind === 'externo' && m.active)
  const must = ['Carlos Eduardo Souza', 'Rita de Cássia Moreira', 'Ana Beatriz Lima']
  const out: Presence[] = []
  const add = (m: Member, date: string, notes = '') => out.push({ id: `p${out.length + 1}`, memberId: m.id, date, period: m.shift, notes })
  for (let k = 0; k <= 30; k++) {
    const d = addDays(today, -k)
    const date = dateKey(d)
    const weekend = d.getDay() === 0 || d.getDay() === 6
    const n = k === 0 ? 18 : weekend ? 9 : 14 + ((k * 5) % 6)
    const ranked = funcs.map((m, i) => ({ m, r: (i * 13 + k * 7) % funcs.length })).sort((a, b) => a.r - b.r).map((x) => x.m)
    const pick = k === 0 ? [...funcs.filter((m) => must.includes(m.name)), ...ranked.filter((m) => !must.includes(m.name))].slice(0, n) : ranked.slice(0, n)
    pick.forEach((m) => add(m, date))
    if (k === 0) vols.slice(0, 3).forEach((m) => add(m, date))
    else vols.forEach((m, j) => { if ((j + k) % 3 === 0 && m.availability.some((b) => b.day === d.getDay())) add(m, date) })
    if (k > 0) exts.forEach((m, j) => { if (m.availability.some((b) => b.day === d.getDay()) && (j + k) % 2 === 0) add(m, date) })
  }
  return out
}
