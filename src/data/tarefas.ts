import { addDays, dateKey } from './agenda'

export type TaskStatus = 'todo' | 'doing' | 'done'
export type TaskPriority = 'high' | 'medium' | 'low'

export const TASK_STATUS: Record<TaskStatus, string> = {
  todo: 'A fazer',
  doing: 'Em andamento',
  done: 'Concluída',
}

export const TASK_PRIORITY: Record<TaskPriority, string> = {
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
}

export interface TaskAssignee {
  id: string
  name: string
  role: string
  kind: 'funcionario' | 'voluntario'
}

export interface TaskHistory {
  id: string
  at: string
  by: string
  text: string
}

export interface SislarTask {
  id: string
  title: string
  description: string
  assigneeId: string
  due: string
  priority: TaskPriority
  status: TaskStatus
  createdAt: string
  completedAt?: string
  history: TaskHistory[]
}

export const TASK_ASSIGNEES: TaskAssignee[] = [
  { id: 'carlos', name: 'Carlos Eduardo', role: 'Enfermeiro', kind: 'funcionario' },
  { id: 'rita', name: 'Rita de Cássia', role: 'Farmacêutica', kind: 'funcionario' },
  { id: 'joana', name: 'Joana Martins', role: 'Cabeleireira', kind: 'voluntario' },
  { id: 'ana', name: 'Ana Beatriz Lima', role: 'Fisioterapeuta', kind: 'funcionario' },
  { id: 'mariana', name: 'Mariana Vieira', role: 'Enfermeira', kind: 'funcionario' },
]

export const newTaskId = () => `tar-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

export function buildSeedTasks(today = new Date()): SislarTask[] {
  const due = (days: number) => dateKey(addDays(today, days))
  const created = addDays(today, -9).toISOString()
  const rows: Array<[string, string, string, number, TaskPriority, TaskStatus]> = [
    ['Organizar estoque de fraldas', 'Conferir tamanhos, validade e separar os pacotes por setor.', 'rita', -5, 'high', 'todo'],
    ['Conferir materiais de limpeza', 'Verificar o consumo da semana e sinalizar itens abaixo do mínimo.', 'carlos', -3, 'medium', 'doing'],
    ['Preparar sala para o evento de sábado', 'Organizar cadeiras, mesa de apoio e materiais da atividade.', 'joana', -1, 'high', 'todo'],
    ['Atualizar quadro de medicações', 'Revisar as alterações recentes com a equipe de enfermagem.', 'carlos', 1, 'high', 'doing'],
    ['Separar kits de higiene', 'Montar os kits individuais para a próxima semana.', 'rita', 2, 'medium', 'todo'],
    ['Confirmar transporte da consulta', 'Ligar para o prestador e confirmar o horário de saída.', 'mariana', 2, 'high', 'todo'],
    ['Revisar lista de aniversariantes', 'Validar datas e enviar a lista para a equipe de convivência.', 'joana', 3, 'low', 'doing'],
    ['Conferir equipamentos da fisioterapia', 'Testar faixas, pesos e barras de apoio.', 'ana', 4, 'medium', 'todo'],
    ['Solicitar reposição de luvas', 'Preparar a solicitação mensal para o almoxarifado.', 'carlos', 5, 'medium', 'todo'],
    ['Organizar prontuários para auditoria', 'Separar os prontuários solicitados pela coordenação.', 'mariana', 6, 'high', 'doing'],
    ['Planejar atividade de leitura', 'Selecionar textos curtos para o encontro da próxima semana.', 'joana', 7, 'low', 'todo'],
    ['Revisar escala do fim de semana', 'Confirmar trocas e comunicar a equipe.', 'carlos', 8, 'medium', 'todo'],
    ['Etiquetar novas caixas do estoque', 'Identificar lote e data de entrada.', 'rita', -4, 'low', 'done'],
    ['Preparar relatório de fisioterapia', 'Consolidar os atendimentos da semana.', 'ana', -2, 'medium', 'done'],
    ['Confirmar presença dos voluntários', 'Enviar mensagem para os voluntários da atividade.', 'joana', 0, 'low', 'done'],
  ]
  return rows.map(([title, description, assigneeId, days, priority, status], index) => {
    const completedAt = status === 'done' ? addDays(today, Math.min(days, -1)).toISOString() : undefined
    return {
      id: `tar-${index + 1}`,
      title,
      description,
      assigneeId,
      due: due(days),
      priority,
      status,
      createdAt: created,
      completedAt,
      history: [
        { id: `th-${index + 1}-1`, at: created, by: 'Marta Oliveira Lima', text: 'Tarefa criada' },
        ...(status !== 'todo'
          ? [{ id: `th-${index + 1}-2`, at: completedAt ?? addDays(today, -1).toISOString(), by: TASK_ASSIGNEES.find((a) => a.id === assigneeId)?.name ?? 'Equipe', text: `Status alterado para ${TASK_STATUS[status]}` }]
          : []),
      ],
    }
  })
}

export const taskAssignee = (id: string) => TASK_ASSIGNEES.find((a) => a.id === id)
export const isTaskOverdue = (task: SislarTask, today = dateKey(new Date())) => task.status !== 'done' && task.due < today
export const overdueDays = (due: string, now = new Date()) =>
  Math.max(0, Math.floor((new Date(dateKey(now) + 'T12:00:00').getTime() - new Date(due + 'T12:00:00').getTime()) / 86_400_000))
