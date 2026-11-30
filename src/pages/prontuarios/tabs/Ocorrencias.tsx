import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, CircleAlert, ClipboardList, Eye, Flag, Lock, MessageSquarePlus, Plus, Siren, Tag, UserCheck } from 'lucide-react'
import {
  Alert, Badge, Button, ChoiceGroup, ConfirmDialog, EmptyState, ErrorState, NoPermission, ReadOnlyNotice, SearchSelect, SectionTitle, SelectInput, Sheet, SkeletonList, Tabs, Textarea, TextInput, Timeline, TimelineItem, useToast,
} from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'
import { useCollection, usePatientRecords } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { DENIED_REASON } from '@/lib/permissions'
import type { Occurrence, OccurrenceHistoryItem, OccurrenceStatus } from '@/lib/types'
import { formatDate, formatDateTime, formatTime, nowTimeInput, todayInput, toISO, uid } from '@/lib/format'
import { ASSISTENTIAL_STAFF, staffName } from '@/data/staff'
import { useFlagParam, useSaveFlow } from './_shared/recordsCommon'

const CATEGORIES = ['Queda', 'Alteração de comportamento', 'Lesão de pele', 'Recusa alimentar', 'Intercorrência clínica', 'Familiar/visita', 'Outro']
const STATUS_INFO: Record<OccurrenceStatus, { label: string; tone: 'warn' | 'petrol' | 'neutral'; icon: React.ReactNode }> = {
  aberta: { label: 'Aberta', tone: 'warn', icon: <CircleAlert /> },
  acompanhamento: { label: 'Em acompanhamento', tone: 'petrol', icon: <Eye /> },
  encerrada: { label: 'Encerrada', tone: 'neutral', icon: <Lock /> },
}
const ACTION_LABEL: Record<OccurrenceHistoryItem['action'], { label: string; icon: React.ReactNode }> = {
  abertura: { label: 'Abertura da ocorrência', icon: <Flag /> },
  acompanhamento: { label: 'Acompanhamento registrado', icon: <MessageSquarePlus /> },
  status: { label: 'Mudança de situação', icon: <ClipboardList /> },
  encerramento: { label: 'Encerramento', icon: <CheckCircle2 /> },
}
const staffOptions = ASSISTENTIAL_STAFF.map((s) => ({ value: s.id, label: s.name, description: s.roleLabel }))

function StatusBadge({ s }: { s: OccurrenceStatus }) {
  const i = STATUS_INFO[s]
  return (
    <Badge tone={i.tone} icon={i.icon}>
      {i.label}
    </Badge>
  )
}
const AttentionBadge = () => (
  <Badge tone="orange" icon={<Siren />}>
    Precisa de atenção hoje
  </Badge>
)

/* ---------------- Nova ocorrência ---------------- */
function NewForm({ open, onClose, patientId }: { open: boolean; onClose: () => void; patientId: string }) {
  const { user } = useSession()
  const toast = useToast()
  const [, setOcc] = useCollection('occurrences')
  const init = () => ({ category: '', title: '', description: '', date: todayInput(), time: nowTimeInput(), priority: 'normal', responsibleId: user?.id ?? '', notes: '' })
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
  }, [open])

  const dirty = open && !saved && (f.category !== '' || f.title !== '' || f.description !== '' || f.notes !== '')
  const guard = useUnsavedGuard(dirty)
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }))

  const validate = () => {
    const e: Record<string, string> = {}
    if (!f.category) e.category = 'Escolha a categoria da ocorrência.'
    if (!f.title.trim()) e.title = 'Escreva um título curto para identificar a ocorrência.'
    else if (f.title.length > 80) e.title = 'O título pode ter até 80 caracteres.'
    if (!f.description.trim()) e.description = 'Descreva o que aconteceu, de forma objetiva.'
    else if (f.description.trim().length < 15) e.description = 'Acrescente um pouco mais de detalhe (mínimo de 15 caracteres).'
    else if (f.description.length > 1000) e.description = 'A descrição pode ter até 1000 caracteres.'
    if (!f.date || !f.time) e.date = 'Informe data e hora do ocorrido.'
    else if (new Date(toISO(f.date, f.time)).getTime() > Date.now()) e.date = 'A data e hora não podem estar no futuro.'
    if (!f.responsibleId) e.responsibleId = 'Escolha quem fará o acompanhamento.'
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
    const at = toISO(f.date, f.time)
    const rec: Occurrence = {
      id: uid('oc'),
      patientId,
      category: f.category,
      title: f.title.trim(),
      description: f.description.trim(),
      at,
      authorId: user.id,
      responsibleId: f.responsibleId,
      status: 'aberta',
      priority: f.priority === 'atencao' ? 'atencao' : 'normal',
      notes: f.notes.trim() || undefined,
      history: [{ id: uid('oh'), at: new Date().toISOString(), byId: user.id, action: 'abertura', text: `Ocorrência aberta na categoria "${f.category}".` }],
    }
    run(
      () => setOcc((l) => [rec, ...l]),
      () => {
        setSaved(true)
        setConfirm(false)
        toast.success('Ocorrência adicionada', 'Ela já aparece na lista de abertas.')
        setTimeout(onClose, 0)
      },
    )
  }

  return (
    <>
      {guard}
      <Sheet
        open={open}
        onClose={() => !saving && onClose()}
        title="Adicionar ocorrência"
        description="Registre um fato que a equipe precisa acompanhar. Use linguagem objetiva, sem conclusões clínicas."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" form="occ-form">
              Revisar e adicionar
            </Button>
          </div>
        }
      >
        <form id="occ-form" onSubmit={submit} noValidate className="space-y-5">
          <SelectInput label="Categoria" required placeholder="Selecione a categoria" value={f.category} onChange={(e) => set('category', e.target.value)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} error={errors.category} />
          <TextInput label="Título" required value={f.title} onChange={(e) => set('title', e.target.value)} counter={{ value: f.title.length, max: 80 }} error={errors.title} placeholder="Ex.: Recusou o almoço" />
          <Textarea label="Descrição" required value={f.description} onChange={(e) => set('description', e.target.value)} counter={{ value: f.description.length, max: 1000 }} error={errors.description} placeholder="O que foi observado, quando e quem estava presente" />
          <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
            <TextInput label="Data" type="date" required max={todayInput()} value={f.date} onChange={(e) => set('date', e.target.value)} error={errors.date} />
            <TextInput label="Hora" type="time" required value={f.time} onChange={(e) => set('time', e.target.value)} />
          </div>
          <ChoiceGroup
            label="Prioridade"
            required
            value={f.priority}
            onChange={(v) => set('priority', v)}
            options={[
              { value: 'normal', label: 'Normal', description: 'Acompanhamento na rotina' },
              { value: 'atencao', label: 'Precisa de atenção hoje', description: 'Destaca a ocorrência para a equipe', icon: <Siren className="size-4" /> },
            ]}
          />
          <SearchSelect label="Responsável pelo acompanhamento" required options={staffOptions} value={f.responsibleId} onChange={(v) => set('responsibleId', v)} error={errors.responsibleId} searchPlaceholder="Buscar profissional" />
          <Textarea label="Observações" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Informações adicionais, se houver" />
        </form>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        tone="info"
        title="Adicionar esta ocorrência?"
        description="A ocorrência será registrada no prontuário e ficará visível para a equipe com acesso. O histórico não pode ser apagado."
        confirmLabel="Sim, adicionar"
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
function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const can = useCan()
  const { user } = useSession()
  const toast = useToast()
  const [list, setOcc] = useCollection('occurrences')
  const occ = list.find((o) => o.id === id)
  const [text, setText] = useState('')
  const [textErr, setTextErr] = useState('')
  const [closing, setClosing] = useState(false)
  const [reason, setReason] = useState('')
  const [reasonErr, setReasonErr] = useState('')
  const fu = useSaveFlow()
  const cl = useSaveFlow()

  if (!occ || !user) return null
  const closed = occ.status === 'encerrada'

  const patch = (items: OccurrenceHistoryItem[], status: OccurrenceStatus) => setOcc((l) => l.map((o) => (o.id === id ? { ...o, status, history: [...o.history, ...items] } : o)))

  const followup = (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return setTextErr('Escreva o acompanhamento antes de registrar.')
    setTextErr('')
    const now = new Date().toISOString()
    const items: OccurrenceHistoryItem[] = [{ id: uid('oh'), at: now, byId: user.id, action: 'acompanhamento', text: text.trim() }]
    if (occ.status === 'aberta') items.push({ id: uid('oh'), at: new Date(Date.now() + 1000).toISOString(), byId: user.id, action: 'status', text: 'Situação alterada de Aberta para Em acompanhamento.' })
    fu.run(
      () => patch(items, 'acompanhamento'),
      () => {
        setText('')
        toast.success('Acompanhamento registrado', 'O histórico da ocorrência foi atualizado.')
      },
    )
  }
  const doClose = () => {
    if (!reason.trim()) return setReasonErr('Informe o motivo ou resumo do encerramento.')
    setReasonErr('')
    cl.run(
      () => patch([{ id: uid('oh'), at: new Date().toISOString(), byId: user.id, action: 'encerramento', text: reason.trim() }], 'encerrada'),
      () => {
        setClosing(false)
        setReason('')
        toast.success('Ocorrência encerrada', 'Ela passou para a aba Encerradas e agora é somente consulta.')
      },
    )
  }

  return (
    <>
      <Sheet
        open
        variant="drawer"
        size="lg"
        onClose={() => !closing && onClose()}
        title={occ.title}
        description={`${occ.category} · ${formatDateTime(occ.at)}`}
        headerExtra={
          <div className="mt-2 flex flex-wrap gap-2">
            <StatusBadge s={occ.status} />
            {occ.priority === 'atencao' && !closed && <AttentionBadge />}
          </div>
        }
        footer={
          !closed && can('ocorrencia.close') ? (
            <Button variant="secondary" block leftIcon={<Lock className="size-5" />} onClick={() => setClosing(true)}>
              Encerrar ocorrência
            </Button>
          ) : undefined
        }
      >
        <div className="space-y-6">
          {closed && <ReadOnlyNotice>Esta ocorrência está encerrada e é somente consulta. O histórico foi preservado e não pode ser alterado.</ReadOnlyNotice>}
          <section aria-label="Descrição">
            <h3 className="font-display text-base font-bold text-ink">Descrição</h3>
            <p className="mt-1 whitespace-pre-line break-words text-base text-ink">{occ.description}</p>
            {occ.notes && (
              <>
                <h3 className="mt-4 font-display text-base font-bold text-ink">Observações</h3>
                <p className="mt-1 whitespace-pre-line break-words text-base text-ink-2">{occ.notes}</p>
              </>
            )}
            <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-sm font-semibold text-ink-3">Registrada por</dt>
                <dd className="font-medium text-ink">{staffName(occ.authorId)}</dd>
              </div>
              <div>
                <dt className="text-sm font-semibold text-ink-3">Responsável pelo acompanhamento</dt>
                <dd className="font-medium text-ink">{staffName(occ.responsibleId)}</dd>
              </div>
            </dl>
          </section>

          {!closed && (
            <section aria-label="Registrar acompanhamento">
              <form onSubmit={followup} noValidate className="space-y-3 rounded-[var(--r-lg)] border border-line bg-surface-2 p-4">
                {fu.failed && (
                  <Alert tone="danger" title="Não foi possível registrar">
                    Nada foi alterado. Tente novamente.
                  </Alert>
                )}
                <Textarea label="Novo acompanhamento" required rows={3} value={text} onChange={(e) => setText(e.target.value)} error={textErr} placeholder="O que foi feito ou observado desde o último registro" />
                <Button type="submit" loading={fu.saving} leftIcon={<MessageSquarePlus className="size-5" />} lockedReason={can('ocorrencia.followup') ? undefined : DENIED_REASON}>
                  Registrar acompanhamento
                </Button>
              </form>
            </section>
          )}

          <section aria-label="Histórico">
            <h3 className="mb-3 font-display text-base font-bold text-ink">Histórico</h3>
            <Timeline>
              {[...occ.history].sort((a, b) => +new Date(b.at) - +new Date(a.at)).map((h, i, arr) => (
                <TimelineItem
                  key={h.id}
                  icon={ACTION_LABEL[h.action].icon}
                  tone={h.action === 'encerramento' ? 'ok' : h.action === 'abertura' ? 'orange' : 'petrol'}
                  time={formatDateTime(h.at)}
                  title={ACTION_LABEL[h.action].label}
                  meta={staffName(h.byId)}
                  last={i === arr.length - 1}
                >
                  <p className="whitespace-pre-line break-words text-base text-ink">{h.text}</p>
                </TimelineItem>
              ))}
            </Timeline>
          </section>
        </div>
      </Sheet>
      <ConfirmDialog
        open={closing}
        tone="warn"
        title="Encerrar esta ocorrência?"
        description="O encerramento não pode ser desfeito. A ocorrência passa a ser somente consulta e o histórico é mantido."
        confirmLabel="Encerrar ocorrência"
        loading={cl.saving}
        onConfirm={doClose}
        onCancel={() => !cl.saving && setClosing(false)}
      >
        {cl.failed && (
          <Alert tone="danger" title="Não foi possível encerrar">
            Nada foi alterado. Tente novamente.
          </Alert>
        )}
        <Textarea label="Motivo/resumo do encerramento" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} error={reasonErr} placeholder="Ex.: situação resolvida, sem novas queixas" />
      </ConfirmDialog>
    </>
  )
}

/* ---------------- Página ---------------- */
export default function Ocorrencias() {
  const patient = useParamPatient()
  const can = useCan()
  const { occurrences } = usePatientRecords(patient?.id)
  const { status, retry } = useLoadState(`occurrences:${patient?.id}`)
  const [tab, setTab] = useState<OccurrenceStatus>('aberta')
  const [selected, setSelected] = useState<string | null>(null)
  const [open, close, show] = useFlagParam('nova')

  const counts = useMemo(() => ({ aberta: 0, acompanhamento: 0, encerrada: 0, ...occurrences.reduce<Record<string, number>>((a, o) => ({ ...a, [o.status]: (a[o.status] ?? 0) + 1 }), {}) }), [occurrences])
  const rows = useMemo(
    () => occurrences.filter((o) => o.status === tab).sort((a, b) => (a.priority === b.priority ? 0 : a.priority === 'atencao' ? -1 : 1)),
    [occurrences, tab],
  )

  if (!patient) return null
  if (!can('ocorrencia.view')) return <NoPermission what="as ocorrências deste prontuário" compact />
  const canCreate = can('ocorrencia.create')
  const addBtn = (
    <Button leftIcon={<Plus className="size-5" />} onClick={show} lockedReason={canCreate ? undefined : DENIED_REASON}>
      Adicionar ocorrência
    </Button>
  )
  const emptyText: Record<OccurrenceStatus, string> = {
    aberta: 'Nenhuma ocorrência aberta',
    acompanhamento: 'Nenhuma ocorrência em acompanhamento',
    encerrada: 'Nenhuma ocorrência encerrada',
  }

  return (
    <div className="space-y-5">
      <SectionTitle level={2} title="Ocorrências" description="Fatos que a equipe precisa acompanhar" action={addBtn} />
      {!canCreate && <ReadOnlyNotice />}

      {status === 'loading' && <SkeletonList count={3} lines={3} />}
      {status === 'error' && <ErrorState title="Não foi possível carregar as ocorrências" onRetry={retry} />}
      {status === 'ready' && (
        <>
          {occurrences.length === 0 ? (
            <EmptyState icon={<ClipboardList />} title={`Nenhuma ocorrência registrada para ${patient.treatment}`} description="Quando algo precisar de acompanhamento pela equipe, adicione uma ocorrência." action={canCreate ? addBtn : undefined} />
          ) : (
            <>
              <Tabs
                variant="pills"
                label="Situação das ocorrências"
                active={tab}
                onChange={(id) => setTab(id as OccurrenceStatus)}
                items={[
                  { id: 'aberta', label: 'Abertas', count: counts.aberta },
                  { id: 'acompanhamento', label: 'Em acompanhamento', count: counts.acompanhamento },
                  { id: 'encerrada', label: 'Encerradas', count: counts.encerrada },
                ]}
              />
              {rows.length === 0 ? (
                <EmptyState compact icon={<ClipboardList />} title={emptyText[tab]} description="Não há itens nesta situação. Veja as outras abas." />
              ) : (
                <ul className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                  {rows.map((o) => (
                    <li key={o.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(o.id)}
                        data-surface
                        className="flex min-h-[var(--tap)] w-full flex-col gap-2 rounded-[var(--r-lg)] border border-line bg-surface p-4 text-left shadow-1 transition hover:border-line-strong hover:shadow-2 active:scale-[0.99]"
                      >
                        <span className="flex flex-wrap items-center gap-2">
                          <Badge tone="teal" icon={<Tag />}>
                            {o.category}
                          </Badge>
                          <StatusBadge s={o.status} />
                          {o.priority === 'atencao' && o.status !== 'encerrada' && <AttentionBadge />}
                        </span>
                        <span className="font-display text-lg font-bold text-ink">{o.title}</span>
                        <span className="line-clamp-2 break-words text-base text-ink-2">{o.description}</span>
                        <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-3">
                          <span>
                            {formatDate(o.at)} às {formatTime(o.at)}
                          </span>
                          <span>Registrada por {staffName(o.authorId)}</span>
                          <span className="inline-flex items-center gap-1">
                            <UserCheck className="size-4" aria-hidden /> Responsável: {staffName(o.responsibleId)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}

      {selected && <Detail key={selected} id={selected} onClose={() => setSelected(null)} />}
      {canCreate && <NewForm open={open} onClose={close} patientId={patient.id} />}
    </div>
  )
}
