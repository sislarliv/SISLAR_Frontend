import { useState } from 'react'
import type { Query } from '@/lib/api'
import type { ApiRecord } from '@/lib/types'
import { Filters, dateField } from '@/components/ui/api-form'
import { Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { AppointmentRow, type Appointment } from '@/pages/agenda/shared'
import { workerField } from '@/pages/equipe/shared'

export default function FisioRotina() {
  const can = useCan()
  const [query, setQuery] = useState<Query>({})
  const result = useApiQuery<{ semana: { fuso: string }; sessoes: Appointment[]; resumo: ApiRecord; cargaPorDia: ApiRecord[] }>('/fisioterapia/rotina-semanal', query)
  return <Page title="Rotina semanal de fisioterapia">
    <Filters fields={[dateField('semana', 'Semana de referência'), ...(can('agenda.criar') || can('agenda.editar') || can('equipe.visualizar') ? [workerField('profissionalId', 'Profissional', false)] : [])]} onChange={setQuery} />
    <QueryResult result={result}>{(row) => <>
      <Panel title="Carga semanal"><Value value={row.semana} /><Value value={row.resumo} /><Value value={row.cargaPorDia} /></Panel>
      <Panel title="Sessões">{row.sessoes.length ? <ul className="space-y-3">{row.sessoes.map((session) => <li key={session.id}><AppointmentRow entry={session} zone={row.semana.fuso} /></li>)}</ul> : <p>Nenhuma sessão nesta semana.</p>}</Panel>
    </>}</QueryResult>
  </Page>
}
