import { useState, useContext, useCallback, createContext, type ReactNode } from 'react'
import { useSession } from '@/state/session'

const Updates = createContext({ version: 0, reload: () => {} })

function SessionData({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((current) => current + 1), [])
  return <Updates.Provider value={{ version, reload }}>{children}</Updates.Provider>
}

export default function ApiQueryProvider({ children }: { children: ReactNode }) {
  const { user } = useSession()
  return <SessionData key={user?.id}>{children}</SessionData>
}

export const useApiQueryState = () => useContext(Updates)
