import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { field, dateField, numberField, selectField, options } from '@/components/ui/api-form'

export const workerField = (name = 'profissionalId', title = 'Profissional', required = true) => field(name, title, { source: '/colaboradores', query: { status: 'ativo' }, required })

export const specialtyField = (required = true) => field('especialidadeId', 'Especialidade', { source: '/especialidades', query: { ativo: true }, required })

export const workerKinds = options('funcionario', 'voluntario', 'externo')

export const workerStatus = options('ativo', 'inativo')

export const name = field('nome', 'Nome', { required: true })

export const workerFields = [
  name, selectField('vinculo', 'Vínculo', workerKinds, true), field('cargo', 'Cargo'), field('setor', 'Setor'),
  specialtyField(false), field('registroProfissional', 'Registro profissional'), field('email', 'E-mail', { type: 'email' }),
  field('telefone', 'Telefone'), field('usuarioId', 'ID público da conta vinculada'),
]

export const collaborator = workerField('colaboradorId', 'Colaborador')

export const day = dateField('data', 'Data', true)

export const hour = (key: string, title: string, required = true) => field(key, title, { type: 'time', required })

export const dateRange = [dateField('inicio', 'Data inicial'), dateField('fim', 'Data final')]

export const weekFields = [
  numberField('diaSemana', 'Dia da semana (1 segunda a 7 domingo)', 1, 7, true),
  hour('horaInicio', 'Início'), field('horaFim', 'Fim (HH:MM, aceita 24:00)', { required: true }),
]

export const nestedId = (row: ApiRecord, key: string) => (row[key] as NamedApiRecord | null)?.id
