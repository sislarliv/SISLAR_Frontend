import { useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { ClipboardList, GitBranchPlus, History, Lock, NotebookPen, Plus, PlayCircle, RefreshCw } from 'lucide-react'
import type { Pae, PaeAction, PaeActionStatus, PaeReview, PaeTemplate } from '@/lib/types'
import { staffName } from '@/data/staff'
import { formatDate, formatDateTime, nowTimeInput, plural, todayInput, toISO, uid } from '@/lib/format'
import { DENIED_REASON } from '@/lib/permissions'
import { useParamPatient } from '@/components/domain/patient'
import { useCollection } from '@/state/store'
import { useCan, useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useLoadState } from '@/hooks/useLoadState'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { Alert, Badge, Button, Card, ConfirmDialog, Disclosure, EmptyState, ErrorState, KeyValue, NoPermission, PageHeader, ProgressBar, ReadOnlyNotice, SectionTitle, SelectInput, Sheet, SkeletonList, Tabs, TextInput, Textarea, useToast } from '@/components/ui'
import { ActionStatusBadge, PaeStatusBadge, delay, effStatus, lateActions, paeProgress, staffNames, staffOptions } from './pae-utils'

type TabId = 'acoes' | 'dados' | 'versoes' | 'revisao'

const toInput = (iso: string) => {
  const d = new Date(iso)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
const dueISO = (date: string) => new Date(`${date}T12:00:00`).toISOString()

export default function PaeDetail() {
  const { paeId } = useParams()
  const patient = useParamPatient()
  const [paes, setPaes] = useCollection('paes')
  const [templates] = useCollection('paeTemplates')
  const { status, retry } = useLoadState(`pae:detail:${paeId}`)
  const [tab, setTab] = useState<TabId>('acoes')
  const canView = useCan()('pae.view')
  const base = `/prontuarios/${patient?.id}/pae`
  const pae = paes.find((p) => p.id === paeId && p.patientId === patient?.id)
  const tpl = templates.find((t) => t.id === pae?.templateId)
  const update = (id: string, fn: (p: Pae) => Pae) => setPaes((l) => l.map((p) => (p.id === id ? fn(p) : p)))

  if (!canView) return <NoPermission what="o PAE" />
  if (status === 'loading') return <SkeletonList count={4} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (!patient || !pae)
    return (
      <EmptyState
        icon={<ClipboardList />}
        title="PAE não encontrado"
        description="O endereço pode estar incorreto ou este PAE não pertence a este idoso."
        action={
          <Button to={patient ? base : '/pae'} variant="secondary">
            Voltar aos PAEs
          </Button>
        }
      />
    )

  const pr = paeProgress(pae)
  const late = lateActions(pae).length
  const closed = pae.status === 'encerrado'
  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[{ label: patient.name, to: `/prontuarios/${patient.id}` }, { label: 'PAE', to: base }, { label: pae.title }]}
        title={pae.title}
        eyebrow={
          <span className="inline-flex flex-wrap items-center gap-2">
            <PaeStatusBadge status={pae.status} />
            <Badge tone="neutral">PAE v{pae.currentVersion}</Badge>
          </span>
        }
        description={`Modelo: ${tpl?.name ?? 'removido'} · versão ${pae.templateVersion} do modelo`}
      />
      <Card>
        <KeyValue
          cols={3}
          items={[
            { label: 'Início', value: formatDate(pae.startDate) },
            { label: 'Prazo final das ações', value: pae.actions.length ? formatDate([...pae.actions].sort((a, b) => +new Date(b.dueDate) - +new Date(a.dueDate))[0].dueDate) : 'Sem ações' },
            { label: 'Responsáveis', value: staffNames(pae.responsibleIds) },
          ]}
        />
        <div className="mt-4">
          <p className="mb-1 text-sm font-semibold text-ink-2">
            {pr.done} de {pr.total} ações concluídas ({pr.pct}%){late > 0 && ` · ${plural(late, 'ação atrasada', 'ações atrasadas')}`}
          </p>
          <ProgressBar value={pr.pct} label={`Progresso geral do PAE: ${pr.pct}%`} tone={late ? 'warn' : 'teal'} />
        </div>
        {closed && (
          <div className="mt-4">
            <ReadOnlyNotice>Este PAE foi encerrado e está bloqueado para novos registros. Consulte o histórico e as versões.</ReadOnlyNotice>
          </div>
        )}
      </Card>

      <Tabs
        label="Seções do PAE"
        active={tab}
        onChange={(id) => setTab(id as TabId)}
        items={[
          { id: 'acoes', label: 'Ações', count: pae.actions.length },
          { id: 'dados', label: 'Dados do PAE' },
          { id: 'versoes', label: 'Versões', count: pae.versions.length },
          { id: 'revisao', label: 'Revisão' },
        ]}
      />

      {tab === 'acoes' && <ActionsTab pae={pae} update={update} />}
      {tab === 'dados' && <DataTab pae={pae} tpl={tpl} />}
      {tab === 'versoes' && <VersionsTab pae={pae} tpl={tpl} update={update} />}
      {tab === 'revisao' && <ReviewTab pae={pae} tpl={tpl} update={update} goVersions={() => setTab('versoes')} />}
    </div>
  )
}

/* ------------------------------ Ações ------------------------------ */
function ActionsTab({ pae, update }: { pae: Pae; update: (id: string, fn: (p: Pae) => Pae) => void }) {
  const can = useCan()
  const [execId, setExecId] = useState<string | null>(null)
  const closed = pae.status === 'encerrado'
  const rascunho = pae.status === 'rascunho'
  const exec = pae.actions.find((a) => a.id === execId)
  const reason = closed ? 'PAE encerrado: somente leitura.' : rascunho ? 'Ative o PAE para registrar execuções.' : !can('pae.execute') ? DENIED_REASON : undefined
  return (
    <div className="space-y-3">
      {rascunho && <Alert tone="info" title="Este PAE é um rascunho">As ações só podem ser executadas depois que o PAE for ativado, na aba Revisão.</Alert>}
      {pae.actions.length === 0 && <EmptyState compact title="Este PAE não tem ações" />}
      <ul className="space-y-3">
        {pae.actions.map((a) => {
          const st = effStatus(a)
          return (
            <li key={a.id}>
              <Card as="div">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className="font-semibold text-ink">{a.title}</p>
                    <p className="mt-1 text-sm text-ink-2">
                      Responsável: {staffName(a.responsibleId)} · prazo {formatDate(a.dueDate)}
                    </p>
                  </div>
                  <ActionStatusBadge status={st} />
                </div>
                <div className="mt-3 space-y-2">
                  <Button size="sm" variant={st === 'concluida' ? 'secondary' : 'primary'} leftIcon={<NotebookPen className="size-4" />} lockedReason={reason} onClick={() => setExecId(a.id)} disabled={st === 'concluida'}>
                    Registrar execução
                  </Button>
                  {a.executions.length > 0 ? (
                    <Disclosure title={`Histórico de execuções (${a.executions.length})`}>
                      <ol className="space-y-3">
                        {[...a.executions].sort((x, y) => +new Date(y.at) - +new Date(x.at)).map((e) => (
                          <li key={e.id} className="border-l-2 border-line-strong pl-3">
                            <p className="text-sm font-semibold text-ink-2">
                              {formatDateTime(e.at)} · {staffName(e.byId)}
                            </p>
                            <p className="text-ink">{e.text}</p>
                          </li>
                        ))}
                      </ol>
                    </Disclosure>
                  ) : (
                    <p className="text-sm text-ink-3">Nenhuma execução registrada.</p>
                  )}
                </div>
              </Card>
            </li>
          )
        })}
      </ul>
      {exec && <ExecSheet key={exec.id} pae={pae} action={exec} onClose={() => setExecId(null)} update={update} />}
    </div>
  )
}

function ExecSheet({ pae, action, onClose, update }: { pae: Pae; action: PaeAction; onClose: () => void; update: (id: string, fn: (p: Pae) => Pae) => void }) {
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [text, setText] = useState('')
  const [st, setSt] = useState<'andamento' | 'concluida'>('andamento')
  const [date, setDate] = useState(todayInput())
  const [time, setTime] = useState(nowTimeInput())
  const [show, setShow] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fail, setFail] = useState(false)
  const [saved, setSaved] = useState(false)
  const guard = useUnsavedGuard(!!text.trim() && !saved)

  const textErr = text.trim().length < 5 ? 'Descreva o que foi feito (mínimo de 5 caracteres).' : undefined
  const dateErr = !date || !time ? 'Informe data e hora.' : new Date(toISO(date, time)).getTime() > Date.now() + 60000 ? 'A data e a hora não podem ser futuras.' : undefined

  const submit = async () => {
    setShow(true)
    if (textErr || dateErr) return
    setSaving(true)
    setFail(false)
    await delay()
    if (forceError) {
      setSaving(false)
      setFail(true)
      return
    }
    setSaved(true)
    update(pae.id, (p) => ({
      ...p,
      actions: p.actions.map((a) => (a.id === action.id ? { ...a, status: st as PaeActionStatus, executions: [...a.executions, { id: uid('ex'), at: toISO(date, time), byId: user.id, text: text.trim() }] } : a)),
    }))
    toast.success('Execução registrada', st === 'concluida' ? 'A ação foi marcada como concluída.' : 'A ação segue em andamento.')
    onClose()
  }
  return (
    <>
      {guard}
      <Sheet
        open
        variant="drawer"
        onClose={onClose}
        title="Registrar execução"
        description={action.title}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={submit} loading={saving}>
              Salvar execução
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {fail && <Alert tone="danger" title="Não foi possível salvar">Nada foi registrado. Toque em Salvar execução para tentar de novo.</Alert>}
          <Textarea label="O que foi feito" required value={text} onChange={(e) => setText(e.target.value)} error={show ? textErr : undefined} counter={{ value: text.length, max: 500 }} maxLength={500} />
          <SelectInput label="Situação da ação" required value={st} onChange={(e) => setSt(e.target.value as 'andamento' | 'concluida')} options={[{ value: 'andamento', label: 'Em andamento' }, { value: 'concluida', label: 'Concluída' }]} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextInput label="Data" required type="date" value={date} max={todayInput()} onChange={(e) => setDate(e.target.value)} error={show ? dateErr : undefined} />
            <TextInput label="Hora" required type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </div>
        </div>
      </Sheet>
    </>
  )
}

/* ------------------------------ Dados ------------------------------ */
function DataTab({ pae, tpl }: { pae: Pae; tpl?: PaeTemplate }) {
  const items = (tpl?.fields ?? []).map((f) => ({ label: f.label, value: pae.fieldValues[f.id] ? (f.type === 'data' ? formatDate(pae.fieldValues[f.id]) : pae.fieldValues[f.id]) : <span className="text-ink-3">Não informado</span> }))
  return (
    <Card>
      <SectionTitle title="Dados do PAE" description={`Campos do modelo, versão ${pae.templateVersion}.`} />
      {items.length === 0 ? <p className="text-ink-2">O modelo deste PAE não está mais disponível para exibir os rótulos dos campos.</p> : <KeyValue items={items} />}
    </Card>
  )
}

/* ------------------------------ Versões ------------------------------ */
interface Draft {
  fieldValues: Record<string, string>
  actions: { id: string; title: string; responsibleId: string; dueDate: string }[]
}
function VersionsTab({ pae, tpl, update }: { pae: Pae; tpl?: PaeTemplate; update: (id: string, fn: (p: Pae) => Pae) => void }) {
  const can = useCan()
  const [open, setOpen] = useState(false)
  const closed = pae.status === 'encerrado'
  const list = [...pae.versions].sort((a, b) => b.version - a.version)
  return (
    <div className="space-y-4">
      <SectionTitle
        title="Versões do PAE"
        icon={<History />}
        description="Cada versão é uma foto do plano naquele momento e não pode ser alterada."
        action={
          <Button leftIcon={<GitBranchPlus className="size-5" />} onClick={() => setOpen(true)} lockedReason={closed ? 'PAE encerrado: somente leitura.' : !can('pae.review') ? DENIED_REASON : undefined}>
            Nova versão
          </Button>
        }
      />
      <div className="space-y-2">
        {list.map((v) => (
          <Disclosure key={v.version} title={`Versão ${v.version}`} summary={`${formatDateTime(v.at)} · ${staffName(v.byId)}`} badge={<Badge tone={v.version === pae.currentVersion ? 'ok' : 'neutral'}>{v.version === pae.currentVersion ? 'Versão atual' : 'Somente leitura'}</Badge>}>
            <p className="mb-3 text-ink">{v.summary}</p>
            <h4 className="mb-1 font-semibold text-ink">Dados</h4>
            <KeyValue items={(tpl?.fields ?? []).map((f) => ({ label: f.label, value: v.fieldValues[f.id] || <span className="text-ink-3">Não informado</span> }))} />
            <h4 className="mb-1 mt-4 font-semibold text-ink">Ações nesta versão</h4>
            <ul className="divide-y divide-line">
              {v.actions.map((a, i) => (
                <li key={i} className="py-2 text-sm">
                  <span className="block font-medium text-ink">{a.title}</span>
                  <span className="text-ink-2">
                    {staffName(a.responsibleId)} · prazo {formatDate(a.dueDate)}
                  </span>
                </li>
              ))}
            </ul>
            {v.version !== pae.currentVersion && <p className="mt-3 text-sm font-semibold text-ink-3">Versão anterior — somente leitura</p>}
          </Disclosure>
        ))}
      </div>
      {open && tpl && <VersionSheet pae={pae} tpl={tpl} onClose={() => setOpen(false)} update={update} />}
      {open && !tpl && (
        <Sheet open onClose={() => setOpen(false)} title="Modelo indisponível">
          <p>O modelo deste PAE não foi encontrado, então não é possível editar os campos agora.</p>
        </Sheet>
      )}
    </div>
  )
}

function VersionSheet({ pae, tpl, onClose, update, review }: { pae: Pae; tpl: PaeTemplate; onClose: () => void; update: (id: string, fn: (p: Pae) => Pae) => void; review?: string }) {
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [draft, setDraft] = useState<Draft>(() => ({ fieldValues: { ...pae.fieldValues }, actions: pae.actions.map((a) => ({ id: a.id, title: a.title, responsibleId: a.responsibleId, dueDate: toInput(a.dueDate) })) }))
  const [summary, setSummary] = useState('')
  const [dirty, setDirty] = useState(false)
  const [show, setShow] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fail, setFail] = useState(false)
  const guard = useUnsavedGuard(dirty && !saving)
  const respOptions = useMemo(() => {
    const ids = new Set([...pae.responsibleIds, ...draft.actions.map((a) => a.responsibleId)])
    const extra = staffOptions.filter((o) => ids.has(o.value))
    return extra.length ? extra : staffOptions
  }, [pae.responsibleIds, draft.actions])

  const fieldErr = (id: string, required: boolean) => (required && !(draft.fieldValues[id] ?? '').trim() ? 'Preencha este campo.' : undefined)
  const actErr = (a: Draft['actions'][number]) => ({ t: a.title.trim() ? undefined : 'Informe o título.', r: a.responsibleId ? undefined : 'Escolha o responsável.', d: a.dueDate ? undefined : 'Informe o prazo.' })
  const summaryErr = summary.trim().length < 5 ? 'Descreva o que mudou nesta versão.' : undefined
  const invalid = !!summaryErr || tpl.fields.some((f) => fieldErr(f.id, f.required)) || draft.actions.some((a) => Object.values(actErr(a)).some(Boolean))
  const touch = () => setDirty(true)

  const submit = async () => {
    setSaving(true)
    setFail(false)
    await delay()
    if (forceError) {
      setSaving(false)
      setFail(true)
      setConfirm(false)
      return
    }
    const now = new Date().toISOString()
    const version = pae.currentVersion + 1
    update(pae.id, (p) => {
      const existing = new Map(p.actions.map((a) => [a.id, a]))
      const actions: PaeAction[] = draft.actions.map((d) => {
        const old = existing.get(d.id)
        return { id: d.id, title: d.title.trim(), responsibleId: d.responsibleId, dueDate: old && toInput(old.dueDate) === d.dueDate ? old.dueDate : dueISO(d.dueDate), status: old?.status ?? 'pendente', executions: old?.executions ?? [] }
      })
      const reviews: PaeReview[] | undefined = review ? [...(p.reviews ?? []), { id: uid('rv'), at: now, byId: user.id, outcome: 'nova_versao', text: review }] : p.reviews
      return {
        ...p,
        status: review ? 'ativo' : p.status,
        currentVersion: version,
        fieldValues: draft.fieldValues,
        actions,
        reviews,
        versions: [...p.versions, { version, at: now, byId: user.id, summary: summary.trim(), actions: actions.map((a) => ({ title: a.title, responsibleId: a.responsibleId, dueDate: a.dueDate })), fieldValues: draft.fieldValues }],
      }
    })
    toast.success('Nova versão criada', `A versão ${version} é a atual. As anteriores continuam disponíveis para consulta.`)
    onClose()
  }

  return (
    <>
      {guard}
      <Sheet
        open
        variant="drawer"
        size="xl"
        onClose={onClose}
        title="Nova versão do PAE"
        description={`Parte da versão ${pae.currentVersion}. A versão atual fica guardada, sem alterações.`}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setShow(true)
                if (!invalid) setConfirm(true)
              }}
            >
              Criar versão {pae.currentVersion + 1}
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {fail && <Alert tone="danger" title="Não foi possível criar a versão" action={<Button size="sm" onClick={() => setConfirm(true)}>Tentar novamente</Button>}>Nada foi alterado no PAE.</Alert>}
          <section className="space-y-4">
            <SectionTitle level={3} title="Dados do PAE" />
            {tpl.fields.map((f) => {
              const v = draft.fieldValues[f.id] ?? ''
              const set = (x: string) => (touch(), setDraft((d) => ({ ...d, fieldValues: { ...d.fieldValues, [f.id]: x } })))
              const common = { label: f.label, required: f.required, error: show ? fieldErr(f.id, f.required) : undefined }
              if (f.type === 'texto_longo') return <Textarea key={f.id} {...common} value={v} onChange={(e) => set(e.target.value)} />
              if (f.type === 'selecao') return <SelectInput key={f.id} {...common} placeholder="Selecione" value={v} onChange={(e) => set(e.target.value)} options={(f.options ?? []).map((o) => ({ value: o, label: o }))} />
              if (f.type === 'sim_nao') return <SelectInput key={f.id} {...common} placeholder="Selecione" value={v} onChange={(e) => set(e.target.value)} options={[{ value: 'Sim', label: 'Sim' }, { value: 'Não', label: 'Não' }]} />
              return <TextInput key={f.id} {...common} type={f.type === 'data' ? 'date' : f.type === 'numero' ? 'number' : 'text'} value={v} onChange={(e) => set(e.target.value)} />
            })}
          </section>
          <section className="space-y-3">
            <SectionTitle level={3} title="Ações" />
            {draft.actions.map((a, i) => {
              const e = show ? actErr(a) : { t: undefined, r: undefined, d: undefined }
              const set = (p: Partial<Draft['actions'][number]>) => (touch(), setDraft((d) => ({ ...d, actions: d.actions.map((x, k) => (k === i ? { ...x, ...p } : x)) })))
              return (
                <div key={a.id} className="space-y-3 rounded-[var(--r-md)] border border-line p-3">
                  <TextInput label={`Ação ${i + 1}`} required value={a.title} onChange={(ev) => set({ title: ev.target.value })} error={e.t} />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <SelectInput label="Responsável" required placeholder="Selecione" value={a.responsibleId} onChange={(ev) => set({ responsibleId: ev.target.value })} options={respOptions} error={e.r} />
                    <TextInput label="Prazo" required type="date" value={a.dueDate} onChange={(ev) => set({ dueDate: ev.target.value })} error={e.d} />
                  </div>
                </div>
              )
            })}
            <Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => (touch(), setDraft((d) => ({ ...d, actions: [...d.actions, { id: uid('pa'), title: '', responsibleId: pae.responsibleIds[0] ?? '', dueDate: todayInput() }] })))}>
              Adicionar ação
            </Button>
          </section>
          <Textarea label="Resumo da alteração" required rows={3} value={summary} onChange={(e) => (touch(), setSummary(e.target.value))} error={show ? summaryErr : undefined} hint="Aparece no histórico de versões." counter={{ value: summary.length, max: 300 }} maxLength={300} />
        </div>
      </Sheet>
      <ConfirmDialog open={confirm} loading={saving} title={`Criar a versão ${pae.currentVersion + 1}?`} description="A versão atual será mantida no histórico, somente para leitura. A nova versão passa a valer para o acompanhamento." confirmLabel="Criar nova versão" onCancel={() => setConfirm(false)} onConfirm={submit} />
    </>
  )
}

/* ------------------------------ Revisão ------------------------------ */
const OUTCOME_LABEL: Record<PaeReview['outcome'], string> = { manter: 'Manter PAE ativo', nova_versao: 'Criar nova versão', encerrar: 'Encerrar PAE' }

function ReviewTab({ pae, tpl, update, goVersions }: { pae: Pae; tpl?: PaeTemplate; update: (id: string, fn: (p: Pae) => Pae) => void; goVersions: () => void }) {
  const can = useCan()
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [text, setText] = useState('')
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState<null | 'manter' | 'encerrar' | 'iniciar' | 'ativar'>(null)
  const [saving, setSaving] = useState(false)
  const [fail, setFail] = useState(false)
  const [versionOpen, setVersionOpen] = useState(false)
  const guard = useUnsavedGuard(!!text.trim() && pae.status === 'em_revisao')

  const reviews = [...(pae.reviews ?? [])].sort((a, b) => +new Date(b.at) - +new Date(a.at))
  const lastReviewAt = reviews[0]?.at ?? pae.startDate
  const execs = pae.actions.reduce((n, a) => n + a.executions.filter((e) => +new Date(e.at) >= +new Date(lastReviewAt)).length, 0)
  const pr = paeProgress(pae)
  const late = lateActions(pae).length
  const em = pae.status === 'em_revisao'
  const textErr = text.trim().length < 10 ? 'Escreva o parecer da revisão (mínimo de 10 caracteres).' : undefined

  const apply = async () => {
    if (!pending) return
    setSaving(true)
    setFail(false)
    await delay()
    if (forceError) {
      setSaving(false)
      setFail(true)
      setPending(null)
      return
    }
    const now = new Date().toISOString()
    const k = pending
    update(pae.id, (p) => {
      if (k === 'iniciar') return { ...p, status: 'em_revisao' }
      if (k === 'ativar') return { ...p, status: 'ativo' }
      const rv: PaeReview = { id: uid('rv'), at: now, byId: user.id, outcome: k, text: text.trim() }
      return { ...p, status: k === 'manter' ? 'ativo' : 'encerrado', reviews: [...(p.reviews ?? []), rv] }
    })
    setSaving(false)
    setPending(null)
    if (k === 'iniciar') toast.info('Revisão iniciada', 'O PAE está em revisão.')
    else if (k === 'ativar') toast.success('PAE ativado', 'As ações já podem ser executadas.')
    else {
      setText('')
      setShow(false)
      toast.success(k === 'manter' ? 'Revisão concluída' : 'PAE encerrado', k === 'manter' ? 'O PAE continua ativo.' : 'O PAE agora é somente leitura.')
    }
  }

  const confirmCopy: Record<string, { title: string; desc: string; label: string; tone: 'info' | 'warn' | 'danger' }> = {
    iniciar: { title: 'Iniciar a revisão do PAE?', desc: 'O PAE ficará com a situação "Em revisão" até que o parecer seja registrado. As ações continuam podendo ser executadas.', label: 'Iniciar revisão', tone: 'info' },
    ativar: { title: 'Ativar este PAE?', desc: 'As ações passam a aparecer para os responsáveis executarem.', label: 'Ativar PAE', tone: 'info' },
    manter: { title: 'Manter o PAE ativo?', desc: 'Seu parecer será registrado e a revisão será concluída. O PAE segue ativo.', label: 'Manter ativo', tone: 'info' },
    encerrar: { title: 'Encerrar este PAE?', desc: 'Depois de encerrado, o PAE fica somente leitura: não será possível registrar execuções nem criar versões. Seu parecer será registrado.', label: 'Encerrar PAE', tone: 'danger' },
  }
  const cc = pending ? confirmCopy[pending] : null

  return (
    <div className="space-y-5">
      {guard}
      {fail && <Alert tone="danger" title="Não foi possível concluir a operação">Nada foi alterado. Tente novamente.</Alert>}
      {pae.status === 'encerrado' && <Alert tone="info" title="PAE encerrado">Este PAE está bloqueado para alterações. O histórico de pareceres continua disponível abaixo.</Alert>}
      {!can('pae.review') && <ReadOnlyNotice>Seu perfil pode consultar a revisão, mas não pode iniciá-la nem registrar parecer.</ReadOnlyNotice>}

      {pae.status === 'rascunho' && (
        <Card>
          <SectionTitle title="Rascunho" description="Ative o PAE para iniciar o acompanhamento das ações." />
          <Button leftIcon={<PlayCircle className="size-5" />} onClick={() => setPending('ativar')} lockedReason={can('pae.create') ? undefined : DENIED_REASON}>
            Ativar PAE
          </Button>
        </Card>
      )}

      {pae.status === 'ativo' && (
        <Card>
          <SectionTitle title="Revisão do PAE" description="Inicie a revisão para registrar um parecer sobre o plano." />
          <Button leftIcon={<RefreshCw className="size-5" />} onClick={() => setPending('iniciar')} lockedReason={can('pae.review') ? undefined : DENIED_REASON}>
            Iniciar revisão
          </Button>
        </Card>
      )}

      {em && (
        <>
          <Card>
            <SectionTitle title="O que foi feito até aqui" description="Resumo dos registros, para apoiar a análise da equipe. Não é uma avaliação automática." />
            <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Summary label="Ações concluídas" value={`${pr.done} de ${pr.total}`} />
              <Summary label="Ações atrasadas" value={String(late)} />
              <Summary label={`Execuções desde ${formatDate(lastReviewAt)}`} value={String(execs)} />
            </dl>
          </Card>
          <Card>
            <SectionTitle title="Parecer da revisão" />
            <Textarea label="Parecer da revisão" required value={text} onChange={(e) => setText(e.target.value)} error={show ? textErr : undefined} hint="Registre a análise da equipe e o motivo da decisão." counter={{ value: text.length, max: 800 }} maxLength={800} />
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button variant="secondary" lockedReason={can('pae.review') ? undefined : DENIED_REASON} onClick={() => (setShow(true), !textErr && setPending('manter'))}>
                Manter PAE ativo
              </Button>
              <Button variant="secondary" lockedReason={can('pae.review') && tpl ? undefined : can('pae.review') ? 'Modelo indisponível.' : DENIED_REASON} onClick={() => (setShow(true), !textErr && setVersionOpen(true))}>
                Criar nova versão
              </Button>
              <Button variant="danger" lockedReason={can('pae.review') ? undefined : DENIED_REASON} leftIcon={<Lock className="size-5" />} onClick={() => (setShow(true), !textErr && setPending('encerrar'))}>
                Encerrar PAE
              </Button>
            </div>
          </Card>
        </>
      )}

      <section>
        <SectionTitle level={3} title="Pareceres anteriores" />
        {reviews.length === 0 ? (
          <p className="rounded-[var(--r-md)] border border-dashed border-line-strong p-4 text-ink-2">Nenhuma revisão concluída neste PAE.</p>
        ) : (
          <ul className="space-y-2">
            {reviews.map((r) => (
              <li key={r.id}>
                <Card as="div">
                  <p className="text-sm font-semibold text-ink-2">
                    {formatDateTime(r.at)} · {staffName(r.byId)} · {OUTCOME_LABEL[r.outcome]}
                  </p>
                  <p className="mt-1 text-ink">{r.text}</p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog open={!!cc} tone={cc?.tone} loading={saving} title={cc?.title ?? ''} description={cc?.desc} confirmLabel={cc?.label} onCancel={() => setPending(null)} onConfirm={apply} />
      {versionOpen && tpl && (
        <VersionSheet
          pae={pae}
          tpl={tpl}
          review={text.trim()}
          update={update}
          onClose={() => {
            setVersionOpen(false)
            if (pae.status !== 'em_revisao') goVersions()
          }}
        />
      )}
    </div>
  )
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--r-md)] bg-surface-2 p-3">
      <dt className="text-sm font-semibold text-ink-2">{label}</dt>
      <dd className="mt-1 font-display text-2xl font-extrabold text-ink tabular-nums">{value}</dd>
    </div>
  )
}
