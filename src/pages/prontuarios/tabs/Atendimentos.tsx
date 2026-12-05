import { Link, useParams } from 'react-router'
import { Collection, Notice, Page, Panel, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { AppointmentRow, type Appointment } from '@/pages/agenda/shared'
import { PlanLink } from '@/pages/fisioterapia/shared'

export default function Atendimentos() {
  const { patientId, elderId } = useParams()
  const can = useCan()
  const path = `/idosos/${encodeURIComponent(patientId ?? elderId ?? '')}`
  return <Page title="Histórico de atendimentos">
    {can('agenda.visualizar') && <>
      <Panel title="Atendimentos agendados"><Collection<Appointment> path={`${path}/atendimentos`} render={(row, zone) => <AppointmentRow entry={row} zone={zone} />} /></Panel>
      <Panel title="Cuidados pessoais"><Collection path={`${path}/cuidados-pessoais`} paged={false} render={(row) => <Value value={row} />} /></Panel>
    </>}
    {can('atendimento-clinico.visualizar') && <Panel title="Registros clínicos">
      <Collection path={`${path}/registros-clinicos`} render={(row) => <Link className="text-primary underline" to={`/medicina/registros/${row.id}`}>{String(row.tipo)} · <Value value={row.status} /> · <Value value={row.realizadoEm} /></Link>} />
    </Panel>}
    {can('fisioterapia.visualizar') && <Panel title="Planos de fisioterapia"><Collection path={`${path}/planos-fisioterapia`} render={(row) => <PlanLink row={row} />} /></Panel>}
    {!can('agenda.visualizar') && !can('atendimento-clinico.visualizar') && !can('fisioterapia.visualizar') && <Notice error>Seu perfil não pode acessar o histórico de atendimentos.</Notice>}
  </Page>
}
