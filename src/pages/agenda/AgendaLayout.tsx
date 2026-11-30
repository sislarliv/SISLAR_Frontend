import { Outlet } from 'react-router'
import { Tabs } from '@/components/ui'

export default function AgendaLayout() {
  return (
      <div className="min-w-0 space-y-5">
        <Tabs
          label="Seções da agenda"
          items={[
            { id: 'geral', label: 'Agenda', to: '/agenda', end: true },
            { id: 'minha', label: 'Minha agenda', to: '/agenda/minha' },
            { id: 'farm', label: 'Farmácia', to: '/agenda/farmacia' },
            { id: 'cuid', label: 'Cuidados pessoais', to: '/agenda/cuidados' },
            { id: 'lemb', label: 'Lembretes', to: '/agenda/lembretes' },
            { id: 'tipos', label: 'Tipos de atendimento', to: '/agenda/tipos' },
          ]}
        />
        <Outlet />
      </div>
  )
}
