import { Outlet } from 'react-router'
import { ArrowLeftRight, ClipboardCheck, LayoutDashboard, Package, ShoppingCart } from 'lucide-react'
import { PageHeader, Tabs, type TabItem } from '@/components/ui'

const TABS: TabItem[] = [
  { id: 'visao', label: 'Visão geral', to: '/estoque', end: true, icon: <LayoutDashboard /> },
  { id: 'itens', label: 'Itens', to: '/estoque/itens', icon: <Package /> },
  { id: 'movimentacoes', label: 'Movimentações', to: '/estoque/movimentacoes', icon: <ArrowLeftRight /> },
  { id: 'inventario', label: 'Inventário', to: '/estoque/inventario', icon: <ClipboardCheck /> },
  { id: 'reposicao', label: 'Reposição', to: '/estoque/reposicao', icon: <ShoppingCart /> },
]

export default function EstoqueLayout() {
  return (
    <div className="min-w-0">
      <PageHeader title="Estoque e almoxarifado" description="Saldos por lote, validade, movimentações, contagens e reposição. Dados da API do SISLAR." />
      <Tabs items={TABS} label="Seções do estoque" className="mb-5" />
      <Outlet />
    </div>
  )
}
