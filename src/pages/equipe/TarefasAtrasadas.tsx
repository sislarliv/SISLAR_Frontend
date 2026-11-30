import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, PageHeader } from '@/components/ui'
import { TASK_PRIORITY, isTaskOverdue, overdueDays, taskAssignee } from '@/data/tarefas'
import { useEquipe } from './shared'
import { priorityTone, TaskTabs } from './task-shared'

export default function TarefasAtrasadas() {
  const { tasks } = useEquipe()
  const overdue = tasks.filter((task) => isTaskOverdue(task)).sort((a, b) => a.due.localeCompare(b.due))
  return (
    <>
      <PageHeader title="Tarefas atrasadas" description="Priorize as atividades com maior tempo de atraso." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Tarefas', to: '/equipe/tarefas' }, { label: 'Atrasadas' }]} />
      <TaskTabs />
      {overdue.length === 0 ? (
        <EmptyState icon={<CheckCircle2 />} title="Nenhuma tarefa atrasada" description="Tudo em dia. A equipe está acompanhando os prazos." />
      ) : (
        <>
          <Card className="mb-5 border-danger/40 bg-danger-soft">
            <div className="flex items-center gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-surface text-danger-ink"><AlertTriangle className="size-6" /></span>
              <div><p className="font-display text-xl font-extrabold text-danger-ink">{overdue.length} tarefas atrasadas</p><p className="text-ink-2">Ordenadas do maior para o menor atraso.</p></div>
            </div>
          </Card>
          <ol className="space-y-3">
            {overdue.map((task) => {
              const person = taskAssignee(task.assigneeId)
              const days = overdueDays(task.due)
              return (
                <li key={task.id}>
                  <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap gap-2"><Badge tone="danger">{days} {days === 1 ? 'dia de atraso' : 'dias de atraso'}</Badge><Badge tone={priorityTone(task.priority)}>{TASK_PRIORITY[task.priority]}</Badge></div>
                      <p role="heading" aria-level={2} className="font-display text-lg font-bold text-ink">{task.title}</p>
                      <p className="mt-1 text-sm text-ink-3">Prazo: {new Date(task.due + 'T12:00:00').toLocaleDateString('pt-BR')}</p>
                    </div>
                    {person && <div className="flex items-center gap-2 sm:w-48"><Avatar name={person.name} size="sm" /><span className="font-semibold text-ink">{person.name}</span></div>}
                    <Button to={`/equipe/tarefas/${task.id}`} variant="secondary">Ver tarefa</Button>
                  </Card>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </>
  )
}
