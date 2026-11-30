import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { Building2, Plus, Smile } from 'lucide-react'
import { Badge, Button, Card, EmptyState, ErrorState, KeyValue, PageHeader, SkeletonList, Timeline, TimelineDay, TimelineItem, type Tone } from '@/components/ui'
import { dateKey } from '@/data/agenda'
import { PERIOD_LABEL, TREAT_LABEL, dmy, elderBySlug, type OdontoRec, type TreatStatus } from '@/data/odonto'
import { useLoadState } from '@/hooks/useLoadState'
import { PATIENT_ROOMS } from '@/data/agenda'
import ExternoModal from './ExternoModal'
import { useMed } from './shared'

const TONE: Record<TreatStatus, Tone> = { andamento: 'petrol', concluido: 'ok', retorno: 'warn' }

export default function OdontoAcompanhamento() {
  const { slug } = useParams()
  const patient = elderBySlug(slug)
  const { odonto, pros } = useMed()
  const { status, retry } = useLoadState(`med:odonto:${slug}`)
  const [modal, setModal] = useState(false)
  const today = dateKey(new Date())

  const recs = useMemo(() => odonto.filter((o) => o.patient === patient).sort((a, b) => b.date.localeCompare(a.date)), [odonto, patient])
  if (!patient) return <EmptyState icon={<Smile />} title="Idoso não encontrado" action={<Button to="/medicina/odontologia" variant="secondary">Voltar ao painel</Button>} />

  const current = recs.find((r) => r.kind === 'consulta')
  const next = recs.find((r) => r.kind === 'consulta' && r.nextDate)
  const overdue = !!next?.nextDate && next.nextDate < today
  const proName = (id?: string) => pros.find((p) => p.id === id)?.name ?? '—'
  const room = PATIENT_ROOMS[patient]
  const days = [...new Set(recs.map((r) => r.date))]

  const actions = (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" leftIcon={<Building2 className="size-5" />} onClick={() => setModal(true)}>Registrar tratamento externo</Button>
      <Button to={`/medicina/odontologia/nova?idoso=${encodeURIComponent(patient)}`} leftIcon={<Plus className="size-5" />}>Nova consulta</Button>
    </div>
  )

  const item = (r: OdontoRec, last: boolean) =>
    r.kind === 'externo' ? (
      <TimelineItem key={r.id} last={last} icon={<Building2 />} tone="orange" time="Tratamento externo" title={r.treatType} meta={[r.place, r.proName].filter(Boolean).join(' · ')}
        badges={<Badge tone="orange">Externo</Badge>} summary={r.notes || undefined}>
        {r.notes ? <KeyValue cols={1} items={[{ label: 'Observações', value: r.notes }]} /> : undefined}
      </TimelineItem>
    ) : (
      <TimelineItem key={r.id} last={last} icon={<Smile />} tone={TONE[r.status ?? 'concluido']} time="Consulta odontológica" title={proName(r.proId)} meta="Atendimento na instituição"
        badges={<Badge tone={TONE[r.status ?? 'concluido']}>{TREAT_LABEL[r.status ?? 'concluido']}</Badge>} summary={r.procedures}>
        <KeyValue cols={1} items={[
          { label: 'Procedimentos realizados', value: r.procedures },
          ...(r.notes ? [{ label: 'Observações', value: r.notes }] : []),
          ...(r.periodicity ? [{ label: 'Acompanhamento', value: `${PERIOD_LABEL[r.periodicity]} · próxima avaliação em ${r.nextDate ? dmy(r.nextDate) : 'data não definida'}` }] : []),
        ]} />
      </TimelineItem>
    )

  return (
    <>
      <PageHeader title={patient} eyebrow="Acompanhamento odontológico" description={room ? `${room.room} · ${room.bed}` : undefined}
        breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Odontologia', to: '/medicina/odontologia' }, { label: patient }]} actions={actions} />
      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : recs.length === 0 ? (
        <EmptyState icon={<Smile />} title="Nenhum atendimento odontológico registrado" description="Registre a primeira consulta ou um tratamento feito fora da instituição." action={actions} />
      ) : (
        <>
          <Card className="mb-5" aria-label="Situação atual do tratamento">
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-display text-base font-bold text-ink">Situação atual do tratamento</p>
              {current ? <Badge tone={TONE[current.status ?? 'concluido']}>{TREAT_LABEL[current.status ?? 'concluido']}</Badge> : <Badge tone="neutral">Sem consulta na instituição</Badge>}
            </div>
            <div className="mt-3">
              <KeyValue cols={3} items={[
                { label: 'Última consulta na instituição', value: current ? dmy(current.date) : '—' },
                { label: 'Acompanhamento', value: next?.periodicity ? PERIOD_LABEL[next.periodicity] : 'Não definido' },
                { label: 'Próxima avaliação', value: next?.nextDate ? <span className="flex flex-wrap items-center gap-2">{dmy(next.nextDate)}{overdue && <Badge tone="warn">Atrasada</Badge>}</span> : '—' },
              ]} />
            </div>
          </Card>
          <Timeline>
            {days.flatMap((d) => {
              const list = recs.filter((r) => r.date === d)
              return [<TimelineDay key={`d-${d}`} label={dmy(d)} count={list.length} />, ...list.map((r) => item(r, d === days[days.length - 1] && r === list[list.length - 1]))]
            })}
          </Timeline>
        </>
      )}
      <ExternoModal open={modal} patient={patient} onClose={() => setModal(false)} />
    </>
  )
}
