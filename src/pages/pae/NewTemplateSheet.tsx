import { useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import type { PaeFieldType, PaeTemplate, PaeTemplateAction, PaeTemplateField } from '@/lib/types'
import { staffName } from '@/data/staff'
import { uid } from '@/lib/format'
import { useCollection } from '@/state/store'
import { useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { Alert, Badge, Button, ConfirmDialog, IconButton, SearchSelect, SectionTitle, SelectInput, Sheet, Switch, TextInput, Textarea, useToast } from '@/components/ui'
import { FIELD_TYPE_LABEL, delay, staffOptions } from './pae-utils'

/** Cadastro de um novo modelo de PAE (US-129). O modelo nasce vigente, na versão 1, com histórico. */
export default function NewTemplateSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return <Form onClose={onClose} />
}

function Form({ onClose }: { onClose: () => void }) {
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [templates, setTemplates] = useCollection('paeTemplates')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [owners, setOwners] = useState<string[]>([user.id])
  const [fields, setFields] = useState<PaeTemplateField[]>([])
  const [actions, setActions] = useState<PaeTemplateAction[]>([{ id: uid('a'), title: '', roleLabel: '', offsetDays: 7 }])
  const [showErr, setShowErr] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [fail, setFail] = useState(false)
  const guard = useUnsavedGuard(dirty && !saving)
  const touch = () => setDirty(true)

  const nameErr = name.trim().length < 3 ? 'Informe o nome do modelo (mínimo de 3 letras).' : templates.some((t) => t.name.trim().toLowerCase() === name.trim().toLowerCase()) ? 'Já existe um modelo com este nome.' : undefined
  const descErr = description.trim().length < 10 ? 'Descreva a finalidade do modelo.' : undefined
  const ownerErr = owners.length === 0 ? 'Escolha ao menos um responsável.' : undefined
  const fieldErr = (f: PaeTemplateField) => (f.label.trim() ? undefined : 'Informe o nome do campo.')
  const optErr = (f: PaeTemplateField) => (f.type === 'selecao' && (f.options ?? []).filter((o) => o.trim()).length < 2 ? 'Informe ao menos duas opções, separadas por vírgula.' : undefined)
  const actErr = (a: PaeTemplateAction) => ({ title: a.title.trim() ? undefined : 'Informe o título da ação.', role: a.roleLabel.trim() ? undefined : 'Informe quem executa.', days: a.offsetDays >= 0 && Number.isFinite(a.offsetDays) ? undefined : 'Use zero ou mais dias.' })
  const invalid = !!nameErr || !!descErr || !!ownerErr || actions.length === 0 || fields.some((f) => fieldErr(f) || optErr(f)) || actions.some((a) => Object.values(actErr(a)).some(Boolean))

  const setF = (i: number, p: Partial<PaeTemplateField>) => (touch(), setFields((l) => l.map((f, k) => (k === i ? { ...f, ...p } : f))))
  const setA = (i: number, p: Partial<PaeTemplateAction>) => (touch(), setActions((l) => l.map((f, k) => (k === i ? { ...f, ...p } : f))))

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
    const created: PaeTemplate = {
      id: uid('pt'),
      name: name.trim(),
      description: description.trim(),
      version: 1,
      status: 'vigente',
      responsibleIds: owners,
      updatedAt: now,
      fields: fields.map((f) => ({ ...f, label: f.label.trim(), options: f.type === 'selecao' ? (f.options ?? []).map((o) => o.trim()).filter(Boolean) : undefined })),
      actions: actions.map((a) => ({ ...a, title: a.title.trim(), roleLabel: a.roleLabel.trim() })),
      versions: [{ version: 1, at: now, byId: user.id, summary: 'Modelo criado.' }],
    }
    setTemplates((l) => [created, ...l])
    setDirty(false)
    setSaving(false)
    setConfirm(false)
    toast.success('Modelo cadastrado', `"${created.name}" está vigente na versão 1 e já pode ser usado em novos PAEs.`)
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
        title="Novo modelo de PAE"
        description="Defina os campos e as ações que serão copiados para cada PAE criado a partir deste modelo."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button onClick={() => (setShowErr(true), !invalid && setConfirm(true))}>Cadastrar modelo</Button>
          </div>
        }
      >
        <div className="space-y-6 pb-4">
          {fail && <Alert tone="danger" title="Não foi possível cadastrar o modelo" action={<Button size="sm" onClick={() => setConfirm(true)}>Tentar novamente</Button>}>Nada foi salvo. Tente novamente.</Alert>}
          <section className="space-y-3">
            <TextInput label="Nome do modelo" required value={name} onChange={(e) => (touch(), setName(e.target.value))} error={showErr ? nameErr : undefined} placeholder="Ex.: Prevenção de lesões por pressão" />
            <Textarea label="Descrição" required rows={3} value={description} onChange={(e) => (touch(), setDescription(e.target.value))} error={showErr ? descErr : undefined} />
            <div>
              <SearchSelect
                label="Adicionar responsável pelo modelo"
                required
                options={staffOptions.filter((o) => !owners.includes(o.value))}
                value=""
                onChange={(id) => id && (touch(), setOwners((l) => [...l, id]))}
                placeholder="Buscar na equipe"
                error={showErr ? ownerErr : undefined}
              />
              {owners.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {owners.map((id) => (
                    <Badge key={id} tone="petrol" className="gap-2">
                      {staffName(id)}
                      <IconButton label={`Remover ${staffName(id)}`} onClick={() => (touch(), setOwners((l) => l.filter((x) => x !== id)))} className="size-7 min-h-0 text-primary"><X className="size-3.5" /></IconButton>
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <SectionTitle level={3} title="Campos" description="Informações que a equipe preenche em cada PAE. Pode ficar sem campos." />
            {fields.map((f, i) => (
              <div key={f.id} className="space-y-3 rounded-[var(--r-md)] border border-line p-3">
                <TextInput label={`Campo ${i + 1}`} required value={f.label} onChange={(e) => setF(i, { label: e.target.value })} error={showErr ? fieldErr(f) : undefined} />
                <SelectInput label="Tipo" required value={f.type} onChange={(e) => setF(i, { type: e.target.value as PaeFieldType })} options={(Object.keys(FIELD_TYPE_LABEL) as PaeFieldType[]).map((k) => ({ value: k, label: FIELD_TYPE_LABEL[k] }))} />
                {f.type === 'selecao' && <TextInput label="Opções" required hint="Separe as opções com vírgula." value={(f.options ?? []).join(', ')} onChange={(e) => setF(i, { options: e.target.value.split(',').map((s) => s.trimStart()) })} error={showErr ? optErr(f) : undefined} />}
                <Switch label="Preenchimento obrigatório" checked={f.required} onChange={(v) => setF(i, { required: v })} />
                <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" />} onClick={() => (touch(), setFields((l) => l.filter((_, k) => k !== i)))}>Remover campo {i + 1}</Button>
              </div>
            ))}
            <Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => (touch(), setFields((l) => [...l, { id: uid('f'), label: '', type: 'texto', required: false }]))}>Adicionar campo</Button>
          </section>

          <section className="space-y-3">
            <SectionTitle level={3} title="Ações" description="Tarefas geradas em cada PAE, com quem executa e o prazo a partir do início." />
            {actions.map((a, i) => {
              const e = showErr ? actErr(a) : { title: undefined, role: undefined, days: undefined }
              return (
                <div key={a.id} className="space-y-3 rounded-[var(--r-md)] border border-line p-3">
                  <Textarea label={`Ação ${i + 1}`} required rows={2} value={a.title} onChange={(ev) => setA(i, { title: ev.target.value })} error={e.title} className="[&_textarea]:min-h-20" />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <TextInput label="Quem executa" required value={a.roleLabel} onChange={(ev) => setA(i, { roleLabel: ev.target.value })} error={e.role} />
                    <TextInput label="Prazo (dias após o início)" required type="number" inputMode="numeric" min={0} value={a.offsetDays < 0 ? '' : String(a.offsetDays)} onChange={(ev) => setA(i, { offsetDays: ev.target.value === '' ? -1 : Number(ev.target.value) })} error={e.days} />
                  </div>
                  <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" />} disabled={actions.length === 1} onClick={() => (touch(), setActions((l) => l.filter((_, k) => k !== i)))}>Remover ação {i + 1}</Button>
                </div>
              )
            })}
            <Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => (touch(), setActions((l) => [...l, { id: uid('a'), title: '', roleLabel: '', offsetDays: 7 }]))}>Adicionar ação</Button>
          </section>
        </div>
      </Sheet>
      <ConfirmDialog open={confirm} loading={saving} title="Cadastrar este modelo?" description="O modelo ficará vigente na versão 1 e poderá ser usado na criação de novos PAEs." confirmLabel="Cadastrar modelo" onCancel={() => setConfirm(false)} onConfirm={submit} />
    </>
  )
}
