import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { CalendarClock, CheckCircle2, Clock, ClipboardCheck, ListChecks, Lock, MessageSquarePlus, Pencil, Plus, Tag, Trash2, UserCheck } from 'lucide-react'
import {
  Alert, Badge, Button, Checkbox, ConfirmDialog, EmptyState, ErrorState, NoPermission, ProgressBar, ReadOnlyNotice, SearchSelect, SectionTitle, SelectInput, Sheet, SkeletonList, Tabs, Textarea, TextInput, Timeline, TimelineItem, useToast,
} from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'
import { useCollection, usePatientRecords } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { DENIED_REASON } from '@/lib/permissions'
import type { CarePlan, CarePlanStatus } from '@/lib/types'
import { formatDate, formatDateTime, todayInput, toISO, uid } from '@/lib/format'
import { STAFF, staffName } from '@/data/staff'
import { useFlagParam, useSaveFlow } from './_shared/recordsCommon'

const AREAS = ['Mobilidade', 'Alimentação', 'Higiene e conforto', 'Pele', 'Hidratação', 'Social e emocional', 'Outro']
const FREQUENCIES = ['Diária', 'Semanal', 'Quinzenal', 'Mensal', 'Conforme necessidade']
const staffOptions = STAFF.map((s) => ({ value: s.id, label: s.name, description: s.roleLabel }))

const STATUS: Record<CarePlanStatus, { label: string; tone: 'ok' | 'petrol' | 'neutral'; icon: ReactNode }> = {
  ativo: { label: 'Ativo', tone: 'ok', icon: <CheckCircle2 /> },
  futuro: { label: 'Futuro', tone: 'petrol', icon: <Clock /> },
  encerrado: { label: 'Encerrado', tone: 'neutral', icon: <Lock /> },
}
const StatusBadge = ({ s }: { s: CarePlanStatus }) => (
  <Badge tone={STATUS[s].tone} icon={STATUS[s].icon}>
    {STATUS[s].label}
  </Badge>
)
const toInput = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const derive = (start: string): CarePlanStatus => (start > todayInput() ? 'futuro' : 'ativo')
const progress = (p: CarePlan) => ({ done: p.actions.filter((a) => a.done).length, total: p.actions.length })

/* ---------------- Formulário ---------------- */
interface Row {
  id: string
  title: string
  responsibleId: string
  frequency: string
  done: boolean
}
function PlanForm({ open, onClose, patientId, editing }: { open: boolean; onClose: () => void; patientId: string; editing: CarePlan | null }) {
  const { user } = useSession()
  const toast = useToast()
  const [, setPlans] = useCollection('carePlans')
  const newRow = (): Row => ({ id: uid('ca'), title: '', responsibleId: user?.id ?? '', frequency: 'Diária', done: false })
  const init = () =>
    editing
      ? { title: editing.title, area: editing.area, objective: editing.objective, responsibleId: editing.responsibleId, start: toInput(editing.start), end: toInput(editing.end), actions: editing.actions.map((a) => ({ ...a })) }
      : { title: '', area: '', objective: '', responsibleId: user?.id ?? '', start: todayInput(), end: '', actions: [newRow()] as Row[] }
  const [f, setF] = useState(init)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirm, setConfirm] = useState(false)
  const [saved, setSaved] = useState(false)
  const { saving, failed, run, reset } = useSaveFlow()

  useEffect(() => {
    if (open) {
      setF(init())
      setErrors({})
      setConfirm(false)
      setSaved(false)
      reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id])

  const dirty = open && !saved && JSON.stringify(f) !== JSON.stringify(init())
  const guard = useUnsavedGuard(dirty)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }))
  const setRow = (id: string, patch: Partial<Row>) => setF((p) => ({ ...p, actions: p.actions.map((r) => (r.id === id ? { ...r, ...patch } : r)) }))
  const derived = f.start ? derive(f.start) : null
  const areas = editing && !AREAS.includes(editing.area) ? [editing.area, ...AREAS] : AREAS

  const validate = () => {
    const e: Record<string, string> = {}
    if (!f.title.trim()) e.title = 'Dê um título ao plano de cuidado.'
    if (!f.area) e.area = 'Escolha a área do plano.'
    if (!f.objective.trim()) e.objective = 'Descreva o objetivo do plano.'
    if (!f.responsibleId) e.responsibleId = 'Escolha o responsável pelo plano.'
    if (!f.start) e.start = 'Informe a data de início.'
    if (!f.end) e.end = 'Informe a data de término.'
    else if (f.start && f.end < f.start) e.end = 'A data de término precisa ser igual ou posterior ao início.'
    if (f.actions.length === 0) e.actions = 'Inclua pelo menos uma ação.'
    f.actions.forEach((a) => {
      if (!a.title.trim()) e[`a-${a.id}`] = 'Descreva a ação.'
    })
    return e
  }
  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (!Object.keys(e).length) setConfirm(true)
  }
  const save = () => {
    if (!user) return
    const status = derive(f.start)
    const actions = f.actions.map((a) => ({ ...a, title: a.title.trim() }))
    const base = { title: f.title.trim(), area: f.area, objective: f.objective.trim(), responsibleId: f.responsibleId, start: toISO(f.start, '08:00'), end: toISO(f.end, '08:00'), status, actions }
    run(
      () => {
        if (editing) {
          setPlans((l) =>
            l.map((p) =>
              p.id === editing.id ? { ...p, ...base, updates: [...p.updates, { id: uid('cu'), at: new Date().toISOString(), byId: user.id, text: 'Plano editado (dados, período ou ações).' }] } : p,
            ),
          )
        } else {
          const plan: CarePlan = { id: uid('cp'), patientId, ...base, updates: [] }
          setPlans((l) => [plan, ...l])
        }
      },
      () => {
        setSaved(true)
        setConfirm(false)
        toast.success(editing ? 'Plano atualizado' : 'Plano criado', status === 'futuro' ? 'Ele aparece na aba Futuros até a data de início.' : 'Ele já aparece na aba Ativos.')
        setTimeout(onClose, 0)
      },
    )
  }

  return (
    <>
      {guard}
      <Sheet
        open={open}
        variant="drawer"
        size="lg"
        onClose={() => !saving && onClose()}
        title={editing ? 'Editar plano de cuidado' : 'Novo plano de cuidado'}
        description="Objetivos e ações combinados com a equipe."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" form="plan-form">
              Revisar e salvar
            </Button>
          </div>
        }
      >
        <form id="plan-form" onSubmit={submit} noValidate className="space-y-5">
          <TextInput label="Título" required value={f.title} onChange={(e) => set('title', e.target.value)} error={errors.title} placeholder="Ex.: Caminhada assistida no corredor" />
          <SelectInput label="Área" required placeholder="Selecione a área" value={f.area} onChange={(e) => set('area', e.target.value)} options={areas.map((a) => ({ value: a, label: a }))} error={errors.area} />
          <Textarea label="Objetivo" required rows={3} value={f.objective} onChange={(e) => set('objective', e.target.value)} error={errors.objective} placeholder="O que a equipe pretende alcançar com este plano" />
          <SearchSelect label="Responsável" required options={staffOptions} value={f.responsibleId} onChange={(v) => set('responsibleId', v)} error={errors.responsibleId} searchPlaceholder="Buscar profissional" />
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
            <TextInput label="Início" type="date" required value={f.start} onChange={(e) => set('start', e.target.value)} error={errors.start} />
            <TextInput label="Término" type="date" required value={f.end} min={f.start || undefined} onChange={(e) => set('end', e.target.value)} error={errors.end} />
          </div>
          {derived && (
            <p className="flex items-center gap-2 text-sm text-ink-2">
              <CalendarClock className="size-4 shrink-0" aria-hidden /> Situação definida pelas datas: <StatusBadge s={derived} />
            </p>
          )}

          <fieldset className="space-y-3">
            <legend className="flex w-full items-baseline justify-between">
              <span className="text-base font-semibold text-ink">Ações do plano</span>
              <span className="text-xs font-semibold text-danger-ink">Pelo menos 1</span>
            </legend>
            {f.actions.map((a, i) => (
              <div key={a.id} data-surface className="space-y-3 rounded-[var(--r-md)] border border-line bg-surface-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-bold text-ink">Ação {i + 1}</p>
                  <Button size="sm" variant="ghost" leftIcon={<Trash2 className="size-4" />} disabled={f.actions.length === 1} onClick={() => set('actions', f.actions.filter((x) => x.id !== a.id))} aria-label={`Remover ação ${i + 1}`}>
                    Remover
                  </Button>
                </div>
                <TextInput label="Descrição da ação" required value={a.title} onChange={(e) => setRow(a.id, { title: e.target.value })} error={errors[`a-${a.id}`]} />
                <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
                  <SelectInput label="Responsável" value={a.responsibleId} onChange={(e) => setRow(a.id, { responsibleId: e.target.value })} options={STAFF.map((s) => ({ value: s.id, label: s.name }))} />
                  <SelectInput label="Frequência" value={a.frequency} onChange={(e) => setRow(a.id, { frequency: e.target.value })} options={FREQUENCIES.map((x) => ({ value: x, label: x }))} />
                </div>
              </div>
            ))}
            {errors.actions && (
              <p role="alert" className="text-sm font-semibold text-danger-ink">
                {errors.actions}
              </p>
            )}
            <Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => set('actions', [...f.actions, newRow()])}>
              Adicionar ação
            </Button>
          </fieldset>
        </form>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        title={editing ? 'Salvar alterações do plano?' : 'Criar este plano de cuidado?'}
        description={editing ? 'As alterações ficam registradas no histórico de atualizações do plano.' : 'O plano ficará visível para a equipe com acesso ao prontuário.'}
        confirmLabel={editing ? 'Sim, salvar' : 'Sim, criar plano'}
        cancelLabel="Voltar ao formulário"
        loading={saving}
        onConfirm={save}
        onCancel={() => !saving && setConfirm(false)}
      >
        {failed && (
          <Alert tone="danger" title="Não foi possível salvar">
            Nada foi alterado. Tente novamente.
          </Alert>
        )}
      </ConfirmDialog>
    </>
  )
}

/* ---------------- Detalhe ---------------- */
function Detail({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit: (p: CarePlan) => void }) {
  const can = useCan()
  const { user } = useSession()
  const toast = useToast()
  const [list, setPlans] = useCollection('carePlans')
  const plan = list.find((p) => p.id === id)
  const [text, setText] = useState('')
  const [textErr, setTextErr] = useState('')
  const [closing, setClosing] = useState(false)
  const up = useSaveFlow()
  const cl = useSaveFlow()
  if (!plan || !user) return null
  const closed = plan.status === 'encerrado'
  const canEdit = can('plano.edit') && !closed
  const pr = progress(plan)

  const toggle = (aid: string, done: boolean) => setPlans((l) => l.map((p) => (p.id === id ? { ...p, actions: p.actions.map((a) => (a.id === aid ? { ...a, done } : a)) } : p)))
  const addUpdate = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return setTextErr('Escreva a atualização antes de registrar.')
    setTextErr('')
    up.run(
      () => setPlans((l) => l.map((p) => (p.id === id ? { ...p, updates: [...p.updates, { id: uid('cu'), at: new Date().toISOString(), byId: user.id, text: text.trim() }] } : p))),
      () => {
        setText('')
        toast.success('Atualização registrada', 'Ela já aparece no histórico do plano.')
      },
    )
  }
  const doClose = () =>
    cl.run(
      () => setPlans((l) => l.map((p) => (p.id === id ? { ...p, status: 'encerrado', updates: [...p.updates, { id: uid('cu'), at: new Date().toISOString(), byId: user.id, text: 'Plano encerrado.' }] } : p))),
      () => {
        setClosing(false)
        toast.success('Plano encerrado', 'Ele passou para a aba Encerrados e agora é somente consulta.')
      },
    )

  return (
    <>
      <Sheet
        open
        variant="drawer"
        size="lg"
        onClose={() => !closing && onClose()}
        title={plan.title}
        description={`${plan.area} · ${formatDate(plan.start)} a ${formatDate(plan.end)}`}
        headerExtra={
          <div className="mt-2">
            <StatusBadge s={plan.status} />
          </div>
        }
        footer={
          !closed ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" leftIcon={<Pencil className="size-5" />} onClick={() => onEdit(plan)} lockedReason={can('plano.edit') ? undefined : DENIED_REASON}>
                Editar
              </Button>
              <Button variant="secondary" leftIcon={<Lock className="size-5" />} onClick={() => setClosing(true)} lockedReason={can('plano.edit') ? undefined : DENIED_REASON}>
                Encerrar plano
              </Button>
            </div>
          ) : undefined
        }
      >
        <div className="space-y-6">
          {closed && <ReadOnlyNotice>Este plano está encerrado e é somente consulta. As ações e o histórico foram preservados.</ReadOnlyNotice>}
          <section aria-label="Objetivo">
            <h3 className="font-display text-base font-bold text-ink">Objetivo</h3>
            <p className="mt-1 whitespace-pre-line break-words text-base text-ink">{plan.objective}</p>
            <p className="mt-3 flex items-center gap-1.5 text-sm text-ink-2">
              <UserCheck className="size-4" aria-hidden /> Responsável: <strong className="text-ink">{staffName(plan.responsibleId)}</strong>
            </p>
          </section>

          <section aria-label="Ações do plano">
            <h3 className="mb-1 font-display text-base font-bold text-ink">Ações</h3>
            <p className="mb-2 text-sm font-semibold text-ink-2">
              {pr.done} de {pr.total} ações concluídas
            </p>
            <ProgressBar value={pr.total ? (pr.done / pr.total) * 100 : 0} label="Ações concluídas" />
            {!canEdit && !closed && <p className="mt-2 text-sm text-ink-3">Seu perfil pode apenas consultar as ações.</p>}
            <ul className="mt-3 divide-y divide-line rounded-[var(--r-md)] border border-line">
              {plan.actions.map((a) => (
                <li key={a.id} className="px-3">
                  {canEdit ? (
                    <Checkbox checked={a.done} onChange={(v) => toggle(a.id, v)} label={a.title} description={`${a.frequency} · ${staffName(a.responsibleId)}`} />
                  ) : (
                    <div className="flex min-h-[var(--tap)] items-start gap-3 py-3">
                      {a.done ? <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-ok-ink" aria-label="Concluída" /> : <Clock className="mt-0.5 size-6 shrink-0 text-ink-3" aria-label="Pendente" />}
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{a.title}</p>
                        <p className="text-sm text-ink-3">
                          {a.frequency} · {staffName(a.responsibleId)}
                        </p>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {!closed && (
            <section aria-label="Adicionar atualização">
              <form onSubmit={addUpdate} noValidate className="space-y-3 rounded-[var(--r-lg)] border border-line bg-surface-2 p-4">
                {up.failed && (
                  <Alert tone="danger" title="Não foi possível registrar">
                    Nada foi alterado. Tente novamente.
                  </Alert>
                )}
                <Textarea label="Nova atualização" required rows={3} value={text} onChange={(e) => setText(e.target.value)} error={textErr} placeholder="Como o plano está sendo conduzido" />
                <Button type="submit" loading={up.saving} leftIcon={<MessageSquarePlus className="size-5" />} lockedReason={can('plano.edit') ? undefined : DENIED_REASON}>
                  Adicionar atualização
                </Button>
              </form>
            </section>
          )}

          <section aria-label="Atualizações">
            <h3 className="mb-3 font-display text-base font-bold text-ink">Atualizações</h3>
            {plan.updates.length === 0 ? (
              <p className="text-base text-ink-3">Ainda não há atualizações neste plano.</p>
            ) : (
              <Timeline>
                {[...plan.updates]
                  .sort((a, b) => +new Date(b.at) - +new Date(a.at))
                  .map((u, i, arr) => (
                    <TimelineItem key={u.id} icon={<ClipboardCheck />} tone="teal" time={formatDateTime(u.at)} title={staffName(u.byId)} last={i === arr.length - 1}>
                      <p className="whitespace-pre-line break-words text-base text-ink">{u.text}</p>
                    </TimelineItem>
                  ))}
              </Timeline>
            )}
          </section>
        </div>
      </Sheet>
      <ConfirmDialog
        open={closing}
        tone="warn"
        title="Encerrar este plano de cuidado?"
        description="O plano passa para Encerrados e fica somente para consulta. As ações e atualizações são mantidas."
        confirmLabel="Encerrar plano"
        loading={cl.saving}
        onConfirm={doClose}
        onCancel={() => !cl.saving && setClosing(false)}
      >
        {cl.failed && (
          <Alert tone="danger" title="Não foi possível encerrar">
            Nada foi alterado. Tente novamente.
          </Alert>
        )}
      </ConfirmDialog>
    </>
  )
}

/* ---------------- Página ---------------- */
export default function Planos() {
  const patient = useParamPatient()
  const can = useCan()
  const { carePlans } = usePatientRecords(patient?.id)
  const { status, retry } = useLoadState(`careplans:${patient?.id}`)
  const [tab, setTab] = useState<CarePlanStatus>('ativo')
  const [selected, setSelected] = useState<string | null>(null)
  const [formOpen, closeParam, showForm] = useFlagParam('novo')
  const [editing, setEditing] = useState<CarePlan | null>(null)
  const [localOpen, setLocalOpen] = useState(false)

  const counts = useMemo(() => ({ ativo: carePlans.filter((p) => p.status === 'ativo').length, futuro: carePlans.filter((p) => p.status === 'futuro').length, encerrado: carePlans.filter((p) => p.status === 'encerrado').length }), [carePlans])
  const rows = useMemo(() => carePlans.filter((p) => p.status === tab), [carePlans, tab])

  if (!patient) return null
  if (!can('plano.view')) return <NoPermission what="os planos de cuidado deste prontuário" compact />
  const canCreate = can('plano.create')
  const open = localOpen || formOpen
  const closeForm = () => {
    setLocalOpen(false)
    setEditing(null)
    closeParam()
  }
  const newBtn = (
    <Button
      leftIcon={<Plus className="size-5" />}
      onClick={() => {
        setEditing(null)
        setLocalOpen(true)
        showForm()
      }}
      lockedReason={canCreate ? undefined : DENIED_REASON}
    >
      Novo plano de cuidado
    </Button>
  )
  const emptyText: Record<CarePlanStatus, string> = { ativo: 'Nenhum plano ativo', futuro: 'Nenhum plano futuro', encerrado: 'Nenhum plano encerrado' }

  return (
    <div className="space-y-5">
      <SectionTitle level={2} title="Planos de cuidado" description="Objetivos e ações combinados com a equipe" action={newBtn} />
      {!canCreate && !can('plano.edit') && <ReadOnlyNotice />}

      {status === 'loading' && <SkeletonList count={3} lines={3} />}
      {status === 'error' && <ErrorState title="Não foi possível carregar os planos de cuidado" onRetry={retry} />}
      {status === 'ready' && (
        <>
          {carePlans.length === 0 ? (
            <EmptyState icon={<ListChecks />} title={`Nenhum plano de cuidado para ${patient.treatment}`} description="Crie um plano para registrar objetivos e ações combinados com a equipe." action={canCreate ? newBtn : undefined} />
          ) : (
            <>
              <Tabs
                variant="pills"
                label="Situação dos planos"
                active={tab}
                onChange={(id) => setTab(id as CarePlanStatus)}
                items={[
                  { id: 'ativo', label: 'Ativos', count: counts.ativo },
                  { id: 'futuro', label: 'Futuros', count: counts.futuro },
                  { id: 'encerrado', label: 'Encerrados', count: counts.encerrado },
                ]}
              />
              {rows.length === 0 ? (
                <EmptyState compact icon={<ListChecks />} title={emptyText[tab]} description="Não há planos nesta situação. Veja as outras abas." />
              ) : (
                <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                  {rows.map((p) => {
                    const pr = progress(p)
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => setSelected(p.id)}
                          data-surface
                          className="flex min-h-[var(--tap)] w-full flex-col gap-2 rounded-[var(--r-lg)] border border-line bg-surface p-4 text-left shadow-1 transition hover:border-line-strong hover:shadow-2 active:scale-[0.99]"
                        >
                          <span className="flex flex-wrap items-center gap-2">
                            <Badge tone="teal" icon={<Tag />}>
                              {p.area}
                            </Badge>
                            <StatusBadge s={p.status} />
                          </span>
                          <span className="font-display text-lg font-bold text-ink">{p.title}</span>
                          <span className="line-clamp-2 break-words text-base text-ink-2">{p.objective}</span>
                          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-3">
                            <span className="inline-flex items-center gap-1">
                              <CalendarClock className="size-4" aria-hidden /> {formatDate(p.start)} a {formatDate(p.end)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <UserCheck className="size-4" aria-hidden /> {staffName(p.responsibleId)}
                            </span>
                          </span>
                          <span className="block space-y-1">
                            <ProgressBar value={pr.total ? (pr.done / pr.total) * 100 : 0} label={`${pr.done} de ${pr.total} ações concluídas`} />
                            <span className="block text-sm font-semibold text-ink-2">
                              {pr.done} de {pr.total} ações concluídas
                            </span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </>
      )}

      {selected && (
        <Detail
          key={selected}
          id={selected}
          onClose={() => setSelected(null)}
          onEdit={(p) => {
            setSelected(null)
            setEditing(p)
            setLocalOpen(true)
          }}
        />
      )}
      {(can('plano.create') || can('plano.edit')) && <PlanForm open={open && (editing ? can('plano.edit') : canCreate)} onClose={closeForm} patientId={patient.id} editing={editing} />}
    </div>
  )
}
