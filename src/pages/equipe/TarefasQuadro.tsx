import { useState } from 'react'
import { Link } from 'react-router'
import type { Query } from '@/lib/api'
import { Filters, field, selectField } from '@/components/ui/api-form'
import { Collection, Notice, Page, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { taskStatus, priorities, type Task } from './task-shared'

export default function TarefasQuadro({ view = 'todas' }: { view?: 'todas' | 'minhas' | 'atrasadas' }) {
  const can = useCan()
  const [query, setQuery] = useState<Query>({})
  const personal = view === 'minhas'
  if (!can('tarefas.visualizar')) return <Notice error>Seu perfil não pode consultar tarefas.</Notice>
  return <Page title={personal ? 'Minhas tarefas' : view === 'atrasadas' ? 'Tarefas atrasadas' : 'Tarefas'}>
    {can('tarefas.criar') && <Link className="text-primary underline" to="/equipe/tarefas/nova">Nova tarefa</Link>}
    <Filters fields={[field('q', 'Buscar tarefa'), selectField('status', 'Situação', taskStatus), selectField('prioridade', 'Prioridade', priorities), ...(view !== 'atrasadas' ? [selectField('atrasadas', 'Prazo', [['true', 'Atrasadas'], ['false', 'Sem atraso']])] : [])]} onChange={setQuery} />
    <Collection<Task> path={personal ? '/me/tarefas' : '/tarefas'} query={{ ...query, atrasadas: view === 'atrasadas' ? true : query.atrasadas }}
      render={(row) => <Link className="text-primary underline" to={`/equipe/tarefas/${row.id}`}>{row.titulo} · <Value value={row.status} /> · <Value value={row.prazo} />{row.atrasada ? ' · Atrasada' : ''}</Link>} />
  </Page>
}
