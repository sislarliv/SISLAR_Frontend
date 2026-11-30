import { createContext, useContext, type Dispatch, type SetStateAction } from 'react'
import { Badge } from '@/components/ui'
import { KIND_LABEL, type Member, type MemberKind, type Presence } from '@/data/equipe'
import type { SislarTask } from '@/data/tarefas'

export interface EquipeCtx {
  members: Member[]
  setMembers: Dispatch<SetStateAction<Member[]>>
  presence: Presence[]
  setPresence: Dispatch<SetStateAction<Presence[]>>
  tasks: SislarTask[]
  setTasks: Dispatch<SetStateAction<SislarTask[]>>
}
export const EquipeContext = createContext<EquipeCtx | null>(null)
export const useEquipe = () => {
  const c = useContext(EquipeContext)
  if (!c) throw new Error('EquipeContext ausente')
  return c
}
/** Funcionário em azul-petróleo, voluntário em laranja e colaborador externo em turquesa. */
export const KindBadge = ({ kind }: { kind: MemberKind }) => <Badge tone={kind === 'funcionario' ? 'petrol' : kind === 'voluntario' ? 'orange' : 'teal'}>{KIND_LABEL[kind]}</Badge>
