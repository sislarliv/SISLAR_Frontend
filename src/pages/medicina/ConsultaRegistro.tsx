import { useParams } from 'react-router'
import type { ApiRecord, NamedApiRecord } from '@/lib/types'
import { institutionLocal } from '@/lib/institution-time'
import { Form, field, instantField, textField } from '@/components/ui/api-form'
import { Notice, Page, Panel, QueryResult, Value } from '@/components/ui/api-data'
import { useSession } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { AppointmentRow, type Appointment } from '@/pages/agenda/shared'
import { clinical, create, edit, admin } from './shared'

const summary = textField('resumo', 'Conduta / resultado', true)

const clinicalFields = [
  field('tipo', 'Tipo de consulta'), instantField('realizadoEm', 'Data e hora da consulta'),
  textField('motivoConsulta', 'Motivo da consulta'), textField('avaliacao', 'Avaliação'), summary, textField('observacoes', 'Observações'),
]

const clinicalBody = (previous: ApiRecord = {}) => ({ motivoConsulta, avaliacao, observacoes, ...body }: ApiRecord) => ({
  ...body, conteudo: { ...previous, motivoConsulta: motivoConsulta ?? null, avaliacao: avaliacao ?? null, observacoes: observacoes ?? null },
})

export default function ConsultaRegistro({ byRecord = false }: { byRecord?: boolean }) {
  const { id } = useParams()
  const { can, user } = useSession()
  const allowed = can(clinical)
  const base = byRecord ? `/registros-clinicos/${id}` : `/agendamentos/${id}/registro-clinico`
  const record = useApiQuery<ApiRecord>(allowed ? base : null)
  const appointmentId = byRecord ? record.data?.agendamentoId : id
  const appointment = useApiQuery<Appointment>(allowed && appointmentId ? `/agendamentos/${appointmentId}` : null)
  if (!allowed) return <Notice error>Seu perfil não pode acessar registros clínicos.</Notice>
  const entry = appointment.data
  const isDental = entry?.tipo.categoria === 'consulta_odontologica'
  const followup = field('acompanhamentoId', 'Acompanhamento odontológico', {
    source: '/odontologia/acompanhamentos', query: { idosoId: entry?.idoso?.id }, optionLabel: (row) => String(row.plano),
  })
  const fields = [...clinicalFields, ...(isDental ? [followup] : [])]
  const creation = entry && ['consulta_medica', 'consulta_odontologica'].includes(entry.tipo.categoria) && ['agendado', 'realizado'].includes(entry.status) && can(create)
    ? <Panel title="Novo registro"><Form title="Rascunho da consulta" path={base} fields={fields} transform={clinicalBody()} submit="Salvar rascunho" /></Panel>
    : <p>Esta consulta ainda não tem registro clínico.</p>
  return <Page title="Registro clínico">
    {!byRecord && <QueryResult result={appointment}>{(item) => <AppointmentRow entry={item} zone="America/Sao_Paulo" />}</QueryResult>}
    <QueryResult result={record} missing={!byRecord ? creation : undefined}>{(row) => {
      const path = `/registros-clinicos/${row.id}`
      const writable = row.status === 'rascunho' && can(edit) && ((row.autor as NamedApiRecord | null)?.id === user?.id || can(admin))
      const content = row.conteudo as ApiRecord
      return <>
        <Panel title={row.status === 'finalizado' ? 'Registro finalizado' : 'Rascunho'}><Value value={row} /></Panel>
        {writable && <Panel title="Editar rascunho">
          <Form title="Dados da consulta" path={path} method="PUT" fields={row.area === 'odontologica' && !isDental ? [...clinicalFields, { ...followup, query: { idosoId: (row.idoso as NamedApiRecord)?.id } }] : fields} transform={clinicalBody(content)}
            initial={{ ...row, ...content, realizadoEm: typeof row.realizadoEm === 'string' ? institutionLocal(row.realizadoEm) : undefined }} submit="Salvar rascunho" />
          {entry?.status === 'realizado'
            ? <Form title="Encerrar edição" path={`${path}/finalizar`} submit="Finalizar registro" />
            : <Notice>Registre a realização do atendimento antes de finalizar a consulta.</Notice>}
        </Panel>}
        {row.status === 'finalizado' && can(create) && <Panel title="Adendos"><Form title="Adicionar adendo" path={`${path}/adendos`} fields={[textField('resumo', 'Texto do adendo', true)]} submit="Salvar adendo" /></Panel>}
      </>
    }}</QueryResult>
    {can(admin) && <Panel title="Publicações no prontuário"><Form title="Registros pendentes" path="/registros-clinicos/republicar-pendentes" submit="Republicar pendentes" /></Panel>}
  </Page>
}
