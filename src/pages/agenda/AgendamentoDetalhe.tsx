import { Link, useParams, useSearchParams } from 'react-router'
import { api } from '@/lib/api'
import type { ApiRecord } from '@/lib/types'
import { institutionLocal, INSTITUTION_ZONE } from '@/lib/institution-time'
import { Form, instantField, selectField, textField, options } from '@/components/ui/api-form'
import { Notice, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { type Appointment, clinicalCategories, duration } from './shared'
import { workerField } from '@/pages/equipe/shared'

const workerFilter = workerField('profissionalId', 'Profissional', false)

export default function AgendamentoDetalhe() {
  const can = useCan()
  const { id } = useParams()
  const [params] = useSearchParams()
  const requestedZone = params.get('fuso')
  let zone = INSTITUTION_ZONE
  if (requestedZone) {
    try { new Intl.DateTimeFormat('pt-BR', { timeZone: requestedZone }); zone = requestedZone } catch { /* usa o fuso padrão da instituição */ }
  }
  const path = `/agendamentos/${id}`
  const appointment = useApiQuery<Appointment>(path)
  const type = useApiQuery<ApiRecord>(appointment.data && (can('agenda.visualizar') || can('agenda.administrar')) ? `/tipos-atendimento/${appointment.data.tipo.id}` : null)
  const history = useApiQuery<{ data: ApiRecord[] }>(`${path}/historico`)
  const reminders = useApiQuery<{ data: ApiRecord[] }>(`${path}/lembretes`)
  const realization = [selectField('status', 'Resultado', options('realizado', 'nao_realizado'), true), workerField('responsavelId', 'Responsável pela realização', false), textField('observacao', 'Observação')]
  return <Page title="Detalhe do agendamento">
    <QueryResult result={appointment}>{(entry) => <>
      <Panel title={entry.tipo.nome}><Value value={entry} zone={zone} /></Panel>
      {clinicalCategories.includes(entry.tipo.categoria) && can('atendimento-clinico.visualizar') && <Link className="text-primary underline" to={`/medicina/consultas/${id}`}>Abrir registro clínico</Link>}
      {entry.planoFisioterapiaId && can('fisioterapia.visualizar') && <Link className="text-primary underline" to={`/fisioterapia/${entry.planoFisioterapiaId}`}>Abrir plano de fisioterapia</Link>}
      {entry.status === 'agendado' && can('agenda.editar') && <Panel title="Alterar agendamento">
        <Form title="Reagendar" path={`${path}/reagendar`} zone={zone} submit="Reagendar" fields={[
          instantField('inicio', 'Novo horário', true), duration, workerFilter, textField('motivo', 'Motivo', type.data?.exigeMotivoReagendamento === true),
        ]} initial={{ inicio: institutionLocal(entry.inicio, zone), duracaoMin: entry.duracaoMin, profissionalId: entry.profissional.id }}
          preview={(body) => api('/api/agendamentos/verificar-conflitos', { method: 'POST', body: { ...body, tipoId: entry.tipo.id, profissionalId: body.profissionalId ?? entry.profissional.id, duracaoMin: body.duracaoMin ?? entry.duracaoMin, ignorarAgendamentoId: entry.id } })} />
        <Form title="Cancelar atendimento" path={`${path}/cancelar`} submit="Cancelar agendamento" fields={[textField('motivo', 'Motivo', type.data?.exigeMotivoCancelamento === true)]} />
        {typeof type.data?.toleranciaRealizacaoMin === 'number' && Date.now() < Date.parse(entry.inicio) - type.data.toleranciaRealizacaoMin * 60_000
          ? <Notice>O registro de realização abre {type.data.toleranciaRealizacaoMin} minutos antes do início.</Notice>
          : <Form title="Registrar realização" path={`${path}/realizacao`} fields={realization} submit="Registrar realização" />}
      </Panel>}
      {['realizado', 'nao_realizado'].includes(entry.status) && can('agenda.administrar') && <Panel title="Correção administrativa">
        <Form title="Corrigir realização" path={`${path}/corrigir-realizacao`} fields={[...realization.map((spec) => ({ ...spec, required: false })), textField('motivo', 'Motivo da correção', true)]} />
      </Panel>}
    </>}</QueryResult>
    <Panel title="Histórico"><QueryResult result={history}>{(result) => result.data.length ? <Value value={result.data} zone={zone} /> : <p>Nenhuma alteração registrada.</p>}</QueryResult></Panel>
    <Panel title="Lembretes"><QueryResult result={reminders}>{(result) => result.data.length ? <Value value={result.data} zone={zone} /> : <p>Nenhum lembrete.</p>}</QueryResult></Panel>
  </Page>
}
