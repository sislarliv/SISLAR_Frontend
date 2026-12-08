import { useState } from 'react'
import { Link } from 'react-router'
import { Form } from '@/components/ui/api-form'
import { Notice, Page, Panel } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { taskFields } from './task-shared'

export default function TarefaNova() {
  const can = useCan()
  const [saved, setSaved] = useState<string>()
  if (!can('tarefas.criar')) return <Notice error>Seu perfil não pode criar tarefas.</Notice>
  return <Page title="Nova tarefa"><Panel title="Dados da tarefa">
    <Form title="Cadastro" path="/tarefas" fields={taskFields} initial={{ prioridade: 'media' }} onSaved={(row) => setSaved(row.id)} />
    {saved && <Link className="text-primary underline" to={`/equipe/tarefas/${saved}`}>Abrir tarefa salva</Link>}
  </Panel></Page>
}
