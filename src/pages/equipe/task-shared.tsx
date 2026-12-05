import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { field, instantField, selectField, textField, options } from '@/components/ui/api-form'
import { workerField } from './shared'

const responsible = workerField('responsavelId', 'Responsável')

export const taskStatus = options('pendente', 'em_andamento', 'concluida', 'cancelada')

export const priorities = options('baixa', 'media', 'alta', 'urgente')

export const taskFields = [field('titulo', 'Título', { required: true }), textField('descricao', 'Descrição'), responsible, instantField('prazo', 'Prazo no fuso da instituição', true), selectField('prioridade', 'Prioridade', priorities, true)]

export type Task = ApiRecord & { id: string; titulo: string; prazo: string; status: string; atrasada: boolean; criadoPor: NamedApiRecord | null }
