import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { field, selectField, textField, options } from '@/components/ui/api-form'
import { specialtyField, collaborator, day, hour } from './shared'

export const shiftStatus = options('prevista', 'confirmada', 'cancelada')

export const shiftFields = [
  collaborator, specialtyField(false), field('local', 'Local', { required: true }), day, hour('horaInicio', 'Hora de início'), hour('horaFim', 'Hora de término'),
  selectField('situacao', 'Situação', shiftStatus.filter(([value]) => value !== 'cancelada'), true), textField('observacao', 'Observação'),
]

export const shiftCaption = (row: ApiRecord) => `${(row.colaborador as NamedApiRecord)?.nome ?? ''} · ${row.data} · ${row.horaInicio}–${row.horaFim}`
