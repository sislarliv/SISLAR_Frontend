import { useParams } from 'react-router'
import { CalendarX2, DoorClosed, DoorOpen, FilePen, History, UserCheck, UserX } from 'lucide-react'
import { Alert, Button, Card, EmptyState, KeyValue, PageHeader, SectionTitle, Timeline, TimelineItem } from '@/components/ui'
import { GUARDIAN_LABEL, VISIT_HOURS, visitPeople } from '@/data/visits'
import { formatDate, formatDateTime } from '@/lib/format'
import { useCan } from '@/state/session'
import { useCollection } from '@/state/store'
import { PatientLink, VisitActions, VisitStatusBadge, patientOf } from './shared'

export default function VisitaDetalhe() {
  const { visitId } = useParams()
  const [visits] = useCollection('visits')
  const can = useCan()
  const v = visits.find((x) => x.id === visitId)
  if (!v) return <EmptyState title="Visita não encontrada" description="Esta visita não existe na sessão atual." action={<Button to="/modulos/visitas/todas">Voltar às visitas</Button>} />
  const p = patientOf(v.patientId)
  const history = [...v.history].sort((a, b) => +new Date(b.at) - +new Date(a.at))

  return (
    <>
      <PageHeader
        title={v.visitorName}
        description={`${v.relation} de ${p?.name ?? 'idoso não identificado'}`}
        eyebrow={<VisitStatusBadge status={v.status} />}
        breadcrumbs={[{ label: 'Visitas', to: '/modulos/visitas' }, { label: 'Todas', to: '/modulos/visitas/todas' }, { label: v.visitorName }]}
        actions={<VisitActions visit={v} size="md" />}
      />
      <div className="space-y-5">
        {v.status === 'agendada' && v.guardianStatus === 'pendente' && <Alert tone="warn" title="Aguardando confirmação do responsável legal">A entrada só pode ser registrada depois que {v.guardian?.name ?? 'o responsável legal'} confirmar a visita.</Alert>}
        {v.status === 'cancelada' && <Alert tone="warn" title="Visita cancelada" action={undefined}>{v.cancelReason}</Alert>}
        {v.status === 'nao_compareceu' && <Alert tone="warn" title="Visitante não compareceu">{v.notes ?? 'Sem observações.'}</Alert>}
        {v.status === 'presente' && <Alert tone="teal" title="Visitante na instituição">Entrada registrada às {v.checkInAt ? formatDateTime(v.checkInAt) : '--'}. Registre a saída quando for embora.</Alert>}
        {!can('visita.manage') && <Alert tone="info">Seu perfil pode consultar as visitas, mas não alterá-las.</Alert>}

        <Card>
          <SectionTitle title="Dados da visita" icon={<UserCheck />} level={3} />
          <KeyValue
            cols={2}
            items={[
              { label: 'Idoso visitado', value: can('prontuario.view') ? <PatientLink id={v.patientId} className="font-semibold text-primary underline-offset-4 hover:underline" /> : p?.name },
              { label: 'Localização', value: p ? `${p.wing} · Quarto ${p.room} · Leito ${p.bed}` : '—' },
              { label: 'Data', value: formatDate(`${v.date}T12:00:00`) },
              { label: 'Horário previsto', value: `${v.start} às ${v.end}` },
              { label: 'Visitante', value: v.visitorName },
              { label: 'Parentesco ou vínculo', value: v.relation },
              { label: 'Responsável legal do idoso', value: v.guardian ? `${v.guardian.name}${v.guardian.phone ? ` · ${v.guardian.phone}` : ''}` : 'Não informado' },
              { label: 'Confirmação do responsável', value: v.guardianStatus ? `${GUARDIAN_LABEL[v.guardianStatus]}${v.guardianAt ? ` em ${formatDateTime(v.guardianAt)}` : ''}${v.guardianChannel ? ` (${v.guardianChannel})` : ''}` : 'Não exigida (visita sem agendamento)' },
              { label: 'Pessoas', value: `${visitPeople(v)} (${v.companions} acompanhante${v.companions === 1 ? '' : 's'})` },
              { label: 'Documento', value: v.document ?? 'Não informado' },
              { label: 'Telefone', value: v.phone ?? 'Não informado' },
              { label: 'Entrada', value: v.checkInAt ? formatDateTime(v.checkInAt) : 'Sem registro' },
              { label: 'Saída', value: v.checkOutAt ? formatDateTime(v.checkOutAt) : 'Sem registro' },
              { label: 'Observações', value: v.notes ?? 'Nenhuma' },
            ]}
          />
          <p className="mt-4 text-sm text-ink-3">Horário de visitação da instituição: {VISIT_HOURS.from} às {VISIT_HOURS.to}.</p>
        </Card>

        <Card>
          <SectionTitle title="Histórico" description="Toda alteração gera um registro. Nada é apagado." icon={<History />} level={3} />
          <Timeline className="mt-4">
            {history.map((h, i) => (
              <TimelineItem
                key={h.id}
                last={i === history.length - 1}
                icon={/cancelad/i.test(h.text) ? <CalendarX2 /> : /não compareceu/i.test(h.text) ? <UserX /> : /Saída/.test(h.text) ? <DoorClosed /> : /Entrada/.test(h.text) ? <DoorOpen /> : <FilePen />}
                tone={/cancelad|não compareceu/i.test(h.text) ? 'orange' : /Saída|Entrada/.test(h.text) ? 'teal' : 'petrol'}
                time={formatDateTime(h.at)}
                title={h.text}
                meta={`Por ${h.by}`}
                badges={undefined}
              />
            ))}
          </Timeline>
        </Card>
      </div>
    </>
  )
}
