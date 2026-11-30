import { useMemo, useState } from 'react'
import { AlertTriangle, Plus, SearchX } from 'lucide-react'
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, SegmentedControl, SelectInput, SkeletonList } from '@/components/ui'
import { dateKey } from '@/data/agenda'
import { TASK_ASSIGNEES, TASK_PRIORITY, TASK_STATUS, isTaskOverdue, type TaskPriority, type TaskStatus } from '@/data/tarefas'
import { useLoadState } from '@/hooks/useLoadState'
import { useEquipe } from './shared'
import { NoTasksIcon, TaskBadges, TaskCard, TaskPerson, TaskTabs } from './task-shared'

type View = 'board' | 'list'
const columns: TaskStatus[] = ['todo', 'doing', 'done']

export default function TarefasQuadro() {
  const { tasks } = useEquipe()
  const { status: load, retry } = useLoadState('equipe:tarefas')
  const [view, setView] = useState<View>('board')
  const [responsible, setResponsible] = useState('')
  const [priority, setPriority] = useState('')
  const [taskStatus, setTaskStatus] = useState('')
  const [due, setDue] = useState('')
  const open = tasks.filter((task) => task.status !== 'done')
  const overdue = open.filter((task) => isTaskOverdue(task))
  const filtered = useMemo(() => tasks.filter((task) =>
    (!responsible || task.assigneeId === responsible) &&
    (!priority || task.priority === priority) &&
    (!taskStatus || task.status === taskStatus) &&
    (!due || task.due === due)
  ), [tasks, responsible, priority, taskStatus, due])
  const clear = () => { setResponsible(''); setPriority(''); setTaskStatus(''); setDue('') }
  const newButton = <Button to="/equipe/tarefas/nova" leftIcon={<Plus className="size-5" />}>Nova tarefa</Button>

  return (
    <>
      <PageHeader title="Tarefas" description={`${open.length} abertas · ${overdue.length} atrasadas`} breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Equipe', to: '/equipe' }, { label: 'Tarefas' }]}
        actions={<><SegmentedControl value={view} onChange={setView} label="Modo de visualização" options={[{ value: 'board', label: 'Quadro' }, { value: 'list', label: 'Lista' }]} />{newButton}</>} />
      <TaskTabs />
      <Button to="/equipe/tarefas/atrasadas" variant="danger" className="mb-5 w-full justify-between p-4 sm:w-auto" leftIcon={<AlertTriangle className="size-5" />}>
        {overdue.length} tarefas atrasadas <span className="font-medium">Ver lista</span>
      </Button>
      <Card as="section" className="mb-5" aria-label="Filtros">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SelectInput label="Responsável" value={responsible} onChange={(e) => setResponsible(e.target.value)} placeholder="Todos" options={TASK_ASSIGNEES.map((a) => ({ value: a.id, label: a.name }))} />
          <SelectInput label="Prioridade" value={priority} onChange={(e) => setPriority(e.target.value)} placeholder="Todas" options={(Object.keys(TASK_PRIORITY) as TaskPriority[]).map((p) => ({ value: p, label: TASK_PRIORITY[p] }))} />
          <SelectInput label="Status" value={taskStatus} onChange={(e) => setTaskStatus(e.target.value)} placeholder="Todos" options={(Object.keys(TASK_STATUS) as TaskStatus[]).map((s) => ({ value: s, label: TASK_STATUS[s] }))} />
          <SelectInput label="Prazo" value={due} onChange={(e) => setDue(e.target.value)} placeholder="Todos" options={[
            { value: dateKey(new Date()), label: 'Hoje' },
            ...[...new Set(tasks.map((task) => task.due))].sort().filter((d) => d !== dateKey(new Date())).map((d) => ({ value: d, label: new Date(d + 'T12:00:00').toLocaleDateString('pt-BR') })),
          ]} />
        </div>
      </Card>
      {load === 'loading' ? <SkeletonList count={6} /> : load === 'error' ? <ErrorState onRetry={retry} /> : tasks.length === 0 ? (
        <EmptyState icon={<NoTasksIcon />} title="Nenhuma tarefa por aqui" description="Crie uma tarefa para começar a organizar o trabalho da equipe." action={newButton} />
      ) : filtered.length === 0 ? (
        <EmptyState icon={<SearchX />} title="Nenhum resultado para os filtros" description="Tente combinar outros filtros ou volte a visualizar todas as tarefas." action={<Button variant="secondary" onClick={clear}>Limpar filtros</Button>} />
      ) : view === 'board' ? (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          {columns.map((column) => {
            const list = filtered.filter((task) => task.status === column)
            return (
              <section key={column} aria-labelledby={`task-${column}`} className="rounded-[var(--r-lg)] bg-surface-2 p-3">
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                  <p id={`task-${column}`} role="heading" aria-level={2} className="font-display text-lg font-bold text-ink">{TASK_STATUS[column]}</p>
                  <Badge tone={column === 'done' ? 'ok' : column === 'doing' ? 'teal' : 'neutral'}>{list.length}</Badge>
                </div>
                <div className="space-y-3">
                  {list.map((task) => <TaskCard key={task.id} task={task} />)}
                  {list.length === 0 && <p className="rounded-[var(--r-md)] border-2 border-dashed border-line p-5 text-center text-sm text-ink-3">Nenhuma tarefa nesta etapa.</p>}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface shadow-1">
          {filtered.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center gap-4 p-4">
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-display font-bold text-ink">{task.title}</p>
                <p className="text-sm text-ink-3">Prazo: {new Date(task.due + 'T12:00:00').toLocaleDateString('pt-BR')}</p>
              </div>
              <TaskPerson task={task} />
              <TaskBadges task={task} />
              <Button to={`/equipe/tarefas/${task.id}`} variant="ghost">Ver tarefa</Button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
