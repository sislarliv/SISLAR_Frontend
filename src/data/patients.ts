import type { Patient, PatientStatus } from '@/lib/types'

/**
 * Moradores carregados da API (GET /api/prontuarios, todas as páginas) em `services/bootstrap.ts`
 * ANTES de o app ser montado. Os arrays são preenchidos no lugar.
 */
export const PATIENTS: Patient[] = []
export const getPatient = (id?: string) => PATIENTS.find((p) => p.id === id)

export const STATUS_LABEL: Record<PatientStatus, string> = {
  estavel: 'Rotina estável',
  observacao: 'Em observação',
  cuidado_especial: 'Cuidado especial',
  hospital: 'Em internação hospitalar',
}
/** Alas existentes nos cadastros reais */
export const WING_LIST: string[] = []

export function setPatientDirectory(list: Patient[]) {
  const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  PATIENTS.splice(0, PATIENTS.length, ...sorted)
  WING_LIST.splice(0, WING_LIST.length, ...[...new Set(sorted.map((p) => p.wing).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')))
}
