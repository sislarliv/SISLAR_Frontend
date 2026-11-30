import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, CheckCircle2, ClipboardList, FilePlus2, Layers, PlayCircle, RefreshCw, Search, ListChecks } from 'lucide-react'
import type { Pae, PaeStatus, PaeTemplate } from '@/lib/types'
import { formatDate, plural } from '@/lib/format'
import { DENIED_REASON } from '@/lib/permissions'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { Avatar, Button, Card, DataTable, EmptyState, ErrorState, PageHeader, ProgressBar, SegmentedControl, SelectInput, SkeletonList, Stat, TextInput, NoPermission } from '@/components/ui'
import NewTemplateSheet from './NewTemplateSheet'
import { ActionStatusBadge, PaeStatusBadge, StartPaeSheet, TemplateStatusBadge, effStatus, lateActions, nextAction, paeProgress, patientById, staffNames, templateName, PAE_STATUS_LABEL } from './pae-utils'

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function PaeHome() {
  const can = useCan()
  const [tab, setTab] = useState<'paes' | 'modelos'>('paes')
  const [start, setStart] = useState(false)
  const [newTpl, setNewTpl] = useState(false)
  return (
    <div>
      <PageHeader
        title="PAE — Planos de ação"
        description="Planos de ação da enfermagem e da equipe, criados a partir de modelos da instituição. Dados demonstrativos."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" leftIcon={<Layers className="size-5" />} onClick={() => setNewTpl(true)} lockedReason={can('pae.template.manage') ? undefined : DENIED_REASON}>
              Novo modelo
            </Button>
            <Button leftIcon={<FilePlus2 className="size-5" />} onClick={() => setStart(true)} lockedReason={can('pae.create') ? undefined : DENIED_REASON}>
              Criar PAE
            </Button>
          </div>
        }
      />
      <SegmentedControl
        label="Área do PAE"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'paes', label: 'PAEs dos idosos' },
          { value: 'modelos', label: 'Modelos' },
        ]}
        className="mb-5"
      />
      {tab === 'paes' ? <PaeList /> : can('pae.template.view') ? <TemplateList /> : <NoPermission what="os modelos de PAE" compact />}
      <StartPaeSheet open={start} onClose={() => setStart(false)} />
      <NewTemplateSheet open={newTpl} onClose={() => setNewTpl(false)} />
    </div>
  )
}

function PaeList() {
  const [paes] = useCollection('paes')
  const [templates] = useCollection('paeTemplates')
  const { status, retry } = useLoadState('pae:list')
  const [q, setQ] = useState('')
  const [st, setSt] = useState('')
  const [tpl, setTpl] = useState('')
  const [late, setLate] = useState(false)

  const stats = useMemo(() => {
    const now = new Date()
    const inMonth = (iso: string) => {
      const d = new Date(iso)
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
    }
    return {
      ativos: paes.filter((p) => p.status === 'ativo').length,
      atrasadas: paes.reduce((n, p) => n + lateActions(p).length, 0),
      revisao: paes.filter((p) => p.status === 'em_revisao').length,
      concluidas: paes.reduce((n, p) => n + p.actions.filter((a) => a.status === 'concluida' && a.executions.some((e) => inMonth(e.at))).length, 0),
    }
  }, [paes])

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    return paes
      .filter((p) => {
        const name = patientById(p.patientId)?.name ?? ''
        if (nq && !norm(name + ' ' + p.title).includes(nq)) return false
        if (st && p.status !== st) return false
        if (tpl && p.templateId !== tpl) return false
        if (late && lateActions(p).length === 0) return false
        return true
      })
      .sort((a, b) => lateActions(b).length - lateActions(a).length || (patientById(a.patientId)?.name ?? '').localeCompare(patientById(b.patientId)?.name ?? ''))
  }, [paes, q, st, tpl, late])

  if (status === 'loading') return <SkeletonList count={5} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (paes.length === 0)
    return <EmptyState icon={<ClipboardList />} title="Nenhum PAE criado ainda" description="Use o botão Criar PAE para iniciar um plano a partir de um modelo vigente." />

  const hasFilter = !!(q || st || tpl || late)
  return (
    <div className="space-y-5">
      <Card>
        <div className="grid grid-cols-1 gap-5 min-[480px]:grid-cols-2 lg:grid-cols-4">
          <Stat label="PAEs ativos" value={stats.ativos} icon={<PlayCircle />} tone="ok" />
          <Stat label="Ações atrasadas" value={stats.atrasadas} icon={<AlertTriangle />} tone={stats.atrasadas ? 'danger' : 'neutral'} />
          <Stat label="Em revisão" value={stats.revisao} icon={<RefreshCw />} tone="warn" />
          <Stat label="Ações concluídas no mês" value={stats.concluidas} icon={<CheckCircle2 />} tone="teal" />
        </div>
      </Card>

      <Card>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr_1fr]">
          <TextInput hideOptional label="Buscar" placeholder="Nome do idoso ou título do PAE" value={q} onChange={(e) => setQ(e.target.value)} icon={<Search className="size-5" />} />
          <SelectInput hideOptional label="Situação" placeholder="Todas" value={st} onChange={(e) => setSt(e.target.value)} options={(Object.keys(PAE_STATUS_LABEL) as PaeStatus[]).map((s) => ({ value: s, label: PAE_STATUS_LABEL[s] }))} />
          <SelectInput hideOptional label="Modelo" placeholder="Todos" value={tpl} onChange={(e) => setTpl(e.target.value)} options={templates.map((t) => ({ value: t.id, label: t.name }))} />
        </div>
        <label className="mt-3 flex min-h-[var(--tap)] cursor-pointer items-center gap-3">
          <input type="checkbox" checked={late} onChange={(e) => setLate(e.target.checked)} className="size-5 accent-[var(--color-primary)]" />
          <span className="font-semibold text-ink">Com ações atrasadas</span>
        </label>
      </Card>

      <p className="text-sm font-semibold text-ink-2" role="status">
        {plural(rows.length, 'PAE encontrado', 'PAEs encontrados')}
      </p>

      {rows.length === 0 ? (
        <EmptyState
          icon={<Search />}
          title="Nenhum PAE com esses filtros"
          description="Tente buscar por outro nome ou limpar os filtros."
          action={
            hasFilter ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setQ('')
                  setSt('')
                  setTpl('')
                  setLate(false)
                }}
              >
                Limpar filtros
              </Button>
            ) : undefined
          }
        />
      ) : (
        <DataTable<Pae>
          caption="PAEs dos idosos"
          rows={rows}
          rowKey={(p) => p.id}
          href={(p) => `/prontuarios/${p.patientId}/pae/${p.id}`}
          columns={[
            { key: 'pat', header: 'Idoso', cell: (p) => <PatientCell pae={p} /> },
            { key: 'pae', header: 'PAE', cell: (p) => <PaeCell pae={p} templates={templates} /> },
            { key: 'st', header: 'Situação', cell: (p) => <PaeStatusBadge status={p.status} /> },
            { key: 'prog', header: 'Progresso', className: 'min-w-36', cell: (p) => <Progress pae={p} /> },
            { key: 'next', header: 'Próxima ação', cell: (p) => <Next pae={p} /> },
            { key: 'resp', header: 'Responsáveis', className: 'max-w-48', cell: (p) => <span className="line-clamp-2 text-sm text-ink-2">{staffNames(p.responsibleIds)}</span> },
          ]}
          renderCard={(p) => (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <PatientCell pae={p} />
                <PaeStatusBadge status={p.status} />
              </div>
              <PaeCell pae={p} templates={templates} />
              <Progress pae={p} />
              <Next pae={p} />
              <p className="text-sm text-ink-3">Responsáveis: {staffNames(p.responsibleIds)}</p>
            </div>
          )}
        />
      )}
    </div>
  )
}

function PatientCell({ pae }: { pae: Pae }) {
  const pt = patientById(pae.patientId)
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={pt?.name ?? '?'} size="sm" />
      <span className="min-w-0 truncate font-display font-bold text-ink">{pt?.name ?? 'Idoso não encontrado'}</span>
    </span>
  )
}
function PaeCell({ pae, templates }: { pae: Pae; templates: PaeTemplate[] }) {
  return (
    <span className="block min-w-0">
      <span className="block font-semibold text-ink">{pae.title}</span>
      <span className="block text-sm text-ink-3">
        Modelo: {templateName(templates, pae.templateId)} · versão {pae.templateVersion}
      </span>
    </span>
  )
}

function Progress({ pae }: { pae: Pae }) {
  const pr = paeProgress(pae)
  return (
    <span className="block">
      <span className="mb-1 block text-sm font-semibold text-ink-2">
        {pr.done} de {pr.total} ações concluídas
      </span>
      <ProgressBar value={pr.pct} label={`Progresso do PAE: ${pr.pct}%`} tone={lateActions(pae).length ? 'warn' : 'teal'} />
    </span>
  )
}
function Next({ pae }: { pae: Pae }) {
  const n = nextAction(pae)
  if (pae.status === 'encerrado') return <span className="text-sm text-ink-3">PAE encerrado</span>
  if (!n) return <span className="text-sm text-ink-3">Todas as ações concluídas</span>
  return (
    <span className="block min-w-0 space-y-1">
      <span className="line-clamp-2 block text-sm text-ink">{n.title}</span>
      <span className="flex flex-wrap items-center gap-2 text-sm text-ink-2">
        Prazo: {formatDate(n.dueDate)}
        <ActionStatusBadge status={effStatus(n)} />
      </span>
    </span>
  )
}

function TemplateList() {
  const [templates] = useCollection('paeTemplates')
  const [paes] = useCollection('paes')
  const { status, retry } = useLoadState('pae:templates')
  if (status === 'loading') return <SkeletonList count={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (templates.length === 0) return <EmptyState icon={<Layers />} title="Nenhum modelo cadastrado" description="Os modelos definem os campos e as ações de cada tipo de PAE." />
  return (
    <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {templates.map((t) => (
        <li key={t.id}>
          <Link to={`/pae/modelos/${t.id}`} data-surface className="flex h-full flex-col gap-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 transition hover:border-line-strong hover:shadow-2 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              <TemplateStatusBadge status={t.status} />
              <span className="text-sm font-bold text-ink-2">Versão {t.version}</span>
            </div>
            <h3 className="font-display text-lg font-bold text-ink">{t.name}</h3>
            <p className="text-ink-2">{t.description}</p>
            <dl className="mt-auto space-y-1 text-sm text-ink-2">
              <div className="flex items-center gap-2">
                <ListChecks className="size-4 shrink-0 text-teal-ink" aria-hidden />
                <dt className="sr-only">Ações</dt>
                <dd>{plural(t.actions.length, 'ação', 'ações')} · {plural(paes.filter((p) => p.templateId === t.id).length, 'PAE criado', 'PAEs criados')}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Responsáveis: </dt>
                <dd className="inline">{staffNames(t.responsibleIds)}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">Última atualização: </dt>
                <dd className="inline">{formatDate(t.updatedAt)}</dd>
              </div>
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  )
}

