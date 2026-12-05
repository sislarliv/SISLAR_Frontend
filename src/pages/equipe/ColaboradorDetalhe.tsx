import { Link, useParams } from 'react-router'
import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { Form, field } from '@/components/ui/api-form'
import { Notice, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { workerFields, weekFields, nestedId } from './shared'

export default function ColaboradorDetalhe() {
  const { id } = useParams()
  const can = useCan()
  const path = `/colaboradores/${id}`
  const allowed = can('equipe.visualizar') || can('agenda.criar') || can('agenda.editar')
  const detail = useApiQuery<NamedApiRecord>(allowed ? path : null)
  const availability = useApiQuery<{ data: ApiRecord[] }>(allowed ? `${path}/disponibilidades` : null)
  if (!allowed) return <Notice error>Seu perfil não pode consultar colaboradores.</Notice>
  return <QueryResult result={detail}>{(row) => <Page title={row.nome}>
    <Panel title="Cadastro"><Value value={row} />{row.contatosRestritos === true && <Notice>Contatos restritos a perfis com acesso ao cadastro da equipe.</Notice>}
      {can('equipe.editar') && can('equipe.visualizar') && row.contatosRestritos !== true && <Form title="Editar cadastro" path={path} method="PUT" fields={workerFields} initial={{ ...row, especialidadeId: nestedId(row, 'especialidade'), usuarioId: nestedId(row, 'usuario') }} />}
      {can('equipe.excluir') && <Form title="Situação do colaborador" path={`${path}/status`} method="PATCH" transform={() => ({ status: row.status === 'ativo' ? 'inativo' : 'ativo' })} submit={row.status === 'ativo' ? 'Inativar colaborador' : 'Ativar colaborador'} />}
    </Panel>
    {can('agenda.visualizar') && <Link className="text-primary underline" to={`/agenda/profissional/${id}`}>Agenda do profissional</Link>}
    <Panel title="Disponibilidade semanal">
      <QueryResult result={availability}>{({ data }) => can('equipe.editar') ? <Form title="Substituir faixas de disponibilidade" path={`${path}/disponibilidades`} method="PUT" initial={{ disponibilidades: data }}
        fields={[field('disponibilidades', 'Faixas semanais. Para atravessar a meia-noite, use duas faixas.', { fields: [...weekFields, field('observacao', 'Observação')] })]} /> : <Value value={data} />}</QueryResult>
    </Panel>
  </Page>}</QueryResult>
}
