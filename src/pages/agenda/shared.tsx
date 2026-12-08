import { Link } from 'react-router'
import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { displayInstant } from '@/lib/institution-time'
import { field, numberField, options } from '@/components/ui/api-form'
import { Value } from '@/components/ui/api-data'

export type Appointment = ApiRecord & {
  id: string; inicio: string; fim: string; duracaoMin: number; status: string
  tipo: NamedApiRecord & { categoria: string }; profissional: NamedApiRecord; idoso: NamedApiRecord | null
  planoFisioterapiaId: string | null
}

export const categories = options('consulta_medica', 'consulta_odontologica', 'fisioterapia', 'cuidado_pessoal', 'farmacia', 'avaliacao', 'outro')

export const duration = numberField('duracaoMin', 'Duração (minutos)', 5, 720)

export const clinicalCategories = ['consulta_medica', 'consulta_odontologica']

export function AppointmentRow({ entry, zone }: { entry: Appointment; zone: string }) {
  return <div className="flex flex-wrap items-center justify-between gap-2">
    <div><Link className="font-bold text-primary underline" to={`/agenda/${entry.id}?fuso=${encodeURIComponent(zone)}`}>{entry.tipo.nome} · {entry.idoso?.nome ?? 'Idoso'}</Link>
      <p className="text-sm">{displayInstant(entry.inicio, zone)} · {entry.profissional.nome} · <Value value={entry.status} /></p></div>
  </div>
}

export const typeField = field('tipoId', 'Tipo de atendimento', { source: '/tipos-atendimento', query: { ativo: true }, required: true })
