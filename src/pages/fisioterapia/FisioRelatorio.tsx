import { useState } from 'react'
import type { Query } from '@/lib/api'
import { Filters, field } from '@/components/ui/api-form'
import { Collection, Page, Value } from '@/components/ui/api-data'
import { base, resident, period } from './shared'

export default function FisioRelatorio() {
  const [query, setQuery] = useState<Query>({})

  return (
    <Page title="Relatório de evolução">
      <Filters fields={[...period, resident, field('planoId', 'Plano', { source: base })]} onChange={setQuery} />
      <Collection path="/fisioterapia/relatorios/evolucao" query={query} render={(row) => <Value value={row} />} />
    </Page>
  )
}
