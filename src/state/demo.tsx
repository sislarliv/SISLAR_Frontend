import { createContext, useContext, useState, type ReactNode } from 'react'

/** Controles da demonstração: permitem validar estados de erro e lentidão sem backend. */
interface DemoCtx {
  forceError: boolean
  setForceError: (v: boolean) => void
  slow: boolean
  setSlow: (v: boolean) => void
}
const C = createContext<DemoCtx>({ forceError: false, setForceError: () => {}, slow: false, setSlow: () => {} })
export function DemoProvider({ children }: { children: ReactNode }) {
  const [forceError, setForceError] = useState(false)
  const [slow, setSlow] = useState(false)
  return <C.Provider value={{ forceError, setForceError, slow, setSlow }}>{children}</C.Provider>
}
export const useDemo = () => useContext(C)
