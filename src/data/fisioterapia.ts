import { addDays, dateKey } from './agenda'

export type Level = 'leve' | 'moderada' | 'intensa'
export const LEVEL_LABEL: Record<Level, string> = { leve: 'Leve', moderada: 'Moderada', intensa: 'Intensa' }
export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export interface PhysioActivity {
  id: string
  description: string
  frequency: string
  minutes: number
  level: Level
  /** Ajuste livre: o modelo de intensidade ainda será validado pela instituição */
  adjust: string
  notes: string
}
export interface PhysioRecord {
  id: string
  date: string
  activityId: string
  activityName: string
  pro: string
  done: boolean
  notes: string
}
export interface PhysioEvolution {
  id: string
  date: string
  time: string
  pro: string
  text: string
}
export interface PhysioPlan {
  id: string
  patient: string
  goal: string
  start: string
  end: string
  days: number[]
  perWeek: number
  pro: string
  notes: string
  closed: boolean
  activities: PhysioActivity[]
  records: PhysioRecord[]
  evolutions: PhysioEvolution[]
}

export const PHYSIOS = ['Ana Beatriz Lima', 'Marcos Vinícius Teles']

export const freqLabel = (p: Pick<PhysioPlan, 'days' | 'perWeek'>) => `${p.perWeek}x por semana · ${[...p.days].sort().map((d) => WEEKDAY_SHORT[d]).join(', ')}`
export const fmtDate = (k: string) => `${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`
export const newId = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`

/** Demonstração. Em produção: GET /api/fisioterapia/planos */
export function buildSeedPlans(today = new Date()): PhysioPlan[] {
  const k = (n: number) => dateKey(addDays(today, n))
  const ana = 'Ana Beatriz Lima'
  return [
    {
      id: 'fp1', patient: 'Francisco Nascimento', goal: 'Melhorar equilíbrio e marcha', start: k(-40), end: k(50), days: [1, 3, 5], perWeek: 3, pro: ana, closed: false,
      notes: 'Usa bengala. Evitar piso molhado e supervisionar toda a caminhada.',
      activities: [
        { id: 'fa1', description: 'Caminhada assistida', frequency: '3x por semana', minutes: 20, level: 'leve', adjust: 'Com apoio de bengala, pausas a cada 5 minutos', notes: 'Percurso no corredor da Ala Ipê.' },
        { id: 'fa2', description: 'Treino de equilíbrio nas barras paralelas', frequency: '2x por semana', minutes: 15, level: 'moderada', adjust: '', notes: '' },
      ],
      records: [
        { id: 'fr1', date: k(-2), activityId: 'fa1', activityName: 'Caminhada assistida', pro: ana, done: true, notes: 'Completou o percurso sem pausas extras.' },
        { id: 'fr2', date: k(-4), activityId: 'fa2', activityName: 'Treino de equilíbrio nas barras paralelas', pro: ana, done: true, notes: '' },
        { id: 'fr3', date: k(-7), activityId: 'fa1', activityName: 'Caminhada assistida', pro: ana, done: false, notes: 'Queixou-se de cansaço; reagendada.' },
      ],
      evolutions: [
        { id: 'fe1', date: k(-3), time: '10:20', pro: ana, text: 'Melhora do equilíbrio estático. Mantém passos curtos, mas com menos oscilação ao virar. Seguir com o plano.' },
        { id: 'fe2', date: k(-17), time: '09:45', pro: ana, text: 'Avaliação inicial: marcha lenta, risco de queda moderado. Definidos exercícios de equilíbrio e caminhada assistida.' },
      ],
    },
    {
      id: 'fp2', patient: 'Helena Barbosa', goal: 'Ganho de força em membros inferiores', start: k(-20), end: k(70), days: [2, 4], perWeek: 2, pro: ana, closed: false,
      notes: 'Pressão arterial controlada. Aferir antes dos exercícios.',
      activities: [
        { id: 'fa3', description: 'Exercícios com faixa elástica', frequency: '2x por semana', minutes: 25, level: 'moderada', adjust: 'Faixa amarela, 3 séries de 10', notes: '' },
        { id: 'fa4', description: 'Levantar e sentar da cadeira', frequency: '2x por semana', minutes: 10, level: 'leve', adjust: '', notes: 'Cadeira com braços.' },
      ],
      records: [
        { id: 'fr4', date: k(-5), activityId: 'fa3', activityName: 'Exercícios com faixa elástica', pro: ana, done: true, notes: '' },
        { id: 'fr5', date: k(-12), activityId: 'fa4', activityName: 'Levantar e sentar da cadeira', pro: ana, done: true, notes: 'Fez 10 repetições com boa postura.' },
      ],
      evolutions: [],
    },
    {
      id: 'fp3', patient: 'José Antônio Pereira', goal: 'Reduzir rigidez do ombro direito', start: k(0), end: k(60), days: [1, 4], perWeek: 2, pro: 'Marcos Vinícius Teles', closed: false, notes: '',
      activities: [], records: [], evolutions: [],
    },
    {
      id: 'fp4', patient: 'Maria das Dores Silva', goal: 'Recuperar mobilidade após fratura de punho', start: k(-130), end: k(-40), days: [2, 3], perWeek: 2, pro: ana, closed: true, notes: 'Alta com orientações para casa.',
      activities: [{ id: 'fa5', description: 'Mobilização ativa de punho e dedos', frequency: '2x por semana', minutes: 20, level: 'leve', adjust: '', notes: '' }],
      records: [{ id: 'fr6', date: k(-45), activityId: 'fa5', activityName: 'Mobilização ativa de punho e dedos', pro: ana, done: true, notes: '' }],
      evolutions: [{ id: 'fe3', date: k(-40), time: '11:00', pro: ana, text: 'Amplitude de movimento recuperada. Plano encerrado com alta da fisioterapia.' }],
    },
  ]
}
