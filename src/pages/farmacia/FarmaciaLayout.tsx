import { Outlet } from 'react-router'
import { PageHeader, Tabs, type TabItem } from '@/components/ui'
import { useCan } from '@/state/session'
import type { Permission } from '@/lib/permissions'

export default function FarmaciaLayout() {
  const can = useCan()
  const any = (...p: Permission[]) => p.some((x) => can(x))
  const tabs: (TabItem & { show: boolean })[] = [
    { id: 'visao', label: 'Visão geral', to: '/farmacia', end: true, show: true },
    { id: 'adm', label: 'Administração do dia', to: 'administracao', show: any('farmacia.administrar', 'farmacia.prescrever', 'farmacia.dispensar') },
    { id: 'rx', label: 'Prescrições', to: 'prescricoes', show: any('farmacia.prescrever', 'farmacia.administrar', 'farmacia.dispensar') },
    { id: 'med', label: 'Medicamentos', to: 'medicamentos', show: true },
    { id: 'disp', label: 'Dispensações', to: 'dispensacoes', show: any('farmacia.dispensar', 'estoque.movimentar', 'estoque.manage', 'farmacia.prescrever') },
  ]
  const items = tabs.filter((t) => t.show).map(({ show, ...t }) => (void show, t))
  return (
    <div className="min-w-0 space-y-5">
      <PageHeader title="Farmácia" description="Medicação do dia, prescrições, catálogo de medicamentos e dispensações. Registros demonstrativos, sem checagem clínica automática." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Farmácia' }]} />
      <Tabs items={items} label="Seções da farmácia" />
      <Outlet />
    </div>
  )
}
