import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardList, Droplet, FileText, HeartPulse, History, Lock, NotebookPen, ShieldAlert, Activity, Target, Info } from 'lucide-react'
import { VITAL_REFERENCE, type VitalRecord } from '@/lib/types'
import type { Permission } from '@/lib/permissions'
import { DENIED_REASON } from '@/lib/permissions'
import { formatDateTime, plural, relativeTime, formatDate } from '@/lib/format'
import { staffName } from '@/data/staff'
import { useCan } from '@/state/session'
import { usePatientRecords } from '@/state/store'
import { Badge, Button, Card, ProgressBar } from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'

function Block({ title, icon, perm, children, to, linkLabel, className }: { title: string; icon: ReactNode; perm?: Permission; children: ReactNode; to?: string; linkLabel?: string; className?: string }) {
  const can = useCan()
  const allowed = !perm || can(perm)
  return (
    <Card className={`flex flex-col ${className ?? ''}`}>
      <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-ink">
        <span className="text-teal-ink [&>svg]:size-5" aria-hidden>
          {icon}
        </span>
        {title}
      </h2>
      <div className="flex-1">
        {allowed ? (
          children
        ) : (
          <p className="flex items-start gap-2 rounded-[var(--r-md)] bg-surface-2 px-3.5 py-2.5 text-sm text-ink-2">
            <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>Seu perfil não tem acesso a esta área do prontuário. {DENIED_REASON}</span>
          </p>
        )}
      </div>
      {allowed && to && linkLabel && (
        <Link to={to} className="-mx-2 mt-3 inline-flex min-h-[var(--tap)] items-center gap-1.5 self-start rounded-[var(--r-md)] px-2 font-semibold text-primary hover:bg-primary-soft">
          {linkLabel} <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </Card>
  )
}

const none = (t: string) => <p className="text-base text-ink-3">{t}</p>

function VitalLine({ label, icon, rec, inRange, value }: { label: string; icon: ReactNode; rec?: VitalRecord; inRange?: boolean; value?: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[var(--r-md)] bg-surface-2 p-3">
      <span className="mt-0.5 text-teal-ink [&>svg]:size-5" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink-3">{label}</p>
        {rec ? (
          <>
            <p className="font-display text-xl font-extrabold tabular-nums text-ink">{value}</p>
            <p className="text-sm text-ink-3">
              {formatDateTime(rec.at)} · {relativeTime(rec.at)}
            </p>
            <div className="mt-1.5">
              {inRange ? (
                <Badge tone="ok" icon={<CheckCircle2 />}>
                  Dentro da faixa configurada
                </Badge>
              ) : (
                <Badge tone="warn" icon={<AlertTriangle />}>
                  Fora da faixa configurada
                </Badge>
              )}
            </div>
          </>
        ) : (
          <p className="text-base text-ink-3">Sem aferição registrada.</p>
        )}
      </div>
    </div>
  )
}

export default function Resumo() {
  const patient = useParamPatient()
  const can = useCan()
  const rec = usePatientRecords(patient?.id)
  if (!patient) return null
  const base = `/prontuarios/${patient.id}`

  const lastEvo = rec.evolutions.find((e) => e.status === 'finalizado')
  const lastPa = rec.vitals.find((v) => v.kind === 'pa')
  const lastGl = rec.vitals.find((v) => v.kind === 'glicemia')
  const docs = rec.documents.filter((d) => d.status !== 'arquivado').slice(0, 3)
  const openOcc = rec.occurrences.filter((o) => o.status !== 'encerrada')
  const plan = rec.carePlans.find((c) => c.status === 'ativo')
  const paes = rec.paes.filter((p) => p.status === 'ativo' || p.status === 'em_revisao')
  const pending = paes.flatMap((p) => p.actions.filter((a) => a.status !== 'concluida').map((a) => ({ ...a, paeTitle: p.title }))).sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  // Último registro entre os tipos que o perfil pode ver
  const candidates: { at: string; label: string; icon: ReactNode; text: string }[] = []
  if (can('evolucao.view') && lastEvo) candidates.push({ at: lastEvo.at, label: 'Evolução', icon: <NotebookPen />, text: lastEvo.title })
  if (can('vitais.view') && rec.vitals[0]) {
    const v = rec.vitals[0]
    candidates.push({ at: v.at, label: v.kind === 'pa' ? 'Pressão arterial' : 'Glicemia', icon: <HeartPulse />, text: v.kind === 'pa' ? `${v.systolic}/${v.diastolic} mmHg` : `${v.glucose} mg/dL` })
  }
  if (can('ocorrencia.view') && rec.occurrences[0]) candidates.push({ at: rec.occurrences[0].at, label: 'Ocorrência', icon: <AlertTriangle />, text: rec.occurrences[0].title })
  if (can('documento.view') && rec.documents[0]) candidates.push({ at: rec.documents[0].at, label: 'Documento', icon: <FileText />, text: rec.documents[0].name })
  candidates.sort((a, b) => +new Date(b.at) - +new Date(a.at))
  const latest = candidates[0]

  const paOk = lastPa ? (lastPa.systolic ?? 0) >= VITAL_REFERENCE.systolic.min && (lastPa.systolic ?? 0) <= VITAL_REFERENCE.systolic.max && (lastPa.diastolic ?? 0) >= VITAL_REFERENCE.diastolic.min && (lastPa.diastolic ?? 0) <= VITAL_REFERENCE.diastolic.max : undefined
  const glOk = lastGl ? (lastGl.glucose ?? 0) >= VITAL_REFERENCE.glucose.min && (lastGl.glucose ?? 0) <= VITAL_REFERENCE.glucose.max : undefined

  const quick = [
    { label: 'Registrar evolução', to: `${base}/evolucao/nova`, perm: 'evolucao.create' as const, icon: <NotebookPen className="size-5" /> },
    { label: 'Registrar sinal', to: `${base}/sinais-vitais?novo=1`, perm: 'vitais.create' as const, icon: <HeartPulse className="size-5" /> },
    { label: 'Adicionar ocorrência', to: `${base}/ocorrencias?nova=1`, perm: 'ocorrencia.create' as const, icon: <AlertTriangle className="size-5" /> },
  ].filter((a) => can(a.perm))

  return (
    <div className="space-y-4">
      {quick.length > 0 && (
        <div className="flex flex-wrap gap-2 md:hidden" aria-label="Ações rápidas">
          {quick.map((a) => (
            <Button key={a.label} to={a.to} variant="secondary" size="sm" leftIcon={a.icon}>
              {a.label}
            </Button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Block title="Alertas assistenciais" icon={<ShieldAlert />} to={`${base}/dados`} linkLabel="Ver dados assistenciais" className="xl:col-span-1">
          {patient.alerts.length === 0 ? (
            none('Nenhum alerta cadastrado.')
          ) : (
            <ul className="space-y-2">
              {patient.alerts.map((a) => (
                <li key={a.id} className="flex items-start gap-2">
                  <Badge tone={a.kind === 'alergia' ? 'danger' : a.kind === 'mobilidade' || a.kind === 'alimentacao' ? 'warn' : 'neutral'} icon={a.kind === 'alergia' ? <ShieldAlert /> : <Info />}>
                    {a.kind === 'alergia' ? 'Alergia' : a.kind === 'mobilidade' ? 'Mobilidade' : a.kind === 'alimentacao' ? 'Alimentação' : a.kind === 'comportamento' ? 'Preferência' : 'Outro'}
                  </Badge>
                  <span className="min-w-0 text-base text-ink">{a.label}</span>
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block title="Último registro" icon={<History />}>
          {latest ? (
            <div>
              <Badge tone="petrol" icon={latest.icon}>
                {latest.label}
              </Badge>
              <p className="mt-2 font-semibold text-ink">{latest.text}</p>
              <p className="text-sm text-ink-3">
                {formatDateTime(latest.at)} · {relativeTime(latest.at)}
              </p>
            </div>
          ) : (
            none('Nenhum registro assistencial ainda.')
          )}
        </Block>

        <Block title="Última evolução" icon={<NotebookPen />} perm="evolucao.view" to={`${base}/evolucao`} linkLabel="Ver linha evolutiva">
          {lastEvo ? (
            <div>
              <p className="font-semibold text-ink">{lastEvo.title}</p>
              <p className="text-sm text-ink-3">
                {formatDateTime(lastEvo.at)} · {staffName(lastEvo.authorId)}
              </p>
              <p className="mt-2 line-clamp-4 text-base text-ink-2">{lastEvo.description}</p>
            </div>
          ) : (
            none('Nenhuma evolução finalizada.')
          )}
        </Block>

        <Block title="Sinais vitais recentes" icon={<Activity />} perm="vitais.view" to={`${base}/sinais-vitais`} linkLabel="Ver sinais vitais">
          <div className="space-y-2">
            <VitalLine label="Pressão arterial" icon={<HeartPulse />} rec={lastPa} inRange={paOk} value={lastPa ? `${lastPa.systolic}/${lastPa.diastolic} mmHg` : undefined} />
            <VitalLine label="Glicemia" icon={<Droplet />} rec={lastGl} inRange={glOk} value={lastGl ? `${lastGl.glucose} mg/dL` : undefined} />
            <p className="text-xs text-ink-3">Faixas configuradas pela instituição, apenas para consulta. Não substituem avaliação profissional.</p>
          </div>
        </Block>

        <Block title="Documentos recentes" icon={<FileText />} perm="documento.view" to={`${base}/documentos`} linkLabel="Ver documentos">
          {docs.length === 0 ? (
            none('Nenhum documento anexado.')
          ) : (
            <ul className="space-y-2">
              {docs.map((d) => (
                <li key={d.id} className="rounded-[var(--r-md)] bg-surface-2 px-3 py-2">
                  <p className="break-words font-semibold text-ink">{d.name}</p>
                  <p className="text-sm text-ink-3">
                    {d.type} · {formatDate(d.at)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block title="Ocorrências abertas" icon={<AlertTriangle />} perm="ocorrencia.view" to={`${base}/ocorrencias`} linkLabel="Ver ocorrências">
          {openOcc.length === 0 ? (
            <p className="flex items-center gap-2 text-base text-ink-2">
              <CheckCircle2 className="size-5 text-ok-ink" aria-hidden /> Nenhuma ocorrência aberta.
            </p>
          ) : (
            <ul className="space-y-2">
              <li className="text-sm font-semibold text-ink-2">{plural(openOcc.length, 'ocorrência em aberto', 'ocorrências em aberto')}</li>
              {openOcc.slice(0, 3).map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-2 rounded-[var(--r-md)] bg-surface-2 px-3 py-2">
                  <span className="min-w-0 flex-1 font-semibold text-ink">{o.title}</span>
                  {o.priority === 'atencao' && (
                    <Badge tone="orange" icon={<AlertTriangle />}>
                      Atenção hoje
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Block>

        <Block title="Plano de cuidado ativo" icon={<Target />} perm="plano.view" to={`${base}/planos`} linkLabel="Ver planos de cuidado">
          {plan ? (
            (() => {
              const done = plan.actions.filter((a) => a.done).length
              const pct = plan.actions.length ? (done / plan.actions.length) * 100 : 0
              return (
                <div>
                  <p className="font-semibold text-ink">{plan.title}</p>
                  <p className="text-sm text-ink-3">
                    {plan.area} · até {formatDate(plan.end)}
                  </p>
                  <div className="mt-3">
                    <ProgressBar value={pct} label="Ações do plano concluídas" />
                    <p className="mt-1.5 text-sm text-ink-2">
                      {done} de {plan.actions.length} ações concluídas
                    </p>
                  </div>
                </div>
              )
            })()
          ) : (
            none('Nenhum plano de cuidado ativo.')
          )}
        </Block>

        <Block title="PAE e ações pendentes" icon={<ClipboardList />} perm="pae.view" to={`${base}/pae`} linkLabel="Ver PAE">
          {paes.length === 0 ? (
            none('Nenhum PAE ativo para este morador.')
          ) : (
            <div>
              <p className="font-semibold text-ink">{paes[0].title}</p>
              <p className="mb-2 text-sm text-ink-3">
                Versão {paes[0].currentVersion} · {plural(pending.length, 'ação pendente', 'ações pendentes')}
              </p>
              <ul className="space-y-2">
                {pending.slice(0, 3).map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-2 rounded-[var(--r-md)] bg-surface-2 px-3 py-2">
                    <span className="min-w-0 flex-1 text-base text-ink">{a.title}</span>
                    <Badge tone={a.status === 'atrasada' ? 'danger' : 'neutral'} icon={a.status === 'atrasada' ? <AlertTriangle /> : undefined}>
                      {a.status === 'atrasada' ? 'Atrasada' : `Prazo ${formatDate(a.dueDate)}`}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Block>
      </div>
    </div>
  )
}
