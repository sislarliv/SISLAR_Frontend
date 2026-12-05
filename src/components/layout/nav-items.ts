import { Home, UserCog, FolderHeart, ClipboardList, BookOpenCheck, Users, Pill, Package, Thermometer, CalendarDays, CalendarHeart, Activity, Stethoscope, UsersRound, DoorOpen, Siren, ChartNoAxesCombined, FileBarChart, DatabaseZap, Settings, type LucideIcon } from 'lucide-react'
import type { Permission } from '@/lib/permissions'
import { PLATFORM_MODULES } from '@/data/modules'

export interface NavItem {
  id: string
  label: string
  to: string
  icon: LucideIcon
  perm?: Permission
  /** Visível se o perfil tiver qualquer uma destas permissões (alternativa a `perm`) */
  anyOf?: Permission[]
  end?: boolean
}

const ICONS: Record<string, LucideIcon> = { Users, Pill, Package, Thermometer, CalendarDays, Activity, Stethoscope, UsersRound, DoorOpen, Siren, ChartNoAxesCombined, FileBarChart, DatabaseZap }

export const CORE_NAV: NavItem[] = [
  { id: 'inicio', label: 'Início', to: '/', icon: Home, end: true },
  { id: 'prontuarios', label: 'Prontuários', to: '/prontuarios', icon: FolderHeart, perm: 'prontuario.view' },
  { id: 'pae', label: 'PAE', to: '/pae', icon: ClipboardList, perm: 'pae.view' },
  { id: 'pop', label: 'POP', to: '/pop', icon: BookOpenCheck, perm: 'pop.view' },
  { id: 'eventos', label: 'Eventos', to: '/eventos', icon: CalendarHeart, perm: 'evento.view' },
  { id: 'usuarios', label: 'Usuários', to: '/usuarios', icon: UserCog, perm: 'usuarios.manage' },
  { id: 'configuracoes', label: 'Configurações', to: '/configuracoes', icon: Settings, anyOf: ['dados.import', 'usuarios.manage'] },
]

/** Medicamentos, estoque e temperatura (E04, E05, E06) e importação de dados (E15, parcial). */
export const SUPPLY_NAV: NavItem[] = [
  { id: 'farmacia', label: 'Farmácia', to: '/farmacia', icon: Pill, perm: 'modulo.farmacia' },
  { id: 'estoque', label: 'Estoque', to: '/estoque', icon: Package, perm: 'modulo.estoque' },
  { id: 'temperatura', label: 'Temperatura', to: '/temperatura', icon: Thermometer, perm: 'modulo.temperatura' },
]
const SUPPLY_IDS = new Set(['farmacia', 'estoque', 'temperatura', 'migracao'])
const GROUP_ACCESS: Record<string, Permission[]> = {
  agenda: ['modulo.agenda', 'agenda.visualizar'],
  funcionarios: ['equipe.visualizar', 'tarefas.visualizar'],
  medicina: ['atendimento-clinico.visualizar'],
  fisioterapia: ['fisioterapia.visualizar'],
}

export const MODULE_NAV: NavItem[] = PLATFORM_MODULES.filter((m) => !SUPPLY_IDS.has(m.id)).map((m) => ({
  id: m.id,
  label: m.label,
  to: m.id === 'agenda' ? '/agenda' : m.id === 'fisioterapia' ? '/fisioterapia' : m.id === 'medicina' ? '/medicina' : m.id === 'funcionarios' ? '/equipe' : `/modulos/${m.id}`,
  icon: ICONS[m.icon] ?? Users,
  ...(GROUP_ACCESS[m.id] ? { anyOf: GROUP_ACCESS[m.id] } : { perm: `modulo.${m.id}` as Permission }),
}))
