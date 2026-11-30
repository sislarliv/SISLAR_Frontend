import { useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import { buildSeedMembers, buildSeedPresence } from '@/data/equipe'
import { buildSeedTasks } from '@/data/tarefas'
import { EquipeContext } from './shared'

export default function EquipeLayout() {
  const [members, setMembers] = useState(() => buildSeedMembers())
  const [presence, setPresence] = useState(() => buildSeedPresence(buildSeedMembers()))
  const [tasks, setTasks] = useState(() => buildSeedTasks())
  const value = useMemo(() => ({ members, setMembers, presence, setPresence, tasks, setTasks }), [members, presence, tasks])
  return (
    <EquipeContext.Provider value={value}>
      <div className="min-w-0"><Outlet /></div>
    </EquipeContext.Provider>
  )
}
