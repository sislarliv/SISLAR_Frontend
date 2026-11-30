import { createContext, useContext, type Dispatch, type SetStateAction } from 'react'
import { Badge } from '@/components/ui'
import { CONSULTA_LABEL, type Consulta, type ConsultaStatus } from '@/data/consultas'
import { type CycleRule, type OdontoRec } from '@/data/odonto'
import { BOND_LABEL, type Bond, type MedPro, type Need, type Shift } from '@/data/medicina'

export interface MedCtx {
  pros: MedPro[]
  setPros: Dispatch<SetStateAction<MedPro[]>>
  shifts: Shift[]
  setShifts: Dispatch<SetStateAction<Shift[]>>
  needs: Need[]
  setNeeds: Dispatch<SetStateAction<Need[]>>
  consultas: Consulta[]
  setConsultas: Dispatch<SetStateAction<Consulta[]>>
  odonto: OdontoRec[]
  setOdonto: Dispatch<SetStateAction<OdontoRec[]>>
  cycle: CycleRule
  setCycle: Dispatch<SetStateAction<CycleRule>>
}
export const MedContext = createContext<MedCtx | null>(null)
export const useMed = () => {
  const c = useContext(MedContext)
  if (!c) throw new Error('MedContext ausente')
  return c
}
export const BondBadge = ({ bond }: { bond: Bond }) => <Badge tone={bond === 'voluntario' ? 'orange' : bond === 'contratado' ? 'petrol' : 'neutral'}>{BOND_LABEL[bond]}</Badge>
export const ActiveBadge = ({ active }: { active: boolean }) => <Badge tone={active ? 'ok' : 'neutral'}>{active ? 'Ativo' : 'Inativo'}</Badge>
export const ConsultaBadge = ({ status }: { status: ConsultaStatus }) => <Badge tone={status === 'realizada' ? 'ok' : status === 'agendada' ? 'petrol' : 'neutral'}>{CONSULTA_LABEL[status]}</Badge>
