import { useState } from 'react'
import { Navigate, useParams } from 'react-router'
import type { Query } from '@/lib/api'
import { Filters, field, dateField, instantField, selectField, options } from '@/components/ui/api-form'
import { Collection, Notice, Page } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { AppointmentRow, type Appointment, categories, clinicalCategories, typeField } from './shared'
import AgendamentoForm from './AgendamentoForm'
import { workerField } from '@/pages/equipe/shared'
import { personField } from '@/pages/idosos/fields'

const statuses = options('agendado', 'realizado', 'nao_realizado', 'cancelado')

const statusFilter = selectField('status', 'Situação', statuses)

const periodFilters = [selectField('visao', 'Visão', [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']]), dateField('data', 'Data de referência'), statusFilter]

const workerFilter = workerField('profissionalId', 'Profissional', false)

const typeFilter = { ...typeField, required: false, query: {} }

const residentFilter = { ...personField, required: false }

type View = 'geral' | 'minha' | 'farmacia' | 'cuidados' | 'profissional' | 'consultas'

export default function AgendaView({ view = 'geral' }: { view?: View }) {
  const can = useCan()
  const { id } = useParams()
  const [query, setQuery] = useState<Query>({})
  const canChooseResident = can('modulo.idosos') || can('prontuario.view')
  const canChooseWorker = can('equipe.visualizar') || can('agenda.criar') || can('agenda.editar')
  const list = view === 'geral' || view === 'consultas'
  const category = view === 'farmacia' || view === 'cuidados'
  const source = {
    geral: '/agendamentos', minha: '/me/agenda', farmacia: '/agendas/farmacia',
    cuidados: '/agendas/cuidados-pessoais', profissional: `/colaboradores/${id}/agenda`, consultas: '/agendamentos',
  }[view]
  const title = { geral: 'Agenda geral', minha: 'Minha agenda', farmacia: 'Agenda da farmácia', cuidados: 'Cuidados pessoais', profissional: 'Agenda do profissional', consultas: 'Consultas' }[view]
  if (view === 'geral' && !can('agenda.visualizar')) return <Navigate to="/agenda/minha" replace />
  if (view !== 'minha' && !can('agenda.visualizar')) return <Notice error>Seu perfil não tem permissão para consultar esta agenda.</Notice>
  const filters = list ? [
    instantField('inicio', 'A partir de'), instantField('fim', 'Até'), statusFilter, typeFilter,
    selectField('categoria', 'Categoria', view === 'consultas' ? options(...clinicalCategories) : categories),
    ...(canChooseWorker ? [workerFilter] : []), ...(canChooseResident ? [residentFilter] : []),
  ] : [
    ...periodFilters,
    ...(category ? [field('janelaInicio', 'Início da janela', { type: 'time' }), field('janelaFim', 'Fim da janela', { type: 'time' })] : []),
    ...(category && canChooseWorker ? [workerFilter, workerField('responsavelRealizacaoId', 'Responsável pela realização', false)] : []),
  ]
  return <Page title={title}>
    {can('agenda.criar') && canChooseResident && (list || category) && <details className="rounded-xl border border-line bg-surface p-4">
      <summary className="cursor-pointer font-bold">Novo agendamento</summary><div className="mt-3"><AgendamentoForm /></div>
    </details>}
    <Filters fields={filters} initial={view === 'consultas' ? { categoria: 'consulta_medica' } : { visao: 'semana' }} onChange={setQuery} />
    <Collection<Appointment> path={source} query={view === 'consultas' ? { ...query, categoria: query.categoria ?? 'consulta_medica' } : query} paged={list}
      render={(entry, zone) => <AppointmentRow entry={entry} zone={zone} />} />
  </Page>
}
