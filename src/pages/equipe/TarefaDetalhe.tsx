import { useParams } from 'react-router'
import { institutionLocal } from '@/lib/institution-time'
import { Form, instantField, selectField, textField } from '@/components/ui/api-form'
import { Notice, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useSession } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { nestedId } from './shared'
import { taskStatus, taskFields, type Task } from './task-shared'

export default function TarefaDetalhe() {
  const { taskId } = useParams()
  const { can, user } = useSession()
  const path = `/tarefas/${taskId}`
  const result = useApiQuery<Task>(can('tarefas.visualizar') ? path : null)
  const mine = useApiQuery<Task[]>(can('tarefas.editar') && !can('tarefas.administrar') ? '/me/tarefas' : null, {}, true)
  if (!can('tarefas.visualizar')) return <Notice error>Seu perfil não pode consultar tarefas.</Notice>
  return <QueryResult result={result}>{(row) => {
    const closed = ['concluida', 'cancelada'].includes(row.status)
    const admin = can('tarefas.administrar')
    const edit = admin || (can('tarefas.criar') && row.criadoPor?.id === user?.id)
    const status = admin || (can('tarefas.editar') && mine.data?.some((task) => task.id === taskId))
    return <Page title={row.titulo}>
      <Panel title="Dados da tarefa"><Value value={row} /></Panel>
      {!closed && edit && <Panel title="Editar tarefa"><Form title="Cadastro" path={path} method="PUT" fields={taskFields} initial={{ ...row, prazo: institutionLocal(row.prazo), responsavelId: nestedId(row, 'responsavel') }} /></Panel>}
      {!closed && status && <Panel title="Atualizar situação"><Form title="Situação da tarefa" path={`${path}/status`} method="PATCH" fields={[selectField('status', 'Nova situação', taskStatus.filter(([value]) => value !== row.status), true), textField('observacao', 'Observação')]} /></Panel>}
      {closed && admin && <Panel title="Reabrir tarefa"><Form title="Reabertura administrativa" path={`${path}/reabrir`} fields={[textField('motivo', 'Motivo', true), instantField('prazo', 'Novo prazo')]} submit="Reabrir tarefa" /></Panel>}
    </Page>
  }}</QueryResult>
}
