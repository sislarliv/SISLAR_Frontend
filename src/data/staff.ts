import type { Staff } from '@/lib/types'

/**
 * Diretório de profissionais carregado da API (GET /api/funcionarios) em `services/bootstrap.ts`
 * ANTES de o app ser montado. Os arrays são preenchidos no lugar para que todas as telas
 * que importam STAFF/NURSING_STAFF vejam os dados reais.
 */
export const STAFF: Staff[] = []
export const getStaff = (id: string) => STAFF.find((s) => s.id === id)
export const staffName = (id: string) => getStaff(id)?.name ?? 'Profissional não identificado'
/** Profissionais que registram no prontuário (enfermagem e cuidados) */
export const NURSING_STAFF: Staff[] = []
export const ASSISTENTIAL_STAFF: Staff[] = []

export function setStaffDirectory(list: Staff[]) {
  STAFF.splice(0, STAFF.length, ...list)
  NURSING_STAFF.splice(0, NURSING_STAFF.length, ...list.filter((s) => s.profiles.some((p) => p === 'enfermagem' || p === 'tecnico')))
  ASSISTENTIAL_STAFF.splice(0, ASSISTENTIAL_STAFF.length, ...list.filter((s) => s.profiles.some((p) => ['enfermagem', 'tecnico', 'medico', 'fisioterapia', 'gestor'].includes(p))))
}
