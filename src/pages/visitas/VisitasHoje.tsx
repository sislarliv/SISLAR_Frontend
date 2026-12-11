import { useEffect, useMemo } from 'react'
import { CalendarCheck2, Clock, DoorOpen, UserPlus, UsersRound, UserX } from 'lucide-react'
import { Button, Card, EmptyState, PageHeader, SectionTitle, SkeletonList, Stat } from '@/components/ui'
import { Failure } from '@/components/ui/api-data'
import { visitPeople } from '@/data/visits'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatTime, plural } from '@/lib/format'
import type { ApiVisit } from '@/services/visits'
import { toVisit } from '@/services/visits'
import { useCan } from '@/state/session'
import { useCollection, useStoreRaw } from '@/state/store'
import { PatientLink, VisitActions, VisitStatusBadge, VisitorCell, patientOf, todayKey } from './shared'

export default function VisitasHoje() {
  const [visits] = useCollection('visits')
  const { setData } = useStoreRaw()
  const result = useApiQuery<ApiVisit[]>('/visitas', {}, true)
  const apiVisits = useMemo(() => result.data?.map(toVisit) ?? [], [result.data])
  const can = useCan()
  const today = todayKey()
  const list = useMemo(() => visits.filter((v) => v.date === today).sort((a, b) => a.start.localeCompare(b.start)), [visits, today])
  const present = list.filter((v) => v.status === 'presente')
  const expected = list.filter((v) => v.status === 'agendada')
  const done = list.filter((v) => v.status === 'realizada')
  const absent = list.filter((v) => v.status === 'nao_compareceu')
  const nowHm = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`

  useEffect(() => {
    if (result.data) setData((current) => ({ ...current, visits: apiVisits }))
  }, [result.data, setData, apiVisits])

  return (
    <>
      <PageHeader
        title="Visitas"
        description="Portaria do dia: acompanhe quem está na instituição, registre entradas e saídas e agende novas visitas."
        actions={
          can('visita.manage') ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" to="/modulos/visitas/nova?avulsa=1" leftIcon={<DoorOpen className="size-5" />}>Visita sem agendamento</Button>
              <Button to="/modulos/visitas/nova" leftIcon={<UserPlus className="size-5" />}>Agendar visita</Button>
            </div>
          ) : undefined
        }
      />
      {result.pending ? (
        <SkeletonList count={4} />
      ) : result.error ? (
        <div className="space-y-3">
          <Failure error={result.error} />
          <Button variant="secondary" onClick={result.retry}>Tentar novamente</Button>
        </div>
      ) : (
        <div className="space-y-6">
          <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            <li className="flex"><Stat label="Na instituição agora" value={present.reduce((n, v) => n + visitPeople(v), 0)} hint={plural(present.length, 'visita em andamento', 'visitas em andamento')} icon={<UsersRound />} tone="teal" /></li>
            <li className="flex"><Stat label="Ainda esperadas hoje" value={expected.length} hint="Agendadas, sem entrada" icon={<Clock />} tone="petrol" /></li>
            <li className="flex"><Stat label="Concluídas hoje" value={done.length} hint="Com entrada e saída" icon={<CalendarCheck2 />} tone="ok" /></li>
            <li className="flex"><Stat label="Ausências hoje" value={absent.length} hint="Não compareceram" icon={<UserX />} tone="warn" /></li>
          </ul>

          <Card>
            <SectionTitle title="Na instituição agora" description="Registre a saída quando o visitante for embora." icon={<UsersRound />} level={3} />
            {present.length === 0 ? (
              <EmptyState compact title="Nenhum visitante na instituição" description="As entradas registradas hoje aparecem aqui até a saída." />
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {present.map((v) => {
                  const patient = patientOf(v.patientId)
                  return (
                    <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 space-y-0.5">
                        <VisitorCell visit={v} />
                        <p className="text-sm text-ink-2">Visita a <PatientLink id={v.patientId} name={v.patient?.name} className="font-semibold text-primary underline-offset-4 hover:underline" />{patient ? ` · ${patient.wing}, quarto ${patient.room}` : ''}</p>
                        <p className="text-sm text-ink-3">Entrada às {v.checkInAt ? formatTime(v.checkInAt) : '--'} · previsto até {v.end}</p>
                      </div>
                      <VisitActions visit={v} />
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle title="Agenda de hoje" description="Visitas agendadas para o dia, por horário." icon={<Clock />} level={3} />
            {list.length === 0 ? (
              <EmptyState compact title="Sem visitas para hoje" description="Agende uma visita ou registre uma visita sem agendamento." />
            ) : (
              <ul className="mt-3 divide-y divide-line">
                {list.map((v) => (
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-lg font-extrabold tabular-nums text-ink">{v.start}</span>
                        <VisitStatusBadge status={v.status} />
                        {v.status === 'agendada' && v.end < nowHm && <span className="text-sm font-semibold text-warn-ink">Horário passou</span>}
                      </div>
                      <VisitorCell visit={v} />
                      <p className="text-sm text-ink-2">Para <PatientLink id={v.patientId} name={v.patient?.name} className="font-semibold text-primary underline-offset-4 hover:underline" /></p>
                      {v.notes && <p className="text-sm text-ink-3">{v.notes}</p>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <VisitActions visit={v} />
                      <Button size="sm" variant="ghost" to={`/modulos/visitas/${v.id}`}>Detalhes</Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </>
  )
}
