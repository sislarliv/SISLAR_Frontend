import { Outlet } from 'react-router'
import { Tabs } from '@/components/ui'
import { Notice } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { read } from './shared'

const urls = [
  { id: 'planos', label: 'Planos', to: '/fisioterapia', end: true },
  { id: 'rotina', label: 'Rotina semanal', to: '/fisioterapia/rotina' },
  { id: 'numeros', label: 'Indicadores', to: '/fisioterapia/numeros' },
  { id: 'relatorio', label: 'Relatório de evolução', to: '/fisioterapia/relatorio' },
]

export default function FisioLayout() {
  const can = useCan()
  if (!can(read)) return <Notice error>Seu perfil não pode consultar fisioterapia.</Notice>
  return <div className="space-y-5"><Tabs label="Seções da fisioterapia" items={urls} /><Outlet /></div>
}
