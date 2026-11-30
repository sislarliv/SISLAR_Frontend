import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Card, ChoiceGroup, PageHeader, SearchSelect, SelectInput, TextInput, Textarea, useToast } from '@/components/ui'
import { dateKey } from '@/data/agenda'
import { TASK_ASSIGNEES, TASK_PRIORITY, TASK_STATUS, newTaskId, type TaskPriority, type TaskStatus } from '@/data/tarefas'
import { useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useEquipe } from './shared'

export default function TarefaNova() {
  const { setTasks } = useEquipe()
  const user = useUser()
  const nav = useNavigate()
  const toast = useToast()
  const { forceError } = useDemo()
  const [form, setForm] = useState({ title: '', description: '', assigneeId: '', due: '', priority: 'medium' as TaskPriority, status: 'todo' as TaskStatus })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => ({ ...current, [key]: '' }))
  }
  const submit = () => {
    const next: Record<string, string> = {}
    if (form.title.trim().length < 3) next.title = 'Informe um título com pelo menos 3 caracteres.'
    if (!form.description.trim()) next.description = 'Descreva o que precisa ser feito.'
    if (!form.assigneeId) next.assigneeId = 'Escolha uma pessoa responsável.'
    if (!form.due) next.due = 'Informe o prazo.'
    setErrors(next)
    if (Object.keys(next).length) return toast.error('Revise os campos destacados.')
    if (forceError) return toast.error('Não foi possível salvar a tarefa.', 'O que você digitou foi mantido. Tente novamente.')
    const now = new Date().toISOString()
    const id = newTaskId()
    setTasks((list) => [{
      ...form,
      id,
      title: form.title.trim(),
      description: form.description.trim(),
      createdAt: now,
      completedAt: form.status === 'done' ? now : undefined,
      history: [{ id: `${id}-h1`, at: now, by: user.name, text: `Tarefa criada com status ${TASK_STATUS[form.status]}` }],
    }, ...list])
    toast.success('Tarefa criada.', 'A pessoa responsável já pode acompanhá-la em Minhas tarefas.')
    nav(`/equipe/tarefas/${id}`)
  }
  return (
    <>
      <PageHeader title="Nova tarefa" description="Distribua uma atividade para um funcionário ou voluntário." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Tarefas', to: '/equipe/tarefas' }, { label: 'Nova tarefa' }]} />
      <Card className="max-w-3xl" pad="lg">
        <div className="space-y-5">
          <TextInput label="Título" required value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} placeholder="Ex.: Organizar estoque de fraldas" />
          <Textarea label="Descrição" required rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} error={errors.description} placeholder="Explique o que precisa ser feito" />
          <SearchSelect label="Responsável" required value={form.assigneeId} onChange={(value) => set('assigneeId', value)} error={errors.assigneeId} placeholder="Busque um funcionário ou voluntário" options={TASK_ASSIGNEES.map((person) => ({ value: person.id, label: person.name, description: `${person.role} · ${person.kind === 'voluntario' ? 'Voluntário' : 'Funcionário'}` }))} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextInput label="Prazo" type="date" min={dateKey(new Date())} required value={form.due} onChange={(e) => set('due', e.target.value)} error={errors.due} />
            <SelectInput label="Prioridade" required value={form.priority} onChange={(e) => set('priority', e.target.value as TaskPriority)} options={(Object.keys(TASK_PRIORITY) as TaskPriority[]).map((priority) => ({ value: priority, label: TASK_PRIORITY[priority] }))} />
          </div>
          <ChoiceGroup label="Status inicial" required columns={3} value={form.status} onChange={(value) => set('status', value as TaskStatus)} options={(Object.keys(TASK_STATUS) as TaskStatus[]).map((status) => ({ value: status, label: TASK_STATUS[status] }))} />
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-5">
            <Button variant="secondary" to="/equipe/tarefas">Cancelar</Button>
            <Button onClick={submit}>Criar tarefa</Button>
          </div>
        </div>
      </Card>
    </>
  )
}
