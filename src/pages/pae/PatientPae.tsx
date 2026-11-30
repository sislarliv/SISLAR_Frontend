import { Link } from 'react-router'
import { ArrowRight, ClipboardList, FilePlus2, ListChecks } from 'lucide-react'
import type { Pae, PaeStatus } from '@/lib/types'
import { formatDate, plural } from '@/lib/format'
import { DENIED_REASON } from '@/lib/permissions'
import { useParamPatient } from '@/components/domain/patient'
import { useCollection, usePatientRecords } from '@/state/store'
import { useCan } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { ActionStatusBadge, PaeStatusBadge, effStatus, nextAction, paeProgress, staffNames, templateName } from './pae-utils'
import { Button, Card, EmptyState, ErrorState, NoPermission, ProgressBar, SectionTitle, SkeletonList } from '@/components/ui'

const GROUPS: { status: PaeStatus; title: string }[] = [
  { status: 'ativo', title: 'Ativos' },
  { status: 'em_revisao', title: 'Em revisão' },
  { status: 'rascunho', title: 'Rascunhos' },
  { status: 'encerrado', title: 'Encerrados' },
]

export default function PatientPae() {
  const can = useCan()
  const patient = useParamPatient()
  const { paes } = usePatientRecords(patient?.id)
  const [templates] = useCollection('paeTemplates')
  const { status, retry } = useLoadState(`pae:patient:${patient?.id}`)

  if (!can('pae.view')) return <NoPermission what="o PAE deste idoso" />
  if (!patient) return <EmptyState title="Idoso não encontrado" />
  const base = `/prontuarios/${patient.id}/pae`
  const createBtn = (
    <Button leftIcon={<FilePlus2 className="size-5" />} to={`${base}/novo`} lockedReason={can('pae.create') ? undefined : DENIED_REASON}>
      Criar PAE
    </Button>
  )
  if (status === 'loading') return <SkeletonList count={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (paes.length === 0)
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="Nenhum PAE para este idoso"
        description="O PAE organiza as ações da equipe a partir de um modelo da instituição."
        action={createBtn}
      />
    )

  const pending = paes
    .filter((p) => p.status === 'ativo' || p.status === 'em_revisao')
    .flatMap((p) => p.actions.filter((a) => a.status !== 'concluida').map((a) => ({ pae: p, action: a })))
    .sort((a, b) => +new Date(a.action.dueDate) - +new Date(b.action.dueDate))

  return (
    <div className="space-y-6">
      <SectionTitle title="PAE" description="Planos de ação da equipe para este idoso." action={createBtn} />

      {pending.length > 0 && (
        <Card>
          <SectionTitle level={3} icon={<ListChecks />} title="Ações pendentes" description={plural(pending.length, 'ação aguardando execução', 'ações aguardando execução')} />
          <ul className="divide-y divide-line">
            {pending.slice(0, 6).map(({ pae, action }) => (
              <li key={action.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="font-medium text-ink">{action.title}</p>
                  <p className="text-sm text-ink-2">
                    {pae.title} · prazo {formatDate(action.dueDate)}
                  </p>
                </div>
                <ActionStatusBadge status={effStatus(action)} />
                <Link to={`${base}/${pae.id}`} className="inline-flex min-h-[var(--tap)] items-center gap-1 rounded-[var(--r-md)] px-3 font-semibold text-primary hover:bg-primary-soft">
                  Registrar execução <ArrowRight className="size-4" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          {pending.length > 6 && <p className="mt-2 text-sm text-ink-3">Mais {pending.length - 6} ações nos PAEs abaixo.</p>}
        </Card>
      )}

      {GROUPS.map((g) => {
        const list = paes.filter((p) => p.status === g.status)
        if (list.length === 0) return null
        return (
          <section key={g.status} aria-label={g.title}>
            <h3 className="mb-3 font-display text-lg font-bold text-ink">
              {g.title} <span className="text-ink-3">({list.length})</span>
            </h3>
            <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {list.map((p) => (
                <li key={p.id}>
                  <PaeCard pae={p} href={`${base}/${p.id}`} modelo={templateName(templates, p.templateId)} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}

function PaeCard({ pae, href, modelo }: { pae: Pae; href: string; modelo: string }) {
  const pr = paeProgress(pae)
  const next = nextAction(pae)
  return (
    <Link to={href} data-surface className="flex h-full flex-col gap-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 transition hover:border-line-strong hover:shadow-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-display text-lg font-bold text-ink">{pae.title}</h4>
          <p className="text-sm text-ink-3">
            Modelo: {modelo} · versão do modelo {pae.templateVersion} · PAE v{pae.currentVersion}
          </p>
        </div>
        <PaeStatusBadge status={pae.status} />
      </div>
      <div>
        <p className="mb-1 text-sm font-semibold text-ink-2">
          {pr.done} de {pr.total} ações concluídas
        </p>
        <ProgressBar value={pr.pct} label={`Progresso: ${pr.pct}%`} />
      </div>
      {pae.status !== 'encerrado' && next && (
        <p className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
          Próxima: <span className="font-medium text-ink">{next.title}</span> · prazo {formatDate(next.dueDate)}
          <ActionStatusBadge status={effStatus(next)} />
        </p>
      )}
      <p className="mt-auto text-sm text-ink-3">Responsáveis: {staffNames(pae.responsibleIds)}</p>
    </Link>
  )
}
