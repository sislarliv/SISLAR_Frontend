import { CheckCircle2, CircleUserRound, Clock3 } from 'lucide-react'
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, useToast } from '@/components/ui'
import { TASK_STATUS, taskAssignee } from '@/data/tarefas'
import { useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useEquipe } from './shared'
import { nextStatus, nextStatusLabel, statusTone, TaskBadges, TaskTabs } from './task-shared'

export default function MinhasTarefas() {
  const { tasks, setTasks } = useEquipe()
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const assigneeId = user.profiles.includes('farmacia') ? 'rita' : user.profiles.includes('voluntario') ? 'joana' : 'carlos'
  const person = taskAssignee(assigneeId)!
  const mine = tasks.filter((task) => task.assigneeId === assigneeId && task.status !== 'done')
  const advance = (id: string) => {
    if (forceError) return toast.error('Não foi possível atualizar a tarefa.', 'O status não foi alterado. Tente novamente.')
    const task = tasks.find((item) => item.id === id)
    if (!task) return
    const next = nextStatus(task.status)
    if (!next) return
    const now = new Date().toISOString()
    setTasks((list) => list.map((item) => item.id === id ? {
      ...item,
      status: next,
      completedAt: next === 'done' ? now : undefined,
      history: [...item.history, { id: `${id}-h-${Date.now()}`, at: now, by: person.name, text: `Status alterado de ${TASK_STATUS[item.status]} para ${TASK_STATUS[next]}` }],
    } : item))
    toast.success(next === 'done' ? 'Tarefa concluída.' : 'Tarefa iniciada.')
  }
  return (
    <>
      <PageHeader title="Minhas tarefas" description={`Atividades atribuídas a ${person.name}.`} breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Tarefas', to: '/equipe/tarefas' }, { label: 'Minhas tarefas' }]}
        actions={<div className="flex items-center gap-3 rounded-full bg-surface px-3 py-2 shadow-1"><Avatar name={person.name} size="sm" /><span className="font-bold text-ink">{person.name}</span></div>} />
      <TaskTabs />
      {mine.length === 0 ? (
        <EmptyState icon={<CheckCircle2 />} title="Nenhuma tarefa por aqui" description="Você concluiu todas as tarefas atribuídas. Bom trabalho!" />
      ) : (
        <div className="space-y-3">
          {mine.map((task) => {
            const next = nextStatus(task.status)
            return (
              <Card key={task.id} className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2"><Badge tone={statusTone(task.status)}>{TASK_STATUS[task.status]}</Badge><TaskBadges task={task} /></div>
                  <p role="heading" aria-level={2} className="font-display text-lg font-bold text-ink">{task.title}</p>
                  <p className="mt-1 text-sm text-ink-3">Prazo: {new Date(task.due + 'T12:00:00').toLocaleDateString('pt-BR')}</p>
                </div>
                <div className="flex flex-col gap-2 sm:min-w-56">
                  {next && <Button size="lg" variant={next === 'done' ? 'success' : 'primary'} leftIcon={next === 'done' ? <CheckCircle2 className="size-5" /> : <Clock3 className="size-5" />} onClick={() => advance(task.id)}>{nextStatusLabel(task.status)}</Button>}
                  <Button to={`/equipe/tarefas/${task.id}`} variant="secondary">Ver detalhes</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <p className="mt-4 flex items-center gap-2 text-sm text-ink-3"><CircleUserRound className="size-4" />Visão demonstrativa do colaborador conforme o perfil selecionado.</p>
    </>
  )
}
