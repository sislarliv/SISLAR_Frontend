import { useParams } from 'react-router'
import type { NamedApiRecord } from '@/lib/types'
import { Form } from '@/components/ui/api-form'
import { Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { name } from './shared'

export default function EspecialidadeDetalhe() {
  const can = useCan()
  const { id } = useParams()
  const path = `/especialidades/${id}`
  const result = useApiQuery<NamedApiRecord>(path)
  return <QueryResult result={result}>{(row) => <Page title={row.nome}><Value value={row} />{can('equipe.administrar') && <Panel title="Configuração">
    <Form title="Editar especialidade" path={path} method="PUT" fields={[name]} initial={row} />
    <Form title="Situação" path={`${path}/status`} method="PATCH" transform={() => ({ ativo: !row.ativo })} submit={row.ativo ? 'Inativar especialidade' : 'Ativar especialidade'} />
  </Panel>}</Page>}</QueryResult>
}
