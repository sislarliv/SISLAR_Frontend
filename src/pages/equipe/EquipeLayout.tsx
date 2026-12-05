import { Outlet } from 'react-router'
import { Tabs } from '@/components/ui'
import { useCan } from '@/state/session'

const links = [
  { id: 'equipe', label: 'Colaboradores', to: '/equipe', end: true },
  { id: 'especialidades', label: 'Especialidades', to: '/equipe/especialidades' },
  { id: 'escalas', label: 'Escalas', to: '/equipe/escalas' },
  { id: 'presenca', label: 'Presenças', to: '/equipe/presenca' },
]

const taskLinks = [
  { id: 'tarefas', label: 'Tarefas', to: '/equipe/tarefas', end: true },
  { id: 'minhas', label: 'Minhas tarefas', to: '/equipe/tarefas/minhas' },
  { id: 'atrasadas', label: 'Atrasadas', to: '/equipe/tarefas/atrasadas' },
]

export default function EquipeLayout() {
  const can = useCan()
  const tabs = [
    ...(can('equipe.visualizar') ? links : []),
    ...(can('tarefas.visualizar') ? taskLinks : []),
  ]
  return <div className="space-y-5">{tabs.length > 0 && <Tabs label="Seções da equipe" items={tabs} />}<Outlet /></div>
}
