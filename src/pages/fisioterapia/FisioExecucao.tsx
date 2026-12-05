import { useParams } from 'react-router'
import type { ApiRecord } from '@/lib/types'
import { Form, textField } from '@/components/ui/api-form'
import { Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { workerField } from '@/pages/equipe/shared'
import { admin, notes, executionStatus } from './shared'

export default function FisioExecucao() {
  const can = useCan()
  const { id } = useParams()
  const path = `/fisioterapia/execucoes/${id}`
  const result = useApiQuery<ApiRecord>(path)
  return <QueryResult result={result}>{(row) => <Page title="Execução de fisioterapia">
    <Panel title="Dados da execução"><Value value={row} /></Panel>
    {can(admin) && <Panel title="Correção administrativa"><Form title="Corrigir execução" path={`${path}/corrigir`} fields={[
      { ...executionStatus, required: false }, workerField('profissionalId', 'Profissional', false), notes, textField('motivo', 'Motivo da correção', true),
    ]} /></Panel>}
  </Page>}</QueryResult>
}
