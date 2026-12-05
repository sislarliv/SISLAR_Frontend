import { useState } from 'react'
import { Link } from 'react-router'
import type { Query } from '@/lib/api'
import { Form, Filters, selectField } from '@/components/ui/api-form'
import { Collection, Page, Panel } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { create, admin, base, planStates, resident, PlanLink } from './shared'

export default function FisioLista() {
  const can = useCan()
  const [query, setQuery] = useState<Query>({})
  return <Page title="Planos de fisioterapia">
    {can(create) && <Link className="text-primary underline" to="/fisioterapia/novo">Novo plano</Link>}
    <Filters fields={[resident, selectField('situacao', 'Situação', planStates)]} onChange={setQuery} />
    <Collection path={base} query={query} render={(row) => <PlanLink row={row} />} />
    {can(admin) && <Panel title="Publicações no prontuário"><Form title="Evoluções pendentes" path="/fisioterapia/evolucoes/republicar-pendentes" submit="Republicar pendentes" /></Panel>}
  </Page>
}
