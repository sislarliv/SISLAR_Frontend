import { ApiError, api, fetchAllPages, getTokenStatus, setToken } from '@/lib/api'
import { setPatientDirectory } from '@/data/patients'
import { setStaffDirectory } from '@/data/staff'
import type { Patient, PatientStatus, ProfileId, Staff } from '@/lib/types'

/** Usuário como a API devolve em /api/auth/login e /api/auth/eu */
export interface ApiUser {
  id: string
  name: string
  email: string
  roleLabel: string
  sector: string
  council?: string | null
  active: boolean
  demo: boolean
  profiles: ProfileId[]
  permissions: string[]
}

export const toStaff = (u: Pick<ApiUser, 'id' | 'name' | 'roleLabel' | 'sector' | 'profiles'> & Partial<ApiUser>): Staff => ({
  id: u.id,
  name: u.name,
  roleLabel: u.roleLabel ?? '',
  sector: u.sector ?? '',
  profile: u.profiles[0],
  profiles: u.profiles,
  council: u.council ?? undefined,
  email: u.email ?? '',
  demo: !!u.demo,
})

interface ApiPatient {
  id: string
  code: string
  name: string
  treatment: string
  sex: string
  birthDate: string
  admissionDate: string
  wing: string
  room: string
  bed: string
  status: string
  active?: boolean
  tags?: string[]
}
const STATUSES: PatientStatus[] = ['estavel', 'observacao', 'cuidado_especial', 'hospital']
export const toPatient = (p: ApiPatient): Patient => ({
  id: p.id,
  code: p.code,
  name: p.name,
  treatment: p.treatment,
  sex: p.sex === 'M' ? 'M' : 'F',
  birthDate: p.birthDate,
  admissionDate: p.admissionDate,
  wing: p.wing,
  room: p.room,
  bed: p.bed,
  status: (STATUSES as string[]).includes(p.status) ? (p.status as PatientStatus) : 'estavel',
  alerts: [],
  contacts: [],
  careData: [],
  tags: (p.tags ?? []) as Patient['tags'],
})

/** Sessão restaurada no boot (antes de montar o app). */
export let bootUser: ApiUser | null = null
export let bootExpired = false
export const setBootUser = (u: ApiUser | null) => {
  bootUser = u
}

/**
 * Carrega o usuário logado e os diretórios (profissionais e moradores) usados por todos os módulos.
 * Endpoints que o perfil não pode ler (403) caem para um diretório mínimo, sem dados inventados.
 */
export async function bootstrap(): Promise<void> {
  const tokenStatus = getTokenStatus()
  if (!tokenStatus.token) {
    bootUser = null
    bootExpired = tokenStatus.expired
    return
  }
  bootExpired = false
  try {
    const { user } = await api<{ user: ApiUser }>('/api/auth/eu')
    bootUser = user
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) {
      setToken(null)
      bootExpired = true
    }
    bootUser = null
    if (e instanceof ApiError && e.status === 401) return
    throw e
  }
  const me = bootUser!
  const [staff, patients] = await Promise.allSettled([
    api<{ data: (Omit<ApiUser, 'email' | 'demo' | 'permissions'> & { email?: string })[] }>('/api/funcionarios'),
    fetchAllPages<ApiPatient>('/api/idosos', { active: 'true' }),
  ])
  const staffList = staff.status === 'fulfilled' ? staff.value.data.map((s) => toStaff(s)) : []
  if (!staffList.some((s) => s.id === me.id)) staffList.push(toStaff(me))
  else {
    const i = staffList.findIndex((s) => s.id === me.id)
    staffList[i] = toStaff(me)
  }
  setStaffDirectory(staffList)
  setPatientDirectory(patients.status === 'fulfilled' ? patients.value.map(toPatient) : [])
}
