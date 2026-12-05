import { useParams } from 'react-router'
import type { NamedApiRecord } from '@/lib/types'
import { Form } from '@/components/ui/api-form'
import { Notice, Page, Panel, QueryResult } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { typeFields, typeBody } from './tipos-atendimento'

export default function TipoAtendimentoDetalhe() {
  const { id } = useParams()
  const can = useCan()
  const path = `/tipos-atendimento/${id}`
  const type = useApiQuery<NamedApiRecord>(can('agenda.administrar') ? path : null)
  if (!can('agenda.administrar')) return <Notice error>Seu perfil não pode administrar tipos de atendimento.</Notice>
  return <QueryResult result={type}>{(entry) => <Page title={entry.nome}>
    <Panel title="Dados do tipo"><Form title="Editar tipo" path={path} method="PUT" fields={typeFields} transform={typeBody} initial={{ ...entry, lembretes: Array.isArray(entry.antecedenciasLembreteMin) ? entry.antecedenciasLembreteMin.join(', ') || '0' : '' }} />
      <Form title="Disponibilidade do tipo" path={`${path}/status`} method="PATCH" transform={() => ({ ativo: !entry.ativo })} submit={entry.ativo ? 'Inativar tipo' : 'Ativar tipo'} /></Panel>
  </Page>}</QueryResult>
}
