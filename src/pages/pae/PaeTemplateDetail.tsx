import { useState } from 'react'
import { useParams } from 'react-router'
import { ArrowDown, ArrowUp, FilePlus2, History, Layers, Plus, Trash2, GitBranchPlus } from 'lucide-react'
import type { PaeFieldType, PaeTemplate, PaeTemplateAction, PaeTemplateField } from '@/lib/types'
import { staffName } from '@/data/staff'
import { formatDate, formatDateTime, plural, uid } from '@/lib/format'
import { DENIED_REASON } from '@/lib/permissions'
import { useCollection } from '@/state/store'
import { useCan, useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useLoadState } from '@/hooks/useLoadState'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { Alert, Badge, Button, Card, ConfirmDialog, Disclosure, EmptyState, ErrorState, IconButton, KeyValue, PageHeader, SectionTitle, Sheet, SelectInput, SkeletonList, Switch, TextInput, Textarea, useToast } from '@/components/ui'
import { FIELD_TYPE_LABEL, StartPaeSheet, TemplateStatusBadge, delay, staffNames } from './pae-utils'

export default function PaeTemplateDetail() {
  const { templateId } = useParams()
  const [templates, setTemplates] = useCollection('paeTemplates')
  const can = useCan()
  const { status, retry } = useLoadState(`pae:template:${templateId}`)
  const [editing, setEditing] = useState(false)
  const [use, setUse] = useState(false)
  const toast = useToast()
  const t = templates.find((x) => x.id === templateId)
  const crumbs = [{ label: 'PAE', to: '/pae' }, { label: 'Modelos' }]

  if (status === 'loading') return <SkeletonList count={4} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (!t)
    return (
      <EmptyState
        icon={<Layers />}
        title="Modelo não encontrado"
        description="O endereço pode estar incorreto ou o modelo não existe mais."
        action={
          <Button to="/pae" variant="secondary">
            Voltar aos planos de ação
          </Button>
        }
      />
    )

  const history = [...t.versions].sort((a, b) => b.version - a.version)
  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumbs={[...crumbs, { label: t.name }]}
        title={t.name}
        eyebrow={
          <span className="inline-flex flex-wrap items-center gap-2">
            <Badge tone="petrol">Versão {t.version}</Badge>
            <TemplateStatusBadge status={t.status} />
          </span>
        }
        description={`Atualizado em ${formatDate(t.updatedAt)}`}
        actions={
          <div className="flex flex-wrap gap-2">
            {t.status === 'vigente' && (
              <Button variant="secondary" leftIcon={<FilePlus2 className="size-5" />} onClick={() => setUse(true)} lockedReason={can('pae.create') ? undefined : DENIED_REASON}>
                Usar este modelo
              </Button>
            )}
            <Button leftIcon={<GitBranchPlus className="size-5" />} onClick={() => setEditing(true)} lockedReason={can('pae.template.manage') ? undefined : DENIED_REASON} disabled={t.status === 'arquivado'}>
              Nova versão
            </Button>
          </div>
        }
      />

      <Card>
        <KeyValue
          cols={2}
          items={[
            { label: 'Responsáveis pelo modelo', value: staffNames(t.responsibleIds) },
            { label: 'Resumo', value: `${plural(t.fields.length, 'campo', 'campos')} e ${plural(t.actions.length, 'ação', 'ações')}` },
          ]}
        />
        <p className="mt-4 text-ink-2">{t.description}</p>
        <p className="mt-3 text-sm text-ink-3">PAEs já criados continuam com a versão do modelo usada na criação deles.</p>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Campos do PAE" description="Preenchidos ao criar o plano." />
          <ul className="divide-y divide-line">
            {t.fields.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="min-w-0 font-medium text-ink">{f.label}</span>
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{FIELD_TYPE_LABEL[f.type]}</Badge>
                  <Badge tone={f.required ? 'orange' : 'neutral'}>{f.required ? 'Obrigatório' : 'Opcional'}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <SectionTitle title="Ações do modelo" description="Prazo contado a partir do início do PAE." />
          <ul className="divide-y divide-line">
            {t.actions.map((a) => (
              <li key={a.id} className="py-3">
                <p className="font-medium text-ink">{a.title}</p>
                <p className="mt-1 text-sm text-ink-2">
                  {a.roleLabel} · prazo: {a.offsetDays === 0 ? 'no dia do início' : `+${a.offsetDays} ${a.offsetDays === 1 ? 'dia' : 'dias'}`}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <section>
        <SectionTitle title="Histórico de versões" icon={<History />} />
        {history.length === 0 ? (
          <p className="rounded-[var(--r-md)] border border-dashed border-line-strong p-4 text-ink-2">Este modelo ainda não tem versões publicadas.</p>
        ) : (
          <div className="space-y-2">
            {history.map((v) => (
              <Disclosure key={v.version} title={`Versão ${v.version}`} summary={`${formatDateTime(v.at)} · ${staffName(v.byId)}`} badge={<Badge tone={v.version === t.version ? 'ok' : 'neutral'}>{v.version === t.version ? 'Versão atual' : 'Anterior'}</Badge>}>
                <p className="text-ink">{v.summary}</p>
                {v.version !== t.version && <p className="mt-2 text-sm font-semibold text-ink-3">Versão anterior — somente leitura</p>}
              </Disclosure>
            ))}
          </div>
        )}
      </section>

      {editing && (
        <NewVersionSheet
          template={t}
          onClose={() => setEditing(false)}
          onSave={(next) => {
            setTemplates((prev) => prev.map((x) => (x.id === next.id ? next : x)))
            setEditing(false)
            toast.success('Nova versão publicada', `Versão ${next.version} do modelo está vigente. PAEs já criados não foram alterados.`)
          }}
        />
      )}
      <StartPaeSheet open={use} onClose={() => setUse(false)} templateId={t.id} />
    </div>
  )
}

function NewVersionSheet({ template, onClose, onSave }: { template: PaeTemplate; onClose: () => void; onSave: (t: PaeTemplate) => void }) {
  const user = useUser()
  const { forceError } = useDemo()
  const [fields, setFields] = useState<PaeTemplateField[]>(() => template.fields.map((f) => ({ ...f })))
  const [actions, setActions] = useState<PaeTemplateAction[]>(() => template.actions.map((a) => ({ ...a })))
  const [summary, setSummary] = useState('')
  const [dirty, setDirty] = useState(false)
  const [showErr, setShowErr] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fail, setFail] = useState(false)
  const guard = useUnsavedGuard(dirty && !saving)

  const touch = () => setDirty(true)
  const setF = (i: number, p: Partial<PaeTemplateField>) => (touch(), setFields((l) => l.map((f, k) => (k === i ? { ...f, ...p } : f))))
  const setA = (i: number, p: Partial<PaeTemplateAction>) => (touch(), setActions((l) => l.map((f, k) => (k === i ? { ...f, ...p } : f))))
  const move = <T,>(list: T[], i: number, d: number) => {
    const j = i + d
    if (j < 0 || j >= list.length) return list
    const c = [...list]
    ;[c[i], c[j]] = [c[j], c[i]]
    return c
  }

  const fieldErr = (f: PaeTemplateField) => (f.label.trim() ? undefined : 'Informe o nome do campo.')
  const optErr = (f: PaeTemplateField) => (f.type === 'selecao' && (f.options ?? []).filter(Boolean).length < 2 ? 'Informe ao menos duas opções, separadas por vírgula.' : undefined)
  const actErr = (a: PaeTemplateAction) => ({ title: a.title.trim() ? undefined : 'Informe o título da ação.', role: a.roleLabel.trim() ? undefined : 'Informe quem executa.', days: a.offsetDays >= 0 && Number.isFinite(a.offsetDays) ? undefined : 'Use zero ou mais dias.' })
  const summaryErr = summary.trim().length < 5 ? 'Descreva o que mudou nesta versão.' : undefined
  const invalid = !!summaryErr || actions.length === 0 || fields.length === 0 || fields.some((f) => fieldErr(f) || optErr(f)) || actions.some((a) => Object.values(actErr(a)).some(Boolean))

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
    onSave({
      ...template,
      version: template.version + 1,
      status: 'vigente',
      updatedAt: new Date().toISOString(),
      fields: fields.map((f) => ({ ...f, label: f.label.trim(), options: f.type === 'selecao' ? (f.options ?? []).map((o) => o.trim()).filter(Boolean) : undefined })),
      actions: actions.map((a) => ({ ...a, title: a.title.trim(), roleLabel: a.roleLabel.trim() })),
      versions: [...template.versions, { version: template.version + 1, at: new Date().toISOString(), byId: user.id, summary: summary.trim() }],
    })
  }

  return (
    <>
      {guard}
      <Sheet
        open
        variant="drawer"
        size="xl"
        onClose={onClose}
        title={`Nova versão de "${template.name}"`}
        description={`Você está editando a partir da versão ${template.version}. A versão atual continua no histórico.`}
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                setShowErr(true)
                if (!invalid) setConfirm(true)
              }}
            >
              Publicar nova versão
            </Button>
          </div>
        }
      >
        <div className="space-y-6 pb-4">
          {fail && (
            <Alert tone="danger" title="Não foi possível publicar a nova versão" action={<Button size="sm" onClick={() => setConfirm(true)}>Tentar novamente</Button>}>
              Nada foi alterado no modelo. Tente novamente.
            </Alert>
          )}
          <section className="space-y-3">
            <SectionTitle level={3} title="Campos" />
            {fields.map((f, i) => (
              <div key={f.id} className="space-y-3 rounded-[var(--r-md)] border border-line p-3">
                <TextInput label={`Campo ${i + 1}`} required value={f.label} onChange={(e) => setF(i, { label: e.target.value })} error={showErr ? fieldErr(f) : undefined} />
                <SelectInput label="Tipo" value={f.type} onChange={(e) => setF(i, { type: e.target.value as PaeFieldType })} options={(Object.keys(FIELD_TYPE_LABEL) as PaeFieldType[]).map((k) => ({ value: k, label: FIELD_TYPE_LABEL[k] }))} />
                {f.type === 'selecao' && <TextInput label="Opções" required hint="Separe as opções com vírgula." value={(f.options ?? []).join(', ')} onChange={(e) => setF(i, { options: e.target.value.split(',').map((s) => s.trimStart()) })} error={showErr ? optErr(f) : undefined} />}
                <Switch label="Preenchimento obrigatório" checked={f.required} onChange={(v) => setF(i, { required: v })} />
                <div className="flex flex-wrap gap-1">
                  <IconButton label={`Mover campo ${i + 1} para cima`} disabled={i === 0} onClick={() => (touch(), setFields((l) => move(l, i, -1)))}>
                    <ArrowUp className="size-5" />
                  </IconButton>
                  <IconButton label={`Mover campo ${i + 1} para baixo`} disabled={i === fields.length - 1} onClick={() => (touch(), setFields((l) => move(l, i, 1)))}>
                    <ArrowDown className="size-5" />
                  </IconButton>
                  <IconButton label={`Remover campo ${i + 1}`} onClick={() => (touch(), setFields((l) => l.filter((_, k) => k !== i)))}>
                    <Trash2 className="size-5" />
                  </IconButton>
                </div>
              </div>
            ))}
            {showErr && fields.length === 0 && <p className="font-semibold text-danger-ink">Inclua ao menos um campo.</p>}
            <Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => (touch(), setFields((l) => [...l, { id: uid('f'), label: '', type: 'texto', required: false }]))}>
              Adicionar campo
            </Button>
          </section>

          <section className="space-y-3">
            <SectionTitle level={3} title="Ações" />
            {actions.map((a, i) => {
              const e = showErr ? actErr(a) : { title: undefined, role: undefined, days: undefined }
              return (
                <div key={a.id} className="space-y-3 rounded-[var(--r-md)] border border-line p-3">
                  <Textarea label={`Ação ${i + 1}`} required rows={2} value={a.title} onChange={(ev) => setA(i, { title: ev.target.value })} error={e.title} className="[&_textarea]:min-h-20" />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <TextInput label="Quem executa" required value={a.roleLabel} onChange={(ev) => setA(i, { roleLabel: ev.target.value })} error={e.role} />
                    <TextInput label="Prazo (dias após o início)" required type="number" inputMode="numeric" min={0} value={String(a.offsetDays)} onChange={(ev) => setA(i, { offsetDays: ev.target.value === '' ? -1 : Number(ev.target.value) })} error={e.days} />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <IconButton label={`Mover ação ${i + 1} para cima`} disabled={i === 0} onClick={() => (touch(), setActions((l) => move(l, i, -1)))}>
                      <ArrowUp className="size-5" />
                    </IconButton>
                    <IconButton label={`Mover ação ${i + 1} para baixo`} disabled={i === actions.length - 1} onClick={() => (touch(), setActions((l) => move(l, i, 1)))}>
                      <ArrowDown className="size-5" />
                    </IconButton>
                    <IconButton label={`Remover ação ${i + 1}`} onClick={() => (touch(), setActions((l) => l.filter((_, k) => k !== i)))}>
                      <Trash2 className="size-5" />
                    </IconButton>
                  </div>
                </div>
              )
            })}
            {showErr && actions.length === 0 && <p className="font-semibold text-danger-ink">Inclua ao menos uma ação.</p>}
            <Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => (touch(), setActions((l) => [...l, { id: uid('a'), title: '', roleLabel: '', offsetDays: 7 }]))}>
              Adicionar ação
            </Button>
          </section>

          <Textarea label="O que mudou nesta versão?" required value={summary} onChange={(e) => (touch(), setSummary(e.target.value))} error={showErr ? summaryErr : undefined} hint="Este texto aparece no histórico de versões." counter={{ value: summary.length, max: 300 }} maxLength={300} />
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        loading={saving}
        title={`Publicar a versão ${template.version + 1}?`}
        description="A nova versão passa a ser a vigente para novos PAEs. PAEs já criados mantêm a versão do modelo com a qual foram criados e não serão alterados."
        confirmLabel="Publicar nova versão"
        onCancel={() => setConfirm(false)}
        onConfirm={submit}
      />
    </>
  )
}

