import { Outlet } from 'react-router'
import { Tabs } from '@/components/ui'
import { useCan } from '@/state/session'

export default function MedLayout() {
  const can = useCan()
  return <div className="space-y-5">
    <Tabs label="Seções de medicina e odontologia" items={[
      ...(can('equipe.visualizar') ? [{ id: 'pros', label: 'Profissionais', to: '/medicina', end: true }] : []),
      { id: 'escala', label: 'Escalas', to: '/medicina/escala' },
      ...(can('agenda.visualizar') ? [{ id: 'consultas', label: 'Consultas', to: '/medicina/consultas' }] : []),
      { id: 'odonto', label: 'Odontologia', to: '/medicina/odontologia' },
      { id: 'externos', label: 'Tratamentos externos', to: '/medicina/tratamentos-externos' },
      { id: 'relatorio', label: 'Relatório', to: '/medicina/relatorio' },
    ]} />
    <Outlet />
  </div>
}
