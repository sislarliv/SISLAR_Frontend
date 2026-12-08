import { Outlet } from 'react-router'
import { Tabs } from '@/components/ui'
import { useCan } from '@/state/session'

export default function AgendaLayout() {
  const can = useCan()
  return <div className="space-y-5"><Tabs label="Seções da agenda" items={[
    ...(can('agenda.visualizar') ? [
      { id: 'geral', label: 'Agenda geral', to: '/agenda', end: true },
      { id: 'farm', label: 'Farmácia', to: '/agenda/farmacia' },
      { id: 'cuid', label: 'Cuidados pessoais', to: '/agenda/cuidados' },
    ] : []),
    { id: 'minha', label: 'Minha agenda', to: '/agenda/minha' },
    { id: 'lemb', label: 'Lembretes', to: '/agenda/lembretes' },
    ...(can('agenda.administrar') ? [{ id: 'tipos', label: 'Tipos de atendimento', to: '/agenda/tipos' }] : []),
  ]} /><Outlet /></div>
}
