import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Activity, AlertTriangle, ArrowRight, BookOpenCheck, ClipboardList, FileText, FilePen, FolderHeart, HeartPulse, Siren, Stethoscope } from 'lucide-react'
import { useSession } from '@/state/session'
import { useCollection } from '@/state/store'
import { useLoadState } from '@/hooks/useLoadState'
import { PATIENTS, getPatient } from '@/data/patients'
import { staffName } from '@/data/staff'
import { popValidity } from '@/data/pop'
import { MODULE_NAV } from '@/components/layout/nav-items'
import { profilesLabel } from '@/lib/permissions'
import { diffDays, formatTime, relativeTime, dayLabel, cx } from '@/lib/format'
import { Badge, Card, DemoTag, SectionTitle, Stat } from '@/components/ui/display'
import { Button } from '@/components/ui/button'
import { ErrorState, SkeletonList, EmptyState } from '@/components/ui/feedback'
import { PatientLine, PatientStatusBadge } from '@/components/domain'
import { Timeline, TimelineItem } from '@/components/ui/timeline'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

function Shortcut({ to, icon, title, text }: { to: string; icon: ReactNode; title: string; text: string }) {
  return (
    <Link to={to} data-surface className="group flex items-center gap-4 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 transition hover:border-primary hover:shadow-2">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-[var(--r-md)] bg-primary text-primary-ink [&>svg]:size-6" aria-hidden>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display font-bold text-ink">{title}</span>
        <span className="block text-sm text-ink-2">{text}</span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-ink-3 transition group-hover:translate-x-1 group-hover:text-primary" aria-hidden />
    </Link>
  )
}

export default function Dashboard() {
  const { user, can, hasRole } = useSession()
  const { status, retry } = useLoadState('dashboard', 600)
  const [evolutions] = useCollection('evolutions')
  const [vitals] = useCollection('vitals')
  const [occurrences] = useCollection('occurrences')
  const [documents] = useCollection('documents')
  const [paes] = useCollection('paes')
  const [pops] = useCollection('pops')

  const d = useMemo(() => {
    const todayVitals = vitals.filter((v) => diffDays(v.at) === 0)
    const open = occurrences.filter((o) => o.status !== 'encerrada')
    const lastEvo = new Map<string, number>()
    evolutions.forEach((e) => lastEvo.set(e.patientId, Math.max(lastEvo.get(e.patientId) ?? 0, +new Date(e.at))))
    const pending = PATIENTS.filter((p) => p.status !== 'hospital' && Date.now() - (lastEvo.get(p.id) ?? 0) > 24 * 3600 * 1000)
    const activePaes = paes.filter((p) => p.status === 'ativo' || p.status === 'em_revisao')
    const lateActions = activePaes.flatMap((p) => p.actions.filter((a) => a.status === 'atrasada' || (a.status !== 'concluida' && diffDays(a.dueDate) < 0)).map((a) => ({ pae: p, a })))
    const dueSoon = activePaes.flatMap((p) => p.actions.filter((a) => a.status !== 'concluida' && diffDays(a.dueDate) >= 0 && diffDays(a.dueDate) <= 2).map((a) => ({ pae: p, a })))
    const recentDocs = [...documents].filter((x) => x.status !== 'arquivado').sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 4)
    const recent = [
      ...evolutions.map((e) => ({ id: e.id, at: e.at, kind: 'Evolução', title: e.title, patientId: e.patientId, by: e.authorId, to: 'evolucao' })),
      ...occurrences.map((o) => ({ id: o.id, at: o.at, kind: 'Ocorrência', title: o.title, patientId: o.patientId, by: o.authorId, to: 'ocorrencias' })),
      ...documents.map((o) => ({ id: o.id, at: o.at, kind: 'Documento', title: o.name, patientId: o.patientId, by: o.authorId, to: 'documentos' })),
    ].sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, 6)
    const alerts = PATIENTS.filter((p) => p.status === 'cuidado_especial' || p.status === 'hospital' || open.some((o) => o.patientId === p.id && o.priority === 'atencao')).slice(0, 5)
    const popsDue = pops.filter((p) => ['vencido', 'vencendo'].includes(popValidity(p)))
    return { todayVitals, open, pending, activePaes, lateActions, dueSoon, recentDocs, recent, alerts, popsDue, urgent: open.filter((o) => o.priority === 'atencao') }
  }, [evolutions, vitals, occurrences, documents, paes, pops])

  if (!user) return null
  const operational = hasRole('enfermagem', 'tecnico')
  const broad = hasRole('admin', 'gestor')

  return (
    <>
      <section className="on-dark relative mb-6 overflow-hidden rounded-[var(--r-xl)] bg-[image:var(--grad-hero)] bg-petrol-800 p-5 text-white shadow-3 sm:p-8">
        <div aria-hidden className="float-slow pointer-events-none absolute -right-10 -top-12 size-52 rounded-full bg-white/10 blur-sm sm:size-72" />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 right-24 size-48 rounded-full border-[26px] border-white/10" />
        <div className="relative max-w-2xl">
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-white/85">
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider">{profilesLabel(user.profiles)}</span>
            <span className="first-letter:uppercase">{new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          </p>
          <h1 className="mt-3 font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
            {greeting()}, {user.name.split(' ')[0].replace(/^(Dr\.|Dra\.)$/, user.name.split(' ')[1])}
          </h1>
          <p className="mt-2 text-base text-white/85 sm:text-lg">{operational ? 'Veja o que precisa de atenção agora no seu plantão.' : broad ? 'Visão geral do cuidado no Lar hoje.' : 'Atalhos para as áreas liberadas ao seu perfil.'}</p>
          {can('prontuario.view') && (
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link to="/prontuarios" className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-full bg-white px-5 font-bold text-petrol-800 shadow-2 transition hover:-translate-y-0.5">
                <FolderHeart className="size-5" aria-hidden /> Abrir prontuários
              </Link>
              <Link to="/pae" className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-full border border-white/35 bg-white/10 px-5 font-bold text-white transition hover:bg-white/20">
                <ClipboardList className="size-5" aria-hidden /> PAE
              </Link>
            </div>
          )}
        </div>
      </section>

      {!can('prontuario.view') && <NonClinicalHome />}

      {can('prontuario.view') && status === 'loading' && <SkeletonList count={3} />}
      {can('prontuario.view') && status === 'error' && <ErrorState onRetry={retry} />}
      {can('prontuario.view') && status === 'ready' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {operational ? (
              <>
                <Stat label="Evoluções pendentes" value={d.pending.length} hint="sem registro nas últimas 24 h" icon={<FilePen />} tone={d.pending.length ? 'warn' : 'ok'} />
                <Stat label="Sinais vitais hoje" value={d.todayVitals.length} hint="registros do dia" icon={<Activity />} tone="teal" />
                <Stat label="Ocorrências abertas" value={d.open.length} hint={d.urgent.length ? `${d.urgent.length} precisam de atenção hoje` : 'nenhuma urgente'} icon={<Siren />} tone={d.urgent.length ? 'orange' : 'petrol'} />
                <Stat label="PAEs ativos" value={d.activePaes.length} hint={`${d.lateActions.length} ações atrasadas`} icon={<ClipboardList />} tone="petrol" />
              </>
            ) : (
              <>
                <Stat label="Idosos acompanhados" value={PATIENTS.length} hint="moradores no Lar" icon={<FolderHeart />} tone="petrol" />
                <Stat label="Ocorrências abertas" value={d.open.length} hint={d.urgent.length ? `${d.urgent.length} precisam de atenção hoje` : 'nenhuma urgente'} icon={<Siren />} tone={d.urgent.length ? 'orange' : 'teal'} />
                <Stat label="PAEs ativos" value={d.activePaes.length} hint={`${d.lateActions.length} ações atrasadas`} icon={<ClipboardList />} tone="teal" />
                <Stat label="POPs a revisar" value={d.popsDue.length} hint="vencidos ou vencendo" icon={<BookOpenCheck />} tone={d.popsDue.length ? 'warn' : 'ok'} />
              </>
            )}
          </div>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="flex flex-col gap-6 [&>*:last-child]:flex-1">
              {operational ? (
                <Card>
                  <SectionTitle title="Evoluções pendentes" description="Moradores sem evolução registrada nas últimas 24 horas." action={<Button to="/prontuarios" variant="ghost" size="sm">Ver prontuários</Button>} />
                  {d.pending.length === 0 ? (
                    <EmptyState compact title="Tudo registrado" description="Todos os moradores têm evolução nas últimas 24 horas." />
                  ) : (
                    <ul className="mt-3 divide-y divide-line">
                      {d.pending.slice(0, 5).map((p) => (
                        <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <PatientLine patient={p} />
                          <Button size="sm" variant="soft" to={`/prontuarios/${p.id}/evolucao/nova`} lockedReason={can('evolucao.create') ? undefined : 'Seu perfil não registra evoluções.'}>
                            Registrar evolução
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {d.pending.length > 5 && <p className="mt-2 text-sm text-ink-3">e mais {d.pending.length - 5} moradores na lista de prontuários.</p>}
                </Card>
              ) : (
                <Card>
                  <SectionTitle title="Alertas assistenciais" description="Moradores que pedem atenção da equipe." />
                  <ul className="mt-3 divide-y divide-line">
                    {d.alerts.map((p) => (
                      <li key={p.id}>
                        <Link to={`/prontuarios/${p.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-surface-2/60">
                          <PatientLine patient={p} />
                          <PatientStatusBadge status={p.status} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              <Card>
                <SectionTitle title="Registros recentes" description="O que a equipe registrou por último." />
                <Timeline className="mt-4">
                  {d.recent.map((r, i) => {
                    const p = getPatient(r.patientId)
                    return (
                      <TimelineItem
                        key={r.id}
                        last={i === d.recent.length - 1}
                        icon={r.kind === 'Evolução' ? <Stethoscope /> : r.kind === 'Ocorrência' ? <AlertTriangle /> : <FileText />}
                        tone={r.kind === 'Ocorrência' ? 'orange' : r.kind === 'Documento' ? 'teal' : 'petrol'}
                        time={`${dayLabel(r.at)}, ${formatTime(r.at)}`}
                        badges={<Badge tone="neutral">{r.kind}</Badge>}
                        title={<Link to={`/prontuarios/${r.patientId}/${r.to}`} className="underline-offset-4 hover:underline">{r.title}</Link>}
                        meta={`${p?.name ?? ''} · ${staffName(r.by)}`}
                      />
                    )
                  })}
                </Timeline>
              </Card>
            </div>

            <div className="flex flex-col gap-6 [&>*:last-child]:flex-1">
              {can('pae.view') && (
                <Card>
                  <SectionTitle title="PAE: ações que pedem atenção" action={<Button to="/pae" variant="ghost" size="sm">Abrir PAE</Button>} />
                  {d.lateActions.length + d.dueSoon.length === 0 ? (
                    <EmptyState compact title="Sem ações pendentes" />
                  ) : (
                    <ul className="mt-3 space-y-2">
                      {[...d.lateActions.map((x) => ({ ...x, late: true })), ...d.dueSoon.map((x) => ({ ...x, late: false }))].slice(0, 5).map(({ pae, a, late }) => (
                        <li key={a.id}>
                          <Link to={`/prontuarios/${pae.patientId}/pae/${pae.id}`} className="block rounded-[var(--r-md)] border border-line p-3 hover:border-primary">
                            <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
                              {a.title} <Badge tone={late ? 'danger' : 'warn'} icon={late ? <AlertTriangle /> : undefined}>{late ? 'Atrasada' : 'Vence em breve'}</Badge>
                            </p>
                            <p className="text-sm text-ink-2">{getPatient(pae.patientId)?.name} · {staffName(a.responsibleId)}</p>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
              <Card>
                <SectionTitle title="Ocorrências abertas" action={<Button to="/prontuarios" variant="ghost" size="sm">Prontuários</Button>} />
                {d.open.length === 0 ? (
                  <EmptyState compact title="Nenhuma ocorrência aberta" />
                ) : (
                  <ul className="mt-3 space-y-2">
                    {d.open.slice(0, 4).map((o) => (
                      <li key={o.id}>
                        <Link to={`/prontuarios/${o.patientId}/ocorrencias`} className="block rounded-[var(--r-md)] border border-line p-3 hover:border-primary">
                          <p className="flex flex-wrap items-center gap-2 font-bold text-ink">
                            {o.title} {o.priority === 'atencao' && <Badge tone="orange" icon={<HeartPulse />}>Atenção hoje</Badge>}
                          </p>
                          <p className="text-sm text-ink-2">{getPatient(o.patientId)?.name} · {relativeTime(o.at)}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
              {can('documento.view') && (
                <Card>
                  <SectionTitle title="Documentos recentes" />
                  <ul className="mt-3 divide-y divide-line">
                    {d.recentDocs.map((x) => (
                      <li key={x.id}>
                        <Link to={`/prontuarios/${x.patientId}/documentos`} className="flex items-start gap-3 py-3">
                          <FileText className="mt-0.5 size-5 shrink-0 text-teal-ink" aria-hidden />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-ink">{x.name}</span>
                            <span className="block text-sm text-ink-2">{getPatient(x.patientId)?.name} · {relativeTime(x.at)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>

          <section aria-labelledby="atalhos">
            <h2 id="atalhos" className="mb-3 font-display text-lg font-bold text-ink">Atalhos</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Shortcut to="/prontuarios" icon={<FolderHeart />} title="Prontuários" text="Buscar um morador" />
              {can('evolucao.create') && <Shortcut to="/prontuarios" icon={<FilePen />} title="Enfermagem" text="Registrar evolução" />}
              {can('pae.view') && <Shortcut to="/pae" icon={<ClipboardList />} title="PAE" text="Modelos e planos" />}
              {can('pop.view') && <Shortcut to="/pop" icon={<BookOpenCheck />} title="POP" text="Consulta rápida" />}
            </div>
          </section>
        </div>
      )}
    </>
  )
}

function NonClinicalHome() {
  const { can } = useSession()
  const items = MODULE_NAV.filter((m) => m.perm && can(m.perm))
  return (
    <div className="space-y-6">
      <Card>
        <SectionTitle title="Seu espaço no SISLAR" description="O seu perfil não acessa prontuários. Estas são as áreas liberadas para a sua função." />
        <div className={cx('mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3')}>
          {can('pop.view') && <Shortcut to="/pop" icon={<BookOpenCheck />} title="POP" text="Consultar procedimentos" />}
          {items.map((m) => (
            <Shortcut key={m.id} to={m.to} icon={<m.icon />} title={m.label} text="Módulo em desenvolvimento" />
          ))}
        </div>
      </Card>
    </div>
  )
}
