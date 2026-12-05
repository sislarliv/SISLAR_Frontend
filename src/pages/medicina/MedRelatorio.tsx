import { useState } from 'react'
import type { Query } from '@/lib/api'
import { Filters, field, selectField, options } from '@/components/ui/api-form'
import { Collection, Notice, Page, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { workerField } from '@/pages/equipe/shared'
import { clinical, resident, range, area } from './shared'

export default function MedRelatorio() {
  const can = useCan()
  const [query, setQuery] = useState<Query>({})
  if (!can(clinical) && !can('modulo.relatorios')) return <Notice error>Seu perfil não pode consultar este relatório.</Notice>
  return <Page title="Consultas e tratamentos">
    <Filters fields={[
      ...range, selectField('area', 'Área', area),
      selectField('status', 'Situação', options('agendado', 'realizado', 'nao_realizado', 'cancelado')),
      ...(can('modulo.idosos') || can('prontuario.view') ? [resident] : []),
      ...(can('equipe.visualizar') || can('agenda.criar') || can('agenda.editar') ? [workerField('profissionalId', 'Profissional', false)] : []),
      ...(can(clinical) ? [field('incluirConteudo', 'Incluir conteúdo clínico neste relatório', { type: 'checkbox' })] : []),
    ]} onChange={setQuery} />
    <Collection path="/relatorios/consultas-tratamentos" query={query} render={(row) => <Value value={row} />} />
  </Page>
}
