import { useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import { buildSeedAppointments, SEED_TYPES } from '@/data/agenda'
import { AgendaContext } from './shared'

/** Estado em memória da agenda, compartilhado entre Agenda e Fisioterapia. */
export default function AgendaData() {
  const [appts, setAppts] = useState(() => buildSeedAppointments())
  const [types, setTypes] = useState(SEED_TYPES)
  const value = useMemo(() => ({ appts, setAppts, types, setTypes }), [appts, types])
  return (
    <AgendaContext.Provider value={value}>
      <Outlet />
    </AgendaContext.Provider>
  )
}
