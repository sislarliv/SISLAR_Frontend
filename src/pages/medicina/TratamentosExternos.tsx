import { useState } from 'react'
import { Link, useParams } from 'react-router'
import type { Query } from '@/lib/api'
import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { today } from '@/lib/institution-time'
import { Form, Filters, field, dateField, selectField, textField } from '@/components/ui/api-form'
import { Collection, Notice, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { personField } from '@/pages/idosos/fields'
import { clinical, create, edit, resident, range, area } from './shared'

const externalPath = '/tratamentos-externos'

const externalFields = [
  personField, selectField('area', 'Área', [...area, ['outra', 'Outra']], true), field('tipo', 'Tipo de tratamento', { required: true }), field('localExterno', 'Local externo', { required: true }),
  dateField('data', 'Data do tratamento', true), field('profissionalNome', 'Nome do profissional'), field('instituicao', 'Instituição'),
  field('agendamentoId', 'ID do agendamento, se houver'), textField('observacoes', 'Observações'),
]

export default function TratamentosExternos() {
  const can = useCan()
  const { id } = useParams()
  const [query, setQuery] = useState<Query>({})
  const [saved, setSaved] = useState<string>()
  const result = useApiQuery<ApiRecord>(id && can(clinical) ? `${externalPath}/${id}` : null)
  if (!can(clinical)) return <Notice error>Seu perfil não pode consultar tratamentos externos.</Notice>
  if (id) return <QueryResult result={result}>{(row) => <Page title="Detalhe do tratamento externo"><Panel title={String(row.tipo)}><Value value={row} />
    {can(edit) && <Form title="Editar tratamento" path={`${externalPath}/${id}`} method="PUT" fields={externalFields} initial={{ ...row, idosoId: (row.idoso as NamedApiRecord)?.id }} />}</Panel></Page>}</QueryResult>
  return <Page title="Tratamentos externos">
    {can(create) && <Panel title="Novo tratamento"><Form title="Registrar tratamento externo" path={externalPath} fields={externalFields} initial={{ data: today(), area: 'odontologica' }} onSaved={(row) => setSaved(row.id)} />
      {saved && <Link className="text-primary underline" to={`/medicina/tratamentos-externos/${saved}`}>Abrir tratamento salvo</Link>}</Panel>}
    <Filters fields={[...range, resident, selectField('area', 'Área', [...area, ['outra', 'Outra']])]} onChange={setQuery} />
    <Collection path={externalPath} query={query} render={(row) => <Link className="text-primary underline" to={`/medicina/tratamentos-externos/${row.id}`}>{String(row.tipo)} · {(row.idoso as NamedApiRecord)?.nome} · <Value value={row.data} /></Link>} />
  </Page>
}
