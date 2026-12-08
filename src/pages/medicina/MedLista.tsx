import { Navigate } from 'react-router'
import { useCan } from '@/state/session'
import EquipeLista from '@/pages/equipe/EquipeLista'

export default function MedLista() {
  const can = useCan()
  if (can('equipe.visualizar')) return <EquipeLista />
  return <Navigate to={can('agenda.visualizar') ? '/medicina/consultas' : '/medicina/odontologia'} replace />
}
