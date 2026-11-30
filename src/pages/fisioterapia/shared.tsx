import { createContext, useContext, type Dispatch, type SetStateAction } from 'react'
import { Badge } from '@/components/ui'
import type { PhysioPlan } from '@/data/fisioterapia'

export interface FisioCtx {
  plans: PhysioPlan[]
  setPlans: Dispatch<SetStateAction<PhysioPlan[]>>
}
export const FisioContext = createContext<FisioCtx | null>(null)
export const useFisio = () => {
  const c = useContext(FisioContext)
  if (!c) throw new Error('FisioContext ausente')
  return c
}

export const PlanStatus = ({ closed }: { closed: boolean }) => <Badge tone={closed ? 'neutral' : 'ok'}>{closed ? 'Encerrado' : 'Ativo'}</Badge>
