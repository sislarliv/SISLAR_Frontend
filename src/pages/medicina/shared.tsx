import { dateField, numberField, selectField, textField, options } from '@/components/ui/api-form'
import { workerField } from '@/pages/equipe/shared'
import { personField } from '@/pages/idosos/fields'

export const clinical = 'atendimento-clinico.visualizar'

export const create = 'atendimento-clinico.criar'

export const edit = 'atendimento-clinico.editar'

export const admin = 'atendimento-clinico.administrar'

export const resident = { ...personField, required: false }

export const range = [dateField('inicio', 'Data inicial'), dateField('fim', 'Data final')]

export const area = [['medica', 'Médica'], ['odontologica', 'Odontológica']] as const

export const dentalPath = '/odontologia/acompanhamentos'

export const dentalStatuses = options('em_tratamento', 'em_acompanhamento', 'concluido', 'suspenso')

export const dentalFields = [
  workerField('responsavelId', 'Responsável', false), textField('plano', 'Plano de acompanhamento', true), numberField('periodicidadeDias', 'Periodicidade (dias)', 7, 730, true),
  dateField('proximaAvaliacao', 'Próxima avaliação'), selectField('situacao', 'Situação', dentalStatuses, true), textField('observacoes', 'Observações'),
]
