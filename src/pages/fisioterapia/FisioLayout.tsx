import { useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Tabs } from '@/components/ui'
import { buildSeedPlans } from '@/data/fisioterapia'
import { FisioContext } from './shared'

const TABS = [
  { id: 'planos', label: 'Planos', to: '/fisioterapia', end: true },
  { id: 'rotina', label: 'Rotina semanal', to: '/fisioterapia/rotina' },
  { id: 'numeros', label: 'Em números', to: '/fisioterapia/numeros' },
  { id: 'relatorio', label: 'Relatório de evolução', to: '/fisioterapia/relatorio' },
]

export default function FisioLayout() {
  const [plans, setPlans] = useState(() => buildSeedPlans())
  const value = useMemo(() => ({ plans, setPlans }), [plans])
  const { pathname } = useLocation()
  const showTabs = TABS.some((t) => t.to === pathname.replace(/\/$/, ''))
  return (
    <FisioContext.Provider value={value}>
      <div className="min-w-0">
        {showTabs && <Tabs label="Seções da fisioterapia" items={TABS} className="mb-5" />}
        <Outlet />
      </div>
    </FisioContext.Provider>
  )
}
