import { useState } from 'react'
import type { Query } from '@/lib/api'
import { Form, Filters, selectField } from '@/components/ui/api-form'
import { Collection, Notice, Page, Panel, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { collaborator, hour, dateRange } from './shared'
import PresencaForm,{ presenceStatuses } from './PresencaForm'

export default function EquipePresenca() {
  const can = useCan()
  const [query, setQuery] = useState<Query>({})
  if (!can('equipe.visualizar')) return <Notice error>Seu perfil não pode consultar presenças.</Notice>
  return <Page title="Presenças">
    {can('equipe.criar') && <Panel title="Nova presença"><PresencaForm /></Panel>}
    <Filters fields={[...dateRange, { ...collaborator, required: false }, selectField('situacao', 'Situação', presenceStatuses)]} onChange={setQuery} />
    <Collection path="/presencas" query={query} render={(row) => <div className="space-y-2">
      <Value value={row} />
      {row.situacao === 'presente' && !row.horaSaida && (can('equipe.criar') || can('equipe.editar')) && <Form title="Registrar saída" path={`/presencas/${row.id}/saida`} method="PATCH" fields={[hour('horaSaida', 'Hora da saída')]} submit="Registrar saída" />}
    </div>} />
  </Page>
}
