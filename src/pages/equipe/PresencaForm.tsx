import type { ApiRecord } from '@/lib/types'
import { today } from '@/lib/institution-time'
import { Form, field, selectField, textField, options } from '@/components/ui/api-form'
import { collaborator, day, hour, nestedId } from './shared'
import { shiftCaption } from './escala-fields'

export const presenceStatuses = options('presente', 'ausente')

export default function PresencaForm({ shift }: { shift?: ApiRecord }) {
  return <Form title="Registrar presença ou ausência" path="/presencas" fields={[
    ...(shift ? [] : [collaborator, day, field('escalaId', 'Plantão vinculado', { source: '/escalas', optionLabel: shiftCaption })]),
    selectField('situacao', 'Situação', presenceStatuses, true), hour('horaEntrada', 'Entrada', false), hour('horaSaida', 'Saída', false),
    field('atividade', 'Atividade'), textField('justificativa', 'Justificativa'),
  ]} initial={{ data: today(), situacao: 'presente' }} transform={(body) => ({
    ...body, ...(shift && { escalaId: shift.id, colaboradorId: nestedId(shift, 'colaborador'), data: shift.data }),
    ...(body.situacao === 'ausente' && { horaEntrada: null, horaSaida: null }),
  })} />
}
