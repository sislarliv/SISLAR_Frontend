import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ArrowLeft, ArrowRight, CheckCircle2, ClipboardList, Save } from 'lucide-react'
import type { Pae, PaeTemplate, PaeTemplateField } from '@/lib/types'
import { formatDate, plural, todayInput, uid } from '@/lib/format'
import { staffName } from '@/data/staff'
import { PatientContextBar, useParamPatient } from '@/components/domain/patient'
import { useCollection } from '@/state/store'
import { useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { Alert, Badge, Button, Card, ChoiceGroup, Checkbox, ConfirmDialog, EmptyState, PageHeader, SectionTitle, SelectInput, Stepper, TextInput, Textarea } from '@/components/ui'
import { delay, staffOptions } from './pae-utils'

const STEPS = ['Modelo', 'Dados do PAE', 'Responsáveis e ações', 'Revisão']

function addDays(start: string, n: number) {
  const d = new Date(`${start}T12:00:00`)
  d.setDate(d.getDate() + n)
  const p = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}
const isoOf = (date: string) => new Date(`${date}T12:00:00`).toISOString()

export default function PaeNew() {
  const patient = useParamPatient()
  const user = useUser()
  const { forceError } = useDemo()
  const [params] = useSearchParams()
  const [templates] = useCollection('paeTemplates')
  const [, setPaes] = useCollection('paes')
  const vigentes = useMemo(() => templates.filter((t) => t.status === 'vigente'), [templates])

  const [step, setStep] = useState(() => (vigentes.some((t) => t.id === params.get('modelo')) ? 1 : 0))
  const [tplId, setTplId] = useState(() => (vigentes.some((t) => t.id === params.get('modelo')) ? params.get('modelo')! : ''))
  const [values, setValues] = useState<Record<string, string>>({})
  const [respIds, setRespIds] = useState<string[]>([])
  const [start, setStart] = useState(todayInput())
  const [edits, setEdits] = useState<Record<string, { responsibleId?: string; dueDate?: string }>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState<null | 'ativo' | 'rascunho'>(null)
  const [fail, setFail] = useState<null | 'ativo' | 'rascunho'>(null)
  const [done, setDone] = useState<Pae | null>(null)
  const guard = useUnsavedGuard(dirty && !done)

  const tpl = vigentes.find((t) => t.id === tplId)
  const actions = useMemo(
    () =>
      (tpl?.actions ?? []).map((a) => ({
        id: a.id,
        title: a.title,
        roleLabel: a.roleLabel,
        responsibleId: edits[a.id]?.responsibleId ?? respIds[0] ?? '',
        dueDate: edits[a.id]?.dueDate ?? addDays(start, a.offsetDays),
      })),
    [tpl, edits, respIds, start],
  )

  if (!patient) return <EmptyState icon={<ClipboardList />} title="Idoso não encontrado" action={<Button to="/prontuarios" variant="secondary">Voltar à lista de idosos</Button>} />
  const base = `/prontuarios/${patient.id}/pae`
  const touch = () => setDirty(true)

  const fieldError = (f: PaeTemplateField) => (f.required && !(values[f.id] ?? '').trim() ? 'Preencha este campo para continuar.' : undefined)
  const validate = (s: number): Record<string, string> => {
    const e: Record<string, string> = {}
    if (s === 0 && !tpl) e.tpl = 'Escolha um modelo para continuar.'
    if (s === 1) tpl?.fields.forEach((f) => { const m = fieldError(f); if (m) e[f.id] = m })
    if (s === 2) {
      if (!start) e.start = 'Informe a data de início.'
      if (respIds.length === 0) e.resp = 'Escolha ao menos um responsável.'
      actions.forEach((a) => {
        if (!a.responsibleId) e[`r${a.id}`] = 'Escolha o responsável.'
        if (!a.dueDate) e[`d${a.id}`] = 'Informe o prazo.'
        else if (a.dueDate < start) e[`d${a.id}`] = 'O prazo não pode ser antes do início.'
      })
    }
    return e
  }
  const next = () => {
    const e = validate(step)
    setErrors(e)
    if (Object.keys(e).length) return
    setStep((s) => s + 1)
    window.scrollTo({ top: 0 })
  }
  const back = () => {
    setErrors({})
    setStep((s) => s - 1)
  }

  const save = async (status: 'ativo' | 'rascunho') => {
    if (!tpl) return
    setSaving(status)
    setFail(null)
    await delay()
    if (forceError) {
      setSaving(null)
      setFail(status)
      setConfirm(false)
      return
    }
    const acts = actions.map((a) => ({ id: uid('pa'), title: a.title, responsibleId: a.responsibleId || respIds[0] || user.id, dueDate: isoOf(a.dueDate), status: 'pendente' as const, executions: [] }))
    const now = new Date().toISOString()
    const pae: Pae = {
      id: uid('pae'),
      patientId: patient.id,
      templateId: tpl.id,
      templateVersion: tpl.version,
      title: tpl.name,
      startDate: isoOf(start),
      responsibleIds: respIds,
      status,
      currentVersion: 1,
      fieldValues: values,
      actions: acts,
      versions: [{ version: 1, at: now, byId: user.id, summary: 'PAE criado a partir do modelo.', actions: acts.map((a) => ({ title: a.title, responsibleId: a.responsibleId, dueDate: a.dueDate })), fieldValues: values }],
    }
    setPaes((p) => [pae, ...p])
    setDone(pae)
    setSaving(null)
    setConfirm(false)
  }

  if (done)
    return (
      <div className="mx-auto max-w-xl py-6">
        <EmptyState
          icon={<CheckCircle2 />}
          title={done.status === 'ativo' ? 'PAE criado' : 'Rascunho salvo'}
          description={done.status === 'ativo' ? `O PAE "${done.title}" de ${patient.name} está ativo, com ${plural(done.actions.length, 'ação', 'ações')} para a equipe.` : 'O rascunho foi salvo e pode ser retomado depois.'}
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button to={`${base}/${done.id}`}>Ver PAE</Button>
              <Button to={`/prontuarios/${patient.id}`} variant="secondary">
                Voltar ao prontuário
              </Button>
            </div>
          }
        />
      </div>
    )

  return (
    <div>
      {guard}
      <PatientContextBar patient={patient} backTo={base} backLabel="Voltar ao prontuário" />
      <PageHeader title="Criar PAE por modelo" description="Escolha o modelo, preencha os dados e confira as ações antes de criar." />
      <div className="mb-5">
        <Stepper steps={STEPS} current={step} onStepClick={(i) => i < step && (setErrors({}), setStep(i))} />
      </div>

      {fail && (
        <Alert tone="danger" title="Não foi possível salvar o PAE" className="mb-4" action={<Button size="sm" onClick={() => save(fail)}>Tentar novamente</Button>}>
          Nada foi criado. Suas informações continuam aqui; tente salvar de novo.
        </Alert>
      )}
      {Object.keys(errors).length > 0 && (
        <Alert tone="warn" title="Faltam informações" className="mb-4">
          Corrija os campos destacados para continuar.
        </Alert>
      )}

      {step === 0 && (
        <Card>
          <SectionTitle title="1. Escolha o modelo" description="Somente modelos vigentes podem ser usados." />
          {vigentes.length === 0 ? (
            <EmptyState compact title="Nenhum modelo vigente" description="Peça à gestão assistencial para publicar um modelo." />
          ) : (
            <ChoiceGroup
              label="Modelo de PAE"
              required
              columns={1}
              value={tplId}
              error={errors.tpl}
              onChange={(v) => {
                touch()
                setTplId(v)
                setValues({})
                setEdits({})
              }}
              options={vigentes.map((t: PaeTemplate) => ({ value: t.id, label: `${t.name} (versão ${t.version})`, description: `${t.description} ${plural(t.actions.length, 'ação', 'ações')}.` }))}
            />
          )}
        </Card>
      )}

      {step === 1 && tpl && (
        <Card>
          <SectionTitle title="2. Dados do PAE" description={`Campos do modelo "${tpl.name}".`} />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {tpl.fields.map((f) => (
              <DynamicField key={f.id} field={f} value={values[f.id] ?? ''} error={errors[f.id]} onChange={(v) => (touch(), setValues((s) => ({ ...s, [f.id]: v })))} />
            ))}
          </div>
        </Card>
      )}

      {step === 2 && tpl && (
        <div className="space-y-5">
          <Card>
            <SectionTitle title="3. Responsáveis e início" />
            <TextInput label="Data de início" required type="date" value={start} onChange={(e) => (touch(), setStart(e.target.value))} error={errors.start} className="max-w-xs" hint="Os prazos das ações são contados a partir desta data." />
            <fieldset className="mt-4">
              <legend className="mb-1 flex w-full items-baseline justify-between">
                <span className="text-base font-semibold text-ink">Responsáveis pelo PAE</span>
                <span className="text-xs font-semibold text-danger-ink">Obrigatório</span>
              </legend>
              <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                {staffOptions.map((s) => (
                  <Checkbox key={s.value} label={s.label} description={s.description} checked={respIds.includes(s.value)} onChange={(c) => (touch(), setRespIds((l) => (c ? [...l, s.value] : l.filter((x) => x !== s.value))))} />
                ))}
              </div>
              {errors.resp && <p className="mt-1 font-semibold text-danger-ink" role="alert">{errors.resp}</p>}
            </fieldset>
          </Card>
          <Card>
            <SectionTitle title="Ações geradas pelo modelo" description="Todas as ações são mantidas. Ajuste o responsável e o prazo de cada uma, se necessário." />
            <ul className="space-y-3">
              {actions.map((a) => (
                <li key={a.id} className="rounded-[var(--r-md)] border border-line p-3">
                  <p className="font-semibold text-ink">{a.title}</p>
                  <p className="mb-3 text-sm text-ink-3">Sugestão do modelo: {a.roleLabel}</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <SelectInput
                      label="Responsável"
                      required
                      placeholder="Selecione"
                      value={a.responsibleId}
                      error={errors[`r${a.id}`]}
                      onChange={(e) => (touch(), setEdits((s) => ({ ...s, [a.id]: { ...s[a.id], responsibleId: e.target.value } })))}
                      options={(respIds.length ? respIds : []).map((id) => ({ value: id, label: staffName(id) }))}
                    />
                    <TextInput label="Prazo" required type="date" value={a.dueDate} error={errors[`d${a.id}`]} onChange={(e) => (touch(), setEdits((s) => ({ ...s, [a.id]: { ...s[a.id], dueDate: e.target.value } })))} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {step === 3 && tpl && (
        <Card>
          <SectionTitle title="4. Revise antes de criar" />
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="petrol">Modelo: {tpl.name}</Badge>
              <Badge tone="neutral">Versão {tpl.version}</Badge>
              <Badge tone="neutral">Início em {formatDate(isoOf(start))}</Badge>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-ink">Dados preenchidos</h3>
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {tpl.fields.map((f) => (
                  <div key={f.id}>
                    <dt className="text-sm font-semibold text-ink-3">{f.label}</dt>
                    <dd className="font-medium text-ink">{values[f.id] ? (f.type === 'data' ? formatDate(values[f.id]) : values[f.id]) : 'Não informado'}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-ink">Responsáveis</h3>
              <p className="text-ink-2">{respIds.map(staffName).join(', ')}</p>
            </div>
            <div>
              <h3 className="mb-2 font-semibold text-ink">{plural(actions.length, 'ação', 'ações')}</h3>
              <ul className="divide-y divide-line">
                {actions.map((a) => (
                  <li key={a.id} className="py-2">
                    <p className="font-medium text-ink">{a.title}</p>
                    <p className="text-sm text-ink-2">
                      {staffName(a.responsibleId)} · prazo {formatDate(isoOf(a.dueDate))}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      )}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-between">
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          {step > 0 ? (
            <Button variant="secondary" leftIcon={<ArrowLeft className="size-5" />} onClick={back}>
              Voltar
            </Button>
          ) : (
            <Link to={base} className="inline-flex min-h-[var(--tap)] items-center justify-center rounded-[var(--r-md)] px-4 font-semibold text-primary hover:bg-primary-soft">
              Cancelar
            </Link>
          )}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {step >= 2 && tpl && (
            <Button variant="secondary" leftIcon={<Save className="size-5" />} loading={saving === 'rascunho'} disabled={!!saving} onClick={() => save('rascunho')}>
              Salvar como rascunho
            </Button>
          )}
          {step < 3 ? (
            <Button rightIcon={<ArrowRight className="size-5" />} onClick={next}>
              Continuar
            </Button>
          ) : (
            <Button onClick={() => setConfirm(true)}>Criar PAE</Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        loading={saving === 'ativo'}
        title="Criar este PAE?"
        description={`O PAE ficará ativo para ${patient.name} e as ações aparecerão para os responsáveis. A versão 1 será registrada no histórico.`}
        confirmLabel="Criar PAE"
        onCancel={() => setConfirm(false)}
        onConfirm={() => save('ativo')}
      />
    </div>
  )
}

function DynamicField({ field, value, error, onChange }: { field: PaeTemplateField; value: string; error?: string; onChange: (v: string) => void }) {
  const common = { label: field.label, required: field.required, error }
  switch (field.type) {
    case 'texto_longo':
      return <Textarea {...common} value={value} onChange={(e) => onChange(e.target.value)} className="md:col-span-2" />
    case 'selecao':
      return <SelectInput {...common} placeholder="Selecione" value={value} onChange={(e) => onChange(e.target.value)} options={(field.options ?? []).map((o) => ({ value: o, label: o }))} />
    case 'data':
      return <TextInput {...common} type="date" value={value} onChange={(e) => onChange(e.target.value)} />
    case 'numero':
      return <TextInput {...common} type="number" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} />
    case 'sim_nao':
      return <ChoiceGroup {...common} value={value} onChange={onChange} options={[{ value: 'Sim', label: 'Sim' }, { value: 'Não', label: 'Não' }]} />
    default:
      return <TextInput {...common} value={value} onChange={(e) => onChange(e.target.value)} />
  }
}
