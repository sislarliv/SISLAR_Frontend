import { useState } from 'react'
import { Link } from 'react-router'
import type { Query } from '@/lib/api'
import type { ApiRecord } from '@/lib/types'
import { today } from '@/lib/institution-time'
import { Form, Filters, field, numberField, selectField } from '@/components/ui/api-form'
import { Collection, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { specialtyField, dateRange, weekFields, nestedId } from './shared'
import { shiftStatus, shiftFields, shiftCaption } from './escala-fields'

export default function Escalas() {
  const can = useCan()
  const [query, setQuery] = useState<Query>({})
  const [saved, setSaved] = useState<string>()
  const coverage = useApiQuery<{ data: ApiRecord[] }>('/escalas/cobertura-necessaria')
  return <Page title="Escalas">
    {can('equipe.criar') && <Panel title="Novo plantão">
      <Form title="Horário local. Um término anterior ao início fica no dia seguinte." path="/escalas" fields={shiftFields} initial={{ data: today(), situacao: 'prevista' }} onSaved={(row) => setSaved(row.id)} />
      {saved && <Link className="text-primary underline" to={`/equipe/escalas/${saved}`}>Abrir plantão salvo</Link>}
    </Panel>}
    <Filters fields={[...dateRange, specialtyField(false), selectField('situacao', 'Situação', shiftStatus)]} onChange={setQuery} />
    <Collection path="/escalas" query={query} render={(row) => <Link className="text-primary underline" to={`/equipe/escalas/${row.id}`}>{shiftCaption(row)} · <Value value={row.situacao} /></Link>} />
    <Panel title="Lacunas na cobertura"><Collection path="/escalas/lacunas" query={{ inicio: query.inicio, fim: query.fim, especialidadeId: query.especialidadeId }} paged={false} render={(row) => <Value value={row} />} empty="Nenhuma lacuna no período." /></Panel>
    <Panel title="Cobertura necessária"><QueryResult result={coverage}>{({ data }) => can('equipe.administrar')
      ? <Form title="Substituir cobertura mínima" path="/escalas/cobertura-necessaria" method="PUT" initial={{ coberturas: data.map((row) => ({ ...row, especialidadeId: nestedId(row, 'especialidade') })) }}
        fields={[field('coberturas', 'Para atravessar a meia-noite, cadastre duas faixas.', { fields: [specialtyField(), ...weekFields, numberField('quantidadeMinima', 'Quantidade mínima', 1, 50, true)] })]} />
      : <Value value={data} />}</QueryResult></Panel>
  </Page>
}
