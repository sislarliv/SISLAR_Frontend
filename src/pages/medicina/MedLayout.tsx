import { useMemo, useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { Tabs } from '@/components/ui'
import { buildSeedConsultas } from '@/data/consultas'
import { DEFAULT_CYCLE, buildSeedOdonto } from '@/data/odonto'
import { SEED_NEEDS, SEED_PROS, buildSeedShifts } from '@/data/medicina'
import { MedContext } from './shared'

const TABS = [
  { id: 'pros', label: 'Profissionais', to: '/medicina', end: true },
  { id: 'escala', label: 'Escala de atendimento', to: '/medicina/escala' },
  { id: 'consultas', label: 'Consultas médicas', to: '/medicina/consultas' },
  { id: 'odonto', label: 'Odontologia', to: '/medicina/odontologia' },
  { id: 'relatorio', label: 'Relatório', to: '/medicina/relatorio' },
]

export default function MedLayout() {
  const [pros, setPros] = useState(SEED_PROS)
  const [shifts, setShifts] = useState(() => buildSeedShifts())
  const [needs, setNeeds] = useState(SEED_NEEDS)
  const [consultas, setConsultas] = useState(() => buildSeedConsultas())
  const [odonto, setOdonto] = useState(() => buildSeedOdonto())
  const [cycle, setCycle] = useState(DEFAULT_CYCLE)
  const value = useMemo(() => ({ pros, setPros, shifts, setShifts, needs, setNeeds, consultas, setConsultas, odonto, setOdonto, cycle, setCycle }), [pros, shifts, needs, consultas, odonto, cycle])
  const { pathname } = useLocation()
  const showTabs = TABS.some((t) => t.to === pathname.replace(/\/$/, ''))
  return (
    <MedContext.Provider value={value}>
      <div className="min-w-0">
        {showTabs && <Tabs label="Seções de medicina e odontologia" items={TABS} className="mb-5" />}
        <Outlet />
      </div>
    </MedContext.Provider>
  )
}
