import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Eye, History, Lock, NotebookPen, RefreshCw, Repeat, RotateCcw, Save, Stethoscope } from 'lucide-react'
import type { Correction, Evolution, EvolutionType } from '@/lib/types'
import { ASSISTENTIAL_STAFF, staffName } from '@/data/staff'
import { formatDateTime, nowTimeInput, todayInput, toISO, uid } from '@/lib/format'
import { useSession } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useCollection } from '@/state/store'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { Alert, Button, Card, ChoiceGroup, ConfirmDialog, EmptyState, KeyValue, SearchSelect, SectionTitle, SelectInput, Stepper, Textarea, TextInput, useToast } from '@/components/ui'
import { PatientContextBar, useParamPatient } from '@/components/domain/patient'
import { EVOLUTION_TYPE_LABEL, STRUCTURED_FIELDS } from './Evolucao'

const STEPS = ['Registro', 'Descrição', 'Informações estruturadas', 'Revisão']
const MIN_DESC = 20
const MIN_REASON = 10
const TYPE_DESC: Record<EvolutionType, string> = {
  rotina: 'Acompanhamento do dia a dia',
  intercorrencia: 'Algo fora da rotina ocorreu',
  cuidado: 'Cuidado específico realizado',
  reavaliacao: 'Nova observação de um cuidado',
  retorno: 'Retorno de saída ou internação',
}
type Field = 'date' | 'time' | 'author' | 'type' | 'title' | 'description'
const STEP_OF: Record<Field, number> = { date: 0, time: 0, author: 0, type: 0, title: 1, description: 1 }

function useWide() {
  const q = '(min-width: 1024px)'
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const h = () => setWide(m.matches)
    m.addEventListener('change', h)
    return () => m.removeEventListener('change', h)
  }, [])
  return wide
}

export default function EvolucaoForm() {
  const { evolutionId } = useParams()
  const patient = useParamPatient()
  if (!patient) return null
  return evolutionId ? <CorrectForm key={evolutionId} patientId={patient.id} evolutionId={evolutionId} /> : <NewForm key={patient.id} patientId={patient.id} />
}

/* -------------------------------------------------------------------------- */
/* Nova evolução                                                              */
/* -------------------------------------------------------------------------- */

function NewForm({ patientId }: { patientId: string }) {
  const patient = useParamPatient()!
  const { user } = useSession()
  const { forceError } = useDemo()
  const toast = useToast()
  const navigate = useNavigate()
  const wide = useWide()
  const [params] = useSearchParams()
  const [evolutions, setEvolutions] = useCollection('evolutions')
  const draftId = params.get('rascunho')
  const draft = useMemo(() => evolutions.find((e) => e.id === draftId && e.patientId === patientId && e.status === 'rascunho'), [evolutions, draftId, patientId])

  const initial = useMemo(() => {
    const d = draft ? new Date(draft.at) : new Date()
    const p = (n: number) => String(n).padStart(2, '0')
    return {
      date: draft ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` : todayInput(),
      time: draft ? `${p(d.getHours())}:${p(d.getMinutes())}` : nowTimeInput(),
      author: draft?.authorId ?? user?.id ?? '',
      type: (draft?.type ?? '') as EvolutionType | '',
      title: draft?.title ?? '',
      description: draft?.description ?? '',
      notes: draft?.notes ?? '',
      structured: { ...(draft?.structured ?? {}) } as Record<string, string>,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [f, setF] = useState(initial)
  const set = <K extends keyof typeof initial>(k: K, v: (typeof initial)[K]) => setF((s) => ({ ...s, [k]: v }))
  const [step, setStep] = useState(0)
  const [attempted, setAttempted] = useState<Set<number>>(new Set())
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState<'final' | 'draft' | null>(null)
  const [saveError, setSaveError] = useState(false)
  const [saved, setSaved] = useState<Evolution | null>(null)
  const [draftDone, setDraftDone] = useState(false)

  const dirty = JSON.stringify(f) !== JSON.stringify(initial)
  const guard = useUnsavedGuard(dirty && !saved && !draftDone)

  useEffect(() => {
    if (draftDone) navigate(`/prontuarios/${patientId}/evolucao`)
  }, [draftDone, navigate, patientId])

  const staffOptions = useMemo(() => {
    const list = [...ASSISTENTIAL_STAFF]
    if (user && !list.some((s) => s.id === user.id)) list.unshift(user)
    return list.map((s) => ({ value: s.id, label: s.name, description: s.roleLabel }))
  }, [user])

  const errs = useMemo(() => {
    const e: Partial<Record<Field, string>> = {}
    if (!f.date) e.date = 'Informe a data do registro.'
    if (!f.time) e.time = 'Informe o horário do registro.'
    if (f.date && f.time && new Date(toISO(f.date, f.time)).getTime() > Date.now() + 60000) e.time = 'A data e a hora não podem estar no futuro.'
    if (!f.author) e.author = 'Escolha o profissional responsável.'
    if (!f.type) e.type = 'Escolha o tipo de evolução.'
    if (!f.title.trim()) e.title = 'Dê um título curto à evolução.'
    if (f.description.trim().length < MIN_DESC) e.description = `Descreva com pelo menos ${MIN_DESC} caracteres (faltam ${MIN_DESC - f.description.trim().length}).`
    return e
  }, [f])
  const show = (k: Field) => (attempted.has(STEP_OF[k]) ? errs[k] : undefined)
  const stepHasError = (s: number) => (Object.keys(errs) as Field[]).some((k) => STEP_OF[k] === s)

  const next = () => {
    if (stepHasError(step)) {
      setAttempted((a) => new Set(a).add(step))
      return
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const build = (status: 'rascunho' | 'finalizado'): Evolution => ({
    id: draft?.id ?? uid('ev'),
    patientId,
    at: toISO(f.date || todayInput(), f.time || nowTimeInput()),
    authorId: f.author || user?.id || '',
    type: (f.type || 'rotina') as EvolutionType,
    title: f.title.trim(),
    description: f.description.trim(),
    notes: f.notes.trim() || undefined,
    structured: Object.fromEntries(Object.entries(f.structured).filter(([, v]) => v)),
    status,
    closedAt: status === 'finalizado' ? new Date().toISOString() : undefined,
    corrections: [],
  })
  const persist = (ev: Evolution) => setEvolutions((l) => [ev, ...l.filter((x) => x.id !== ev.id)])

  const trySave = () => {
    setAttempted(new Set([0, 1]))
    if (Object.keys(errs).length) {
      const first = [0, 1].find(stepHasError) ?? 0
      setStep(first)
      return
    }
    setConfirm(true)
  }
  const finalize = () => {
    setSaving('final')
    setSaveError(false)
    setTimeout(() => {
      if (forceError) {
        setSaving(null)
        setConfirm(false)
        setSaveError(true)
        return
      }
      const ev = build('finalizado')
      persist(ev)
      setSaved(ev)
      setSaving(null)
      setConfirm(false)
      toast.success('Evolução salva', 'O registro já aparece na linha evolutiva.')
    }, 800)
  }
  const saveDraft = () => {
    if (!f.title.trim()) {
      setAttempted((a) => new Set(a).add(1))
      setStep(1)
      return
    }
    setSaving('draft')
    setSaveError(false)
    setTimeout(() => {
      if (forceError) {
        setSaving(null)
        setSaveError(true)
        return
      }
      persist(build('rascunho'))
      setSaving(null)
      toast.success('Rascunho salvo', 'Você pode continuar editando depois, pela linha evolutiva.')
      setDraftDone(true)
    }, 800)
  }

  if (saved) {
    const base = `/prontuarios/${patientId}`
    return (
      <div className="mx-auto max-w-2xl">
        <Card pad="lg" className="text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-ok-soft text-ok-ink" aria-hidden>
            <CheckCircle2 className="size-9" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">Evolução salva com sucesso</h1>
          <p className="mt-2 text-base text-ink-2">
            “{saved.title}” foi registrada para {patient.treatment} em {formatDateTime(saved.at)} e está fechada para edição. Para alterar, use a correção rastreável.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button to={`${base}/evolucao`} leftIcon={<History className="size-5" />}>
              Ver na linha evolutiva
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Repeat className="size-5" />}
              onClick={() => {
                setSaved(null)
                setF({ ...initial, date: todayInput(), time: nowTimeInput(), type: '', title: '', description: '', notes: '', structured: {} })
                setStep(0)
                setAttempted(new Set())
                navigate(`${base}/evolucao/nova`, { replace: true })
              }}
            >
              Registrar outra evolução
            </Button>
            <Button variant="ghost" to={base} leftIcon={<ArrowLeft className="size-5" />}>
              Voltar ao prontuário
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  /* ---- Seções ---- */
  const secRegistro = (
    <Card className="space-y-4">
      <SectionTitle level={3} title="1. Registro" icon={<Stethoscope />} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextInput label="Data" type="date" required value={f.date} max={todayInput()} onChange={(e) => set('date', e.target.value)} error={show('date')} />
        <TextInput label="Hora" type="time" required value={f.time} onChange={(e) => set('time', e.target.value)} error={show('time')} />
      </div>
      <SearchSelect label="Profissional responsável" required value={f.author} onChange={(v) => set('author', v)} options={staffOptions} placeholder="Escolha o profissional" error={show('author')} />
      <ChoiceGroup
        label="Tipo de evolução"
        required
        value={f.type}
        onChange={(v) => set('type', v as EvolutionType)}
        error={show('type')}
        columns={3}
        options={(Object.keys(EVOLUTION_TYPE_LABEL) as EvolutionType[]).map((k) => ({ value: k, label: EVOLUTION_TYPE_LABEL[k], description: TYPE_DESC[k] }))}
      />
    </Card>
  )
  const secDescricao = (
    <Card className="space-y-4">
      <SectionTitle level={3} title="2. Descrição" icon={<NotebookPen />} />
      <TextInput label="Título" required value={f.title} maxLength={90} onChange={(e) => set('title', e.target.value)} error={show('title')} hint="Resumo curto, como “Manhã tranquila, aceitou o café”." />
      <Textarea
        label="Descrição principal"
        required
        rows={7}
        value={f.description}
        onChange={(e) => set('description', e.target.value)}
        error={show('description')}
        counter={{ value: f.description.length, max: 2000 }}
        maxLength={2000}
        hint={`Mínimo de ${MIN_DESC} caracteres. Descreva o que foi observado e realizado, sem diagnósticos ou condutas.`}
      />
      <Textarea label="Observações complementares" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} counter={{ value: f.notes.length, max: 800 }} maxLength={800} />
    </Card>
  )
  const secEstruturado = (
    <Card className="space-y-4">
      <SectionTitle level={3} title="3. Informações estruturadas" description="Opcional. Facilita a leitura rápida da evolução." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {STRUCTURED_FIELDS.map((s) => (
          <SelectInput key={s.key} label={s.label} value={f.structured[s.key] ?? ''} placeholder="Não informar" options={s.options.map((o) => ({ value: o, label: o }))} onChange={(e) => setF((x) => ({ ...x, structured: { ...x.structured, [s.key]: e.target.value } }))} />
        ))}
      </div>
    </Card>
  )

  const summary = (
    <div className="space-y-3">
      <KeyValue
        cols={1}
        items={[
          { label: 'Data e hora', value: f.date && f.time ? formatDateTime(toISO(f.date, f.time)) : 'Não informado' },
          { label: 'Profissional', value: f.author ? staffName(f.author) : 'Não informado' },
          { label: 'Tipo', value: f.type ? EVOLUTION_TYPE_LABEL[f.type] : 'Não informado' },
          { label: 'Título', value: f.title.trim() || 'Não informado' },
          { label: 'Descrição', value: f.description.trim() ? <span className="line-clamp-4 whitespace-pre-line">{f.description}</span> : 'Não informado' },
          ...(f.notes.trim() ? [{ label: 'Observações', value: f.notes }] : []),
          ...STRUCTURED_FIELDS.filter((s) => f.structured[s.key]).map((s) => ({ label: s.label, value: f.structured[s.key] })),
        ]}
      />
      {Object.keys(errs).length > 0 && (
        <p className="flex items-start gap-2 text-sm font-semibold text-warn-ink">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> Ainda há {Object.keys(errs).length} {Object.keys(errs).length === 1 ? 'item obrigatório pendente' : 'itens obrigatórios pendentes'}.
        </p>
      )}
    </div>
  )

  const actions = (
    <div className="flex flex-col gap-2">
      <Button size="lg" block leftIcon={<Save className="size-5" />} onClick={trySave} loading={saving === 'final'}>
        Salvar evolução
      </Button>
      <Button variant="secondary" block onClick={saveDraft} loading={saving === 'draft'}>
        Salvar rascunho
      </Button>
    </div>
  )

  return (
    <div>
      {guard}
      <PatientContextBar patient={patient} />
      <h1 className="mb-1 font-display text-2xl font-extrabold text-ink">{draft ? 'Continuar evolução' : 'Nova evolução de enfermagem'}</h1>
      <p className="mb-5 text-base text-ink-2">Registre o que foi observado e realizado. Depois de finalizada, a evolução fica somente leitura.</p>
      {draftId && !draft && <Alert tone="warn" title="Rascunho não encontrado" className="mb-4">Ele pode já ter sido finalizado. Você pode registrar uma nova evolução normalmente.</Alert>}
      {saveError && (
        <Alert
          tone="danger"
          title="Não foi possível salvar a evolução"
          className="mb-4"
          action={
            <Button variant="secondary" size="sm" leftIcon={<RefreshCw className="size-4" />} onClick={finalize}>
              Tentar novamente
            </Button>
          }
        >
          Nada foi perdido: o que você preencheu continua na tela. Verifique a conexão e tente de novo.
        </Alert>
      )}

      {wide ? (
        <div className="grid grid-cols-[minmax(0,1fr)_21rem] items-start gap-6">
          <div className="space-y-4">
            {secRegistro}
            {secDescricao}
            {secEstruturado}
          </div>
          <aside className="sticky top-24 space-y-4" aria-label="Resumo e ações">
            <Card>
              <SectionTitle level={3} title="Resumo" icon={<Eye />} />
              {summary}
            </Card>
            {actions}
          </aside>
        </div>
      ) : (
        <>
          <Stepper steps={STEPS} current={step} onStepClick={setStep} />
          {step === 0 && secRegistro}
          {step === 1 && secDescricao}
          {step === 2 && secEstruturado}
          {step === 3 && (
            <Card>
              <SectionTitle level={3} title="4. Revisão" description="Confira antes de salvar." icon={<Eye />} />
              {summary}
            </Card>
          )}
          <div className="mt-5 flex flex-col gap-2">
            {step < 3 ? (
              <div className="flex gap-2">
                {step > 0 && (
                  <Button variant="secondary" className="flex-1" leftIcon={<ArrowLeft className="size-5" />} onClick={() => setStep((s) => s - 1)}>
                    Voltar
                  </Button>
                )}
                <Button className="flex-1" rightIcon={<ArrowRight className="size-5" />} onClick={next}>
                  {step === 2 ? 'Revisar' : 'Próximo'}
                </Button>
              </div>
            ) : (
              <>
                {actions}
                <Button variant="ghost" leftIcon={<ArrowLeft className="size-5" />} onClick={() => setStep(2)}>
                  Voltar e editar
                </Button>
              </>
            )}
            {step < 3 && (
              <Button variant="ghost" onClick={saveDraft} loading={saving === 'draft'}>
                Salvar rascunho
              </Button>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirm}
        tone="warn"
        title="Finalizar evolução?"
        description="Depois de finalizada, o registro fica somente leitura e só pode ser alterado por correção rastreável."
        confirmLabel="Finalizar e salvar"
        cancelLabel="Voltar e revisar"
        loading={saving === 'final'}
        onConfirm={finalize}
        onCancel={() => !saving && setConfirm(false)}
      />
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Correção rastreável                                                        */
/* -------------------------------------------------------------------------- */

function CorrectForm({ patientId, evolutionId }: { patientId: string; evolutionId: string }) {
  const patient = useParamPatient()!
  const { user } = useSession()
  const { forceError } = useDemo()
  const toast = useToast()
  const [evolutions, setEvolutions] = useCollection('evolutions')
  const evo = evolutions.find((e) => e.id === evolutionId && e.patientId === patientId)

  const [description, setDescription] = useState(evo?.description ?? '')
  const [reason, setReason] = useState('')
  const [attempted, setAttempted] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [saved, setSaved] = useState(false)

  const dirty = !!evo && (description !== evo.description || reason !== '')
  const guard = useUnsavedGuard(dirty && !saved)
  const base = `/prontuarios/${patientId}`

  if (!evo) {
    return (
      <EmptyState icon={<NotebookPen />} title="Evolução não encontrada" description="O registro pode ter sido removido ou o endereço está incorreto." action={<Button to={`${base}/evolucao`}>Voltar à linha evolutiva</Button>} />
    )
  }
  if (evo.status === 'rascunho') {
    return (
      <div>
        <PatientContextBar patient={patient} />
        <Alert tone="info" title="Este registro ainda é um rascunho" action={<Button to={`${base}/evolucao/nova?rascunho=${evo.id}`}>Continuar editando</Button>}>
          Rascunhos podem ser editados diretamente, sem correção rastreável.
        </Alert>
      </div>
    )
  }

  const errs = {
    description: description.trim().length < MIN_DESC ? `A descrição precisa ter pelo menos ${MIN_DESC} caracteres.` : description.trim() === evo.description.trim() ? 'Altere o texto para registrar uma correção.' : undefined,
    reason: reason.trim().length < MIN_REASON ? `Explique o motivo com pelo menos ${MIN_REASON} caracteres.` : undefined,
  }
  const hasErr = !!(errs.description || errs.reason)

  const submit = () => {
    setAttempted(true)
    if (hasErr) return
    setConfirm(true)
  }
  const apply = () => {
    setSaving(true)
    setSaveError(false)
    setTimeout(() => {
      if (forceError) {
        setSaving(false)
        setConfirm(false)
        setSaveError(true)
        return
      }
      const c: Correction = { id: uid('co'), at: new Date().toISOString(), byId: user?.id ?? '', reason: reason.trim(), previousDescription: evo.description }
      setEvolutions((l) => l.map((e) => (e.id === evo.id ? { ...e, description: description.trim(), corrections: [...e.corrections, c] } : e)))
      setSaved(true)
      setSaving(false)
      setConfirm(false)
      toast.success('Correção registrada', 'O texto original foi preservado no histórico.')
    }, 800)
  }

  if (saved) {
    return (
      <div className="mx-auto max-w-2xl">
        <Card pad="lg" className="text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-ok-soft text-ok-ink" aria-hidden>
            <CheckCircle2 className="size-9" />
          </span>
          <h1 className="mt-4 font-display text-2xl font-extrabold text-ink">Correção registrada</h1>
          <p className="mt-2 text-base text-ink-2">A evolução “{evo.title}” foi atualizada. O texto anterior, o motivo e o autor da correção ficam no histórico do registro.</p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button to={`${base}/evolucao`} leftIcon={<History className="size-5" />}>
              Ver na linha evolutiva
            </Button>
            <Button variant="ghost" to={base} leftIcon={<ArrowLeft className="size-5" />}>
              Voltar ao prontuário
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      {guard}
      <PatientContextBar patient={patient} backTo={`${base}/evolucao`} backLabel="Voltar à linha evolutiva" />
      <h1 className="mb-3 font-display text-2xl font-extrabold text-ink">Corrigir evolução</h1>
      <Alert tone="info" title="Correção rastreável" className="mb-4">
        O texto original será preservado no histórico, junto com o motivo, o autor e o horário da correção.
      </Alert>
      {saveError && (
        <Alert tone="danger" title="Não foi possível registrar a correção" className="mb-4" action={<Button variant="secondary" size="sm" leftIcon={<RefreshCw className="size-4" />} onClick={apply}>Tentar novamente</Button>}>
          Nada foi alterado no registro. Tente novamente em instantes.
        </Alert>
      )}

      <Card className="mb-4 bg-surface-2">
        <p className="mb-2 flex items-center gap-2 text-sm font-bold text-ink-2">
          <Lock className="size-4" aria-hidden /> Registro original — somente leitura
        </p>
        <p className="font-display text-lg font-bold text-ink">{evo.title}</p>
        <p className="text-sm text-ink-3">
          {formatDateTime(evo.at)} · {staffName(evo.authorId)} · {EVOLUTION_TYPE_LABEL[evo.type]}
        </p>
        <p className="mt-2 whitespace-pre-line text-base text-ink">{evo.description}</p>
        {evo.notes && <p className="mt-2 text-sm text-ink-2">Observações: {evo.notes}</p>}
        {evo.corrections.length > 0 && <p className="mt-2 text-sm text-ink-3">Este registro já foi corrigido {evo.corrections.length} {evo.corrections.length === 1 ? 'vez' : 'vezes'}.</p>}
      </Card>

      <Card className="space-y-4">
        <Textarea label="Descrição corrigida" required rows={7} value={description} onChange={(e) => setDescription(e.target.value)} error={attempted ? errs.description : undefined} counter={{ value: description.length, max: 2000 }} maxLength={2000} />
        <Textarea label="Motivo da correção" required rows={3} value={reason} onChange={(e) => setReason(e.target.value)} error={attempted ? errs.reason : undefined} hint={`Mínimo de ${MIN_REASON} caracteres. Ex.: “horário informado incorretamente”.`} counter={{ value: reason.length, max: 400 }} maxLength={400} />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" to={`${base}/evolucao`} leftIcon={<RotateCcw className="size-5" />}>
            Cancelar
          </Button>
          <Button onClick={submit} loading={saving} leftIcon={<Save className="size-5" />}>
            Registrar correção
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirm}
        tone="warn"
        title="Registrar correção?"
        description="A descrição será atualizada e o texto anterior ficará guardado no histórico de correções, com o seu nome e o motivo informado."
        confirmLabel="Registrar correção"
        cancelLabel="Voltar e revisar"
        loading={saving}
        onConfirm={apply}
        onCancel={() => !saving && setConfirm(false)}
      />
      <p className="mt-4 text-center text-sm text-ink-3">
        <Link to={`${base}/evolucao`} className="underline underline-offset-4">
          Voltar sem corrigir
        </Link>
      </p>
    </div>
  )
}
