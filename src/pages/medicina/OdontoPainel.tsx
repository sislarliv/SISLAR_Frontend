import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { Query } from '@/lib/api'
import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { Form, Filters, field, dateField, numberField, selectField, options } from '@/components/ui/api-form'
import { Collection, Notice, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { personField } from '@/pages/idosos/fields'
import { clinical, create, admin, resident, dentalPath, dentalStatuses, dentalFields } from './shared'

const cyclePath = '/odontologia/configuracao-ciclo'

export default function OdontoPainel({ createOnly = false }: { createOnly?: boolean }) {
  const can = useCan()
  const [params] = useSearchParams()
  const [query, setQuery] = useState<Query>({})
  const [period, setPeriod] = useState<Query>(() => ({ ciclo: params.get('ciclo') ?? undefined }))
  const [saved, setSaved] = useState<string>()
  const cycle = useApiQuery<ApiRecord>(!createOnly && can(clinical) ? cyclePath : null)
  if (!can(clinical)) return <Notice error>Seu perfil não pode acessar a odontologia.</Notice>
  return <Page title={createOnly ? 'Novo acompanhamento odontológico' : 'Odontologia'}>
    {can(create) && <Panel title="Novo acompanhamento"><Form title="Plano odontológico" path={dentalPath} fields={[personField, ...dentalFields]} initial={{ situacao: 'em_acompanhamento', periodicidadeDias: 180 }} onSaved={(row) => setSaved(row.id)} />
      {saved && <Link className="text-primary underline" to={`/medicina/odontologia/idoso/${saved}`}>Abrir acompanhamento salvo</Link>}</Panel>}
    {!createOnly && <>
      <Panel title="Acompanhamentos">
        <Filters fields={[resident, selectField('situacao', 'Situação', dentalStatuses)]} onChange={setQuery} />
        <Collection path={dentalPath} query={query} render={(row) => <Link className="text-primary underline" to={`/medicina/odontologia/idoso/${row.id}`}>{(row.idoso as NamedApiRecord)?.nome ?? 'Idoso'} · <Value value={row.situacao} /></Link>} />
      </Panel>
      <Panel title="Ciclo de avaliação"><QueryResult result={cycle}>{(row) => <>
        <Value value={row} />
        {can(admin) && <Form title="Configurar ciclo" path={cyclePath} method="PUT" initial={row}
          fields={[selectField('modo', 'Modo', options('semestre_civil', 'dias_corridos'), true), numberField('dias', 'Dias do ciclo', 30, 730)]} />}
      </>}</QueryResult></Panel>
      <Panel title="Pendências odontológicas">
        <Filters fields={[cycle.data?.modo === 'dias_corridos' ? dateField('referencia', 'Data de referência') : field('ciclo', 'Semestre (AAAA-1 ou AAAA-2)')]} initial={{ ciclo: params.get('ciclo') }} onChange={setPeriod} />
        <Collection path="/odontologia/pendencias" query={cycle.data?.modo === 'dias_corridos' ? { referencia: period.referencia } : { ciclo: period.ciclo }} render={(row) => <Value value={row} />} />
      </Panel>
    </>}
  </Page>
}
