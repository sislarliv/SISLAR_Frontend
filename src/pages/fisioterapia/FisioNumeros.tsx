import { useState } from 'react'
import { Filters } from '@/components/ui/api-form'
import { Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useApiQuery } from '@/hooks/useApiQuery'
import type { Query } from '@/lib/api'
import type { ApiRecord } from '@/lib/types'
import { period } from './shared'

export default function FisioNumeros() {
  const [query, setQuery] = useState<Query>({})
  const result = useApiQuery<ApiRecord>('/fisioterapia/indicadores', query)

  return (
    <Page title="Indicadores de fisioterapia">
      <Filters fields={period} onChange={setQuery} />
      <Panel title="Resultados">
        <QueryResult result={result}>{(row) => <Value value={row} />}</QueryResult>
      </Panel>
    </Page>
  )
}
