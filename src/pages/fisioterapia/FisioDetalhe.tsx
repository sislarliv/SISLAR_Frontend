import { useState } from 'react'
import { Link, useParams } from 'react-router'
import type { Query } from '@/lib/api'
import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { today } from '@/lib/institution-time'
import { Form, Filters, field, dateField, numberField, textField } from '@/components/ui/api-form'
import { Collection, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { AppointmentRow, type Appointment, typeField } from '@/pages/agenda/shared'
import { workerField } from '@/pages/equipe/shared'
import { create, edit, base, planFields, sessionField } from './shared'
import AtividadeDetalhe,{ activityFields,activityBody } from './AtividadeDetalhe'

export default function FisioDetalhe() {
  const { planId } = useParams()
  const can = useCan()
  const path = `${base}/${planId}`
  const plan = useApiQuery<ApiRecord>(path)
  const [week, setWeek] = useState<Query>({})
  const routine = useApiQuery<{ semana: { fuso: string }; sessoes: Appointment[] }>('/fisioterapia/rotina-semanal', week)
  const residentId = (plan.data?.idoso as NamedApiRecord | undefined)?.id
  const allSessions = useApiQuery<Appointment[]>(residentId && can('agenda.visualizar') ? '/agendamentos' : null, { idosoId: residentId, categoria: 'fisioterapia' }, true)
  const sessions = (allSessions.data ?? routine.data?.sessoes ?? []).filter((row) => row.planoFisioterapiaId === planId)
  const eligible = sessions.filter((row) => ['agendado', 'realizado'].includes(row.status))
  return <QueryResult result={plan}>{(row) => <Page title={`Plano · ${(row.idoso as NamedApiRecord)?.nome ?? 'Fisioterapia'}`}>
    <Panel title="Dados do plano"><Value value={Object.fromEntries(Object.entries(row).filter(([key]) => key !== 'atividades'))} />
      {can(edit) && row.situacao !== 'cancelado' && <Form title="Editar plano" path={path} method="PUT" fields={planFields} initial={{ ...row, responsavelId: (row.responsavel as NamedApiRecord)?.id }} />}</Panel>
    <Panel title="Sessões do plano">
      <Filters fields={[dateField('semana', 'Semana de referência')]} onChange={setWeek} />
      <QueryResult result={routine}>{(data) => {
        const items = data.sessoes.filter((session) => session.planoFisioterapiaId === planId)
        return items.length ? <ul className="space-y-2">{items.map((session) => <li key={session.id}><AppointmentRow entry={session} zone={data.semana.fuso} /></li>)}</ul> : <p>Nenhuma sessão nesta semana.</p>
      }}</QueryResult>
      {row.situacao === 'ativo' && can(create) && can('agenda.criar') && <Form title="Programar semana" path={`${path}/programar-semana`} fields={[
        dateField('semana', 'Data na semana desejada', true), { ...typeField, query: { ativo: true, categoria: 'fisioterapia' } }, field('local', 'Local'),
        field('sessoes', 'Sessões da semana', { fields: [
          numberField('diaSemana', 'Dia (1 segunda a 7 domingo)', 1, 7, true), field('hora', 'Horário', { type: 'time', required: true }),
          numberField('duracaoMin', 'Duração (minutos)', 5, 720), workerField('profissionalId', 'Profissional alternativo', false),
        ] }),
      ]} initial={{ semana: typeof week.semana === 'string' ? week.semana : today(), sessoes: [{ diaSemana: 1, hora: '09:00' }] }} transform={(body) => {
        if (!(body.sessoes as ApiRecord[]).length) throw new Error('Adicione pelo menos uma sessão.')
        return body
      }} submit="Programar semana" />}
    </Panel>
    <Panel title="Atividades">
      {can(create) && row.situacao !== 'cancelado' && <Form title="Nova atividade" path={`${path}/atividades`} fields={activityFields} initial={{ ativa: true }} transform={activityBody()} />}
      <Collection path={`${path}/atividades`} paged={false} render={(activity) => <AtividadeDetalhe activity={activity} sessions={eligible} active={row.situacao !== 'cancelado'} />} />
    </Panel>
    <Panel title="Execuções registradas">
      <Collection path={`${path}/execucoes`} render={(execution) => <Link className="text-primary underline" to={`/fisioterapia/execucoes/${execution.id}`}>Abrir execução · <Value value={execution.status} /> · <Value value={(execution.sessao as ApiRecord)?.inicio} /></Link>} />
    </Panel>
    <Panel title="Evoluções">
      {can(create) && row.situacao !== 'cancelado' && <Form title="Registrar evolução" path={`${path}/evolucoes`} fields={[textField('texto', 'Texto da evolução', true), sessionField(sessions)]} />}
      <Collection path={`${path}/evolucoes`} render={(entry) => <Value value={entry} />} />
    </Panel>
  </Page>}</QueryResult>
}
