import { Link } from 'react-router'
import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { displayInstant } from '@/lib/institution-time'
import { dateField, numberField, selectField, textField, options } from '@/components/ui/api-form'
import { Value } from '@/components/ui/api-data'
import type { Appointment } from '@/pages/agenda/shared'
import { workerField } from '@/pages/equipe/shared'
import { personField } from '@/pages/idosos/fields'

export const read = 'fisioterapia.visualizar'

export const create = 'fisioterapia.criar'

export const edit = 'fisioterapia.editar'

export const admin = 'fisioterapia.administrar'

export const base = '/fisioterapia/planos'

export const planStates = options('ativo', 'suspenso', 'concluido', 'cancelado')

export const frequency = (required = false) => numberField('frequenciaSemanal', 'Frequência semanal', 1, 14, required)

export const notes = textField('observacoes', 'Observações')

export const planFields = [
  workerField('responsavelId', 'Fisioterapeuta responsável'), textField('objetivo', 'Objetivo do plano', true),
  dateField('dataInicio', 'Início do plano', true), dateField('dataFim', 'Fim do plano'), frequency(true),
  selectField('situacao', 'Situação', planStates, true), notes,
]

export const resident = { ...personField, required: false }

export const period = [dateField('inicio', 'Data inicial'), dateField('fim', 'Data final')]

export function sessionField(sessions: Appointment[], required = false) {
  return selectField('agendamentoId', 'Sessão do plano', sessions.map((row) => [row.id, `${displayInstant(row.inicio)} · ${row.profissional.nome}`]), required)
}

const executionStates = options('realizada', 'parcial', 'nao_realizada')

export const executionStatus = selectField('status', 'Resultado da atividade', executionStates, true)

export function PlanLink({ row }: { row: ApiRecord }) {
  return <Link className="text-primary underline" to={`/fisioterapia/${row.id}`}>{(row.idoso as NamedApiRecord)?.nome ?? 'Plano'} · {String(row.objetivo)} · <Value value={row.situacao} /></Link>
}
