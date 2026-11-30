import { AlertTriangle, CalendarDays, CheckCircle2, Circle, Clock3, ListTodo } from 'lucide-react'
import { Avatar, Badge, Button, Tabs } from '@/components/ui'
import { TASK_PRIORITY, TASK_STATUS, isTaskOverdue, taskAssignee, type SislarTask, type TaskPriority, type TaskStatus } from '@/data/tarefas'

export const TASK_TABS = [
  { id: 'board', label: 'Quadro de tarefas', to: '/equipe/tarefas', end: true },
  { id: 'mine', label: 'Minhas tarefas', to: '/equipe/tarefas/minhas' },
  { id: 'late', label: 'Atrasadas', to: '/equipe/tarefas/atrasadas' },
]

export function TaskTabs() {
  return <Tabs label="Seções de tarefas" items={TASK_TABS} className="mb-5" />
}

export const priorityTone = (priority: TaskPriority) => priority === 'high' ? 'danger' : priority === 'medium' ? 'warn' : 'neutral'
export const statusTone = (status: TaskStatus) => status === 'done' ? 'ok' : status === 'doing' ? 'teal' : 'neutral'
export const statusIcon = (status: TaskStatus) => status === 'done' ? <CheckCircle2 /> : status === 'doing' ? <Clock3 /> : <Circle />

export function TaskBadges({ task }: { task: SislarTask }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Badge tone={priorityTone(task.priority)}>{TASK_PRIORITY[task.priority]}</Badge>
      {isTaskOverdue(task) && <Badge tone="danger" icon={<AlertTriangle />}>Atrasada</Badge>}
    </div>
  )
}

export function TaskPerson({ task }: { task: SislarTask }) {
  const person = taskAssignee(task.assigneeId)
  return person ? (
    <div className="flex min-w-0 items-center gap-2">
      <Avatar name={person.name} size="sm" />
      <div className="min-w-0">
        <p className="truncate text-sm font-bold text-ink">{person.name}</p>
        <p className="truncate text-xs text-ink-3">{person.role}</p>
      </div>
    </div>
  ) : null
}

export function TaskCard({ task }: { task: SislarTask }) {
  return (
    <Button to={`/equipe/tarefas/${task.id}`} variant="secondary" className="h-auto w-full flex-col items-stretch gap-4 p-4 text-left">
      <span className="flex items-start justify-between gap-3">
        <span className="font-display text-base font-bold text-ink">{task.title}</span>
        <span className="shrink-0 text-primary [&>svg]:size-5">{statusIcon(task.status)}</span>
      </span>
      <TaskBadges task={task} />
      <span className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
        <TaskPerson task={task} />
        <span className="flex items-center gap-1.5 text-sm font-semibold text-ink-2"><CalendarDays className="size-4" />{new Date(task.due + 'T12:00:00').toLocaleDateString('pt-BR')}</span>
      </span>
    </Button>
  )
}

export function NoTasksIcon() {
  return <ListTodo />
}

export const nextStatus = (status: TaskStatus): TaskStatus | null => status === 'todo' ? 'doing' : status === 'doing' ? 'done' : null
export const nextStatusLabel = (status: TaskStatus) => status === 'todo' ? `Iniciar tarefa` : status === 'doing' ? 'Concluir tarefa' : TASK_STATUS.done
