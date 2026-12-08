import type { ApiRecord } from '@/lib/types'
import { Form, field, numberField, checkField, textField } from '@/components/ui/api-form'
import { Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import type { Appointment } from '@/pages/agenda/shared'
import { workerField } from '@/pages/equipe/shared'
import { create, edit, frequency, notes, sessionField, executionStatus } from './shared'

export const activityFields = [
  textField('descricao', 'Descrição da atividade', true), frequency(), numberField('duracaoMin', 'Duração (minutos)', 1, 240),
  field('intensidade', 'Intensidade'), field('ajuste', 'Configuração / ajuste'), notes, checkField('ativa', 'Ativa'),
]

export const activityBody = (configuration: ApiRecord = {}) => ({ ajuste, ...body }: ApiRecord) => ({
  ...body, configuracao: { ...configuration, ajuste: ajuste ?? null },
})

export default function AtividadeDetalhe({ activity, sessions, active }: { activity: ApiRecord; sessions: Appointment[]; active: boolean }) {
  const can = useCan()
  const path = `/fisioterapia/atividades/${activity.id}`
  return <details className="space-y-3"><summary className="cursor-pointer font-bold">{String(activity.descricao)}</summary>
    <div className="space-y-4 py-2">
      <Value value={activity} />
      {can(edit) && active && <Form title="Editar atividade" method="PUT" path={path} fields={activityFields}
        initial={{ ...activity, ajuste: (activity.configuracao as ApiRecord | undefined)?.ajuste }}
        transform={activityBody(activity.configuracao as ApiRecord | undefined)} />}
      {active && activity.ativa === true && can(create) && sessions.length > 0 && <Form title="Registrar execução" path={`${path}/execucoes`}
        fields={[sessionField(sessions, true), executionStatus, workerField('profissionalId', 'Profissional que executou', false), notes]} submit="Registrar execução" />}
    </div>
  </details>
}
