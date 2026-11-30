import { CalendarCheck, CalendarDays, CheckCircle2, Clock3, UserRound } from 'lucide-react'
import { useNavigate, useParams } from 'react-router'
import { Avatar, Badge, Button, Card, KeyValue, PageHeader, SectionTitle, Timeline, TimelineItem, useToast } from '@/components/ui'
import { TASK_PRIORITY, TASK_STATUS, taskAssignee } from '@/data/tarefas'
import { useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useEquipe } from './shared'
import { nextStatus, nextStatusLabel, priorityTone, statusIcon, statusTone, TaskBadges } from './task-shared'

const stamp = (value: string) => new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export default function TarefaDetalhe() {
  const { taskId } = useParams()
  const { tasks, setTasks } = useEquipe()
  const user = useUser()
  const nav = useNavigate()
  const toast = useToast()
  const { forceError } = useDemo()
  const task = tasks.find((item) => item.id === taskId)
  if (!task) {
    return <Card><SectionTitle title="Tarefa não encontrada" description="Esta tarefa não existe nesta sessão." action={<Button to="/equipe/tarefas">Voltar às tarefas</Button>} /></Card>
  }
  const person = taskAssignee(task.assigneeId)
  const next = nextStatus(task.status)
  const advance = () => {
    if (!next) return
    if (forceError) return toast.error('Não foi possível atualizar a tarefa.', 'O status não foi alterado. Tente novamente.')
    const now = new Date().toISOString()
    setTasks((list) => list.map((item) => item.id === task.id ? {
      ...item,
      status: next,
      completedAt: next === 'done' ? now : undefined,
      history: [...item.history, { id: `${item.id}-h-${Date.now()}`, at: now, by: user.name, text: `Status alterado de ${TASK_STATUS[item.status]} para ${TASK_STATUS[next]}` }],
    } : item))
    toast.success(next === 'done' ? 'Tarefa concluída.' : 'Tarefa iniciada.', next === 'done' ? 'A data de conclusão foi registrada automaticamente.' : undefined)
  }
  return (
    <>
      <PageHeader title={task.title} description="Detalhes e histórico da tarefa." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Tarefas', to: '/equipe/tarefas' }, { label: task.title }]}
        actions={<><Button variant="secondary" onClick={() => nav(-1)}>Voltar</Button>{next && <Button variant={next === 'done' ? 'success' : 'primary'} onClick={advance} leftIcon={next === 'done' ? <CheckCircle2 className="size-5" /> : <Clock3 className="size-5" />}>{nextStatusLabel(task.status)}</Button>}</>} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.55fr)]">
        <div className="space-y-5">
          <Card pad="lg">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <Badge tone={statusTone(task.status)} icon={statusIcon(task.status)}>{TASK_STATUS[task.status]}</Badge>
              <TaskBadges task={task} />
            </div>
            <p className="mb-6 text-lg leading-relaxed text-ink-2">{task.description}</p>
            <KeyValue cols={2} items={[
              { label: 'Responsável', value: person ? <span className="inline-flex items-center gap-2"><Avatar name={person.name} size="sm" />{person.name}</span> : 'Não identificado' },
              { label: 'Vínculo', value: person?.kind === 'voluntario' ? 'Voluntário' : 'Funcionário' },
              { label: 'Prazo', value: new Date(task.due + 'T12:00:00').toLocaleDateString('pt-BR') },
              { label: 'Prioridade', value: <Badge tone={priorityTone(task.priority)}>{TASK_PRIORITY[task.priority]}</Badge> },
              { label: 'Criada em', value: stamp(task.createdAt) },
              { label: 'Concluída em', value: task.completedAt ? stamp(task.completedAt) : 'Ainda não concluída' },
            ]} />
          </Card>
          {task.completedAt && <Card className="border-ok/40 bg-ok-soft"><div className="flex items-start gap-3"><CalendarCheck className="size-6 shrink-0 text-ok-ink" /><div><p className="font-bold text-ok-ink">Tarefa concluída</p><p className="text-ink-2">Conclusão registrada automaticamente em {stamp(task.completedAt)}.</p></div></div></Card>}
        </div>
        <Card>
          <SectionTitle title="Histórico da tarefa" description="Auditoria de todas as mudanças de status." icon={<Clock3 />} />
          <Timeline className="mt-4">
            {[...task.history].reverse().map((item, index, list) => (
              <TimelineItem key={item.id} icon={index === list.length - 1 ? <UserRound /> : <CalendarDays />} tone={index === 0 ? 'teal' : 'petrol'} time={stamp(item.at)} title={item.text} meta={`Alterado por ${item.by}`} last={index === list.length - 1} />
            ))}
          </Timeline>
        </Card>
      </div>
    </>
  )
}
