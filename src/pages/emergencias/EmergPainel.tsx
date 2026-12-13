import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Ambulance, Clock, HeartPulse, Siren, Stethoscope } from 'lucide-react'
import { Alert, Button, Card, EmptyState, PageHeader, SkeletonList, Stat } from '@/components/ui'
import { Failure } from '@/components/ui/api-data'
import { EMERGENCY_TYPE_LABEL } from '@/data/emergencies'
import { useApiQuery } from '@/hooks/useApiQuery'
import { formatTime } from '@/lib/format'
import { useCan } from '@/state/session'
import { useStoreRaw } from '@/state/store'
import { toEmergency, type ApiEmergencyRecord } from '@/services/emergencies'
import { EmergencyStatusBadge, SEVERITY_ORDER, SeverityBadge, durationLabel, isActive, minutesBetween, patientOf } from './shared'

export default function EmergPainel() {
  const result = useApiQuery<ApiEmergencyRecord[]>('/emergencias', {}, true)
  const emergencies = useMemo(() => result.data?.map((record) => toEmergency(record)) ?? [], [result.data])
  const { setData } = useStoreRaw()
  const can = useCan()
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (result.data) setData((current) => ({ ...current, emergencies }))
  }, [result.data, setData, emergencies])

  const active = useMemo(() => emergencies.filter(isActive).sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || +new Date(a.openedAt) - +new Date(b.openedAt)), [emergencies])
  const waiting = active.filter((e) => e.status === 'aberta')
  const critical = active.filter((e) => e.severity === 'critica')
  const today = new Date().toDateString()
  const resolvedToday = emergencies.filter((e) => e.status === 'resolvida' && e.closedAt && new Date(e.closedAt).toDateString() === today).length

  return (
    <>
      <PageHeader
        title="Emergências"
        description="Acione a equipe, acompanhe cada atendimento em tempo real e mantenha o registro completo do que foi feito."
        actions={
          can('emergencia.manage') ? (
            <Button variant="danger" size="lg" to="/modulos/emergencias/nova" leftIcon={<Siren className="size-6" />}>Acionar emergência</Button>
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
          {waiting.length > 0 && (
            <Alert tone="danger" title={`${waiting.length === 1 ? '1 emergência aguarda' : `${waiting.length} emergências aguardam`} atendimento da equipe`}>
              Abra o chamado e use “Assumir atendimento” para que a equipe saiba quem está respondendo.
            </Alert>
          )}
          <ul className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            <li className="flex"><Stat label="Chamados ativos" value={active.length} hint={critical.length ? `${critical.length} crítico(s)` : 'Nenhum crítico'} icon={<Siren />} tone={critical.length ? 'danger' : 'orange'} /></li>
            <li className="flex"><Stat label="Aguardando equipe" value={waiting.length} hint="Ninguém assumiu ainda" icon={<Clock />} tone={waiting.length ? 'danger' : 'ok'} /></li>
            <li className="flex"><Stat label="Em atendimento" value={active.filter((e) => e.status === 'em_atendimento').length} hint="Com responsável definido" icon={<Stethoscope />} tone="petrol" /></li>
            <li className="flex"><Stat label="Encerradas hoje" value={resolvedToday} hint="Com desfecho registrado" icon={<HeartPulse />} tone="ok" /></li>
          </ul>

          {active.length === 0 ? (
            <EmptyState icon={<Ambulance />} title="Nenhuma emergência ativa" description="Quando uma emergência for acionada, ela aparece aqui com prioridade pela gravidade." action={can('emergencia.manage') ? <Button variant="danger" to="/modulos/emergencias/nova" leftIcon={<Siren className="size-5" />}>Acionar emergência</Button> : undefined} />
          ) : (
            <ul className="space-y-3" aria-label="Chamados ativos">
              {active.map((e) => {
                const p = patientOf(e.patientId)
                return (
                  <li key={e.id}>
                    <Link to={`/modulos/emergencias/${e.id}`} data-surface className="block rounded-[var(--r-lg)] border-2 border-line bg-surface p-4 shadow-1 transition hover:border-line-strong hover:shadow-2 sm:p-5" style={e.severity === 'critica' ? { borderColor: 'var(--danger)' } : undefined}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <SeverityBadge severity={e.severity} />
                            <EmergencyStatusBadge status={e.status} />
                          </div>
                          <h3 className="mt-2 font-display text-xl font-extrabold text-ink">{EMERGENCY_TYPE_LABEL[e.type]} · {p?.name ?? e.patientName ?? 'Pessoa não identificada'}</h3>
                          <p className="text-ink-2">{e.location}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-display text-2xl font-extrabold tabular-nums text-ink">{durationLabel(minutesBetween(e.openedAt))}</p>
                          <p className="text-sm text-ink-3">desde as {formatTime(e.openedAt)}</p>
                        </div>
                      </div>
                      <p className="mt-3 line-clamp-2 text-ink-2">{e.description}</p>
                      <p className="mt-2 text-sm text-ink-3">{e.responder ? `Responsável: ${e.responder}` : 'Sem responsável'}{e.samuCalledAt ? ' · SAMU acionado' : ''}{e.familyNotifiedAt ? ' · Família avisada' : ''}</p>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
          <Card>
            <p className="text-sm text-ink-2">Em risco de vida, ligue primeiro para o SAMU (192) e depois registre aqui. Os números institucionais estão na aba Contatos de emergência.</p>
          </Card>
        </div>
      )}
    </>
  )
}
