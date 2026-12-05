import { useParams } from 'react-router'
import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { Form } from '@/components/ui/api-form'
import { Notice, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { clinical, edit, dentalPath, dentalFields } from './shared'

export default function OdontoAcompanhamento() {
  const can = useCan()
  const { slug } = useParams()
  const path = `${dentalPath}/${slug}`
  const result = useApiQuery<ApiRecord>(can(clinical) ? path : null)
  if (!can(clinical)) return <Notice error>Seu perfil não pode acessar a odontologia.</Notice>
  return <QueryResult result={result}>{(row) => <Page title={`Acompanhamento · ${(row.idoso as NamedApiRecord)?.nome ?? 'Idoso'}`}>
    <Panel title="Acompanhamento odontológico"><Value value={row} />
      {can(edit) && <Form title="Editar acompanhamento" path={path} method="PUT" fields={dentalFields} initial={{ ...row, responsavelId: (row.responsavel as NamedApiRecord | null)?.id }} />}</Panel>
  </Page>}</QueryResult>
}
