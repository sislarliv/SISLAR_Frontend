import { useParams } from 'react-router'
import type { ApiRecord } from '@/lib/types'
import { Form, selectField } from '@/components/ui/api-form'
import { Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { nestedId } from './shared'
import { shiftStatus, shiftFields, shiftCaption } from './escala-fields'
import PresencaForm from './PresencaForm'

export default function EscalaDetalhe() {
  const can = useCan()
  const { id } = useParams()
  const path = `/escalas/${id}`
  const result = useApiQuery<ApiRecord>(path)
  return <QueryResult result={result}>{(row) => <Page title="Detalhe do plantão">
    <Panel title={shiftCaption(row)}><Value value={row} /></Panel>
    {can('equipe.editar') && <Panel title="Alterar plantão">
      {row.situacao !== 'cancelada' && <Form title="Editar horário" path={path} method="PUT" fields={shiftFields} initial={{ ...row, colaboradorId: nestedId(row, 'colaborador'), especialidadeId: nestedId(row, 'especialidade') }} />}
      <Form title="Alterar situação" path={`${path}/situacao`} method="PATCH" fields={[selectField('situacao', 'Situação', shiftStatus, true)]} initial={row} />
    </Panel>}
    {can('equipe.criar') && row.situacao !== 'cancelada' && <Panel title="Presença deste plantão"><PresencaForm shift={row} /></Panel>}
  </Page>}</QueryResult>
}
