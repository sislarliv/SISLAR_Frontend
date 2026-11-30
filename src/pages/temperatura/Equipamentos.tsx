import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ChevronRight, Cpu, Pencil, Plus, Power } from 'lucide-react'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, NoPermission, SelectInput, Sheet, SkeletonList, Switch, TextInput, useToast } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useLoadState } from '@/hooks/useLoadState'
import { EQUIP_KIND_LABEL, fmtC, lastReading } from '@/lib/supply'
import type { Equipment, EquipmentKind } from '@/lib/supply-types'
import { StatusBadge, equipView, parseTemp } from './shared'

interface Form {
  id?: string
  name: string
  kind: EquipmentKind
  location: string
  contents: string
  min: string
  max: string
  active: boolean
  sensorId?: string
}
const blank = (): Form => ({ name: '', kind: 'geladeira', location: '', contents: '', min: '2', max: '8', active: true })

export default function Equipamentos() {
  const { status, retry } = useLoadState('temp:equipamentos')
  const [equipment] = useCollection('equipment')
  const [readings] = useCollection('readings')
  const [sensors] = useCollection('sensors')
  const can = useCan()
  const { saveEquipment, setEquipmentActive } = useSupply()
  const toast = useToast()
  const [form, setForm] = useState<Form | null>(null)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [formErr, setFormErr] = useState('')
  const [toggle, setToggle] = useState<Equipment | null>(null)

  const manage = can('temperatura.manage')
  const lock = manage ? undefined : 'Exige a permissão de gerenciar equipamentos'

  if (!can('modulo.temperatura')) return <NoPermission what="o monitoramento de temperatura" />
  if (status === 'loading') return <SkeletonList count={3} lines={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  const openForm = (f: Form) => {
    setErrs({})
    setFormErr('')
    setForm(f)
  }
  const edit = (e: Equipment) => openForm({ id: e.id, name: e.name, kind: e.kind, location: e.location, contents: e.contents, min: String(e.minC).replace('.', ','), max: String(e.maxC).replace('.', ','), active: e.active, sensorId: e.sensorId })

  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!form) return
    const er: Record<string, string> = {}
    const min = parseTemp(form.min)
    const max = parseTemp(form.max)
    if (form.name.trim().length < 3) er.name = 'Informe o nome (mín. 3 caracteres).'
    if (!form.location.trim()) er.location = 'Informe o local.'
    if (min === null) er.min = 'Informe a temperatura mínima.'
    if (max === null) er.max = 'Informe a temperatura máxima.'
    if (min !== null && max !== null && min >= max) er.max = 'A mínima deve ser menor que a máxima.'
    setErrs(er)
    setFormErr('')
    if (Object.keys(er).length || min === null || max === null) return
    const r = saveEquipment({ id: form.id, name: form.name.trim(), kind: form.kind, location: form.location.trim(), contents: form.contents.trim(), minC: min, maxC: max, sensorId: form.sensorId })
    if (!r.ok) return setFormErr(r.error)
    if (!form.id && !form.active) setEquipmentActive(r.id, false)
    toast.success(form.id ? 'Equipamento atualizado' : 'Equipamento cadastrado', form.name.trim())
    setForm(null)
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))
  const sensorOf = (e: Equipment) => sensors.find((s) => s.id === e.sensorId)

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-base text-ink-2">{equipment.length} equipamentos cadastrados.</p>
        <Button leftIcon={<Plus className="size-5" />} onClick={() => openForm(blank())} lockedReason={lock}>Novo equipamento</Button>
      </div>
      {!manage && <Alert tone="info" title="Somente consulta">Seu perfil pode ver os equipamentos, mas não cadastrar nem alterar.</Alert>}

      {equipment.length === 0 ? (
        <EmptyState title="Nenhum equipamento cadastrado" description="Cadastre geladeiras, freezers e ambientes para acompanhar a temperatura." action={<Button onClick={() => openForm(blank())} lockedReason={lock}>Novo equipamento</Button>} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {equipment.map((e) => {
            const last = lastReading(readings, e.id)
            const sn = sensorOf(e)
            return (
              <li key={e.id} className="min-w-0">
                <Card className="flex h-full flex-col gap-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-lg font-bold text-ink">{e.name}</p>
                      <p className="text-sm text-ink-2">{EQUIP_KIND_LABEL[e.kind]} · {e.location}</p>
                    </div>
                    {e.active ? <StatusBadge state={equipView(e, readings, sensors)} /> : <Badge tone="neutral" icon={<Power />}>Inativo</Badge>}
                  </div>
                  <p className="text-sm text-ink-2">{e.contents || 'Sem descrição do conteúdo.'}</p>
                  <dl className="grid grid-cols-2 gap-2 text-sm">
                    <div><dt className="text-ink-3">Faixa</dt><dd className="font-bold text-ink">{fmtC(e.minC)} a {fmtC(e.maxC)}</dd></div>
                    <div><dt className="text-ink-3">Última leitura</dt><dd className="font-bold text-ink">{last ? fmtC(last.valueC) : 'Nenhuma'}</dd></div>
                    <div className="col-span-2"><dt className="text-ink-3">Sensor</dt><dd className="flex items-center gap-1.5 font-bold text-ink"><Cpu className="size-4" aria-hidden />{sn ? `${sn.label} (${sn.serial})` : 'Sem sensor (leitura manual)'}</dd></div>
                  </dl>
                  <div className="mt-auto flex flex-col gap-2 min-[420px]:flex-row">
                    <Button size="sm" variant="secondary" leftIcon={<Pencil className="size-4" />} onClick={() => edit(e)} lockedReason={lock}>Editar</Button>
                    <Button size="sm" variant="secondary" leftIcon={<Power className="size-4" />} onClick={() => (e.active ? setToggle(e) : (setEquipmentActive(e.id, true), toast.success('Equipamento ativado', e.name)))} lockedReason={lock}>{e.active ? 'Desativar' : 'Ativar'}</Button>
                    <Link to={e.id} className="inline-flex min-h-[var(--tap)] items-center justify-center gap-1 rounded-[var(--r-md)] px-3 font-bold text-primary hover:bg-primary-soft min-[420px]:ml-auto">Detalhes <ChevronRight className="size-4" aria-hidden /></Link>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

      <Sheet open={!!form} onClose={() => setForm(null)} variant="drawer" title={form?.id ? 'Editar equipamento' : 'Novo equipamento'} description="A faixa define quando uma leitura gera alerta.">
        {form && (
          <form onSubmit={submit} className="space-y-4" noValidate>
            {formErr && <Alert tone="danger" title="Não foi possível salvar">{formErr}</Alert>}
            <TextInput label="Nome" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errs.name} data-autofocus />
            <SelectInput label="Tipo" required value={form.kind} onChange={(e) => set('kind', e.target.value as EquipmentKind)} options={Object.entries(EQUIP_KIND_LABEL).map(([value, label]) => ({ value, label }))} />
            <TextInput label="Local" required value={form.location} onChange={(e) => set('location', e.target.value)} error={errs.location} />
            <TextInput label="Conteúdo armazenado" value={form.contents} onChange={(e) => set('contents', e.target.value)} />
            <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
              <TextInput label="Mínima" suffix="°C" required inputMode="decimal" value={form.min} onChange={(e) => set('min', e.target.value)} error={errs.min} />
              <TextInput label="Máxima" suffix="°C" required inputMode="decimal" value={form.max} onChange={(e) => set('max', e.target.value)} error={errs.max} />
            </div>
            <div className="rounded-[var(--r-md)] bg-surface-2 p-3 text-sm text-ink-2">
              <p className="font-bold text-ink">Sensor vinculado</p>
              <p>{form.sensorId ? (sensors.find((s) => s.id === form.sensorId)?.label ?? 'Sensor') : 'Nenhum.'} O vínculo é feito na aba Sensores (um sensor por equipamento).</p>
            </div>
            {!form.id && <Switch checked={form.active} onChange={(v) => set('active', v)} label="Equipamento ativo" description="Equipamentos inativos saem do painel e do checklist." />}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setForm(null)}>Cancelar</Button>
              <Button type="submit">Salvar equipamento</Button>
            </div>
          </form>
        )}
      </Sheet>

      <ConfirmDialog
        open={!!toggle}
        tone="warn"
        title="Desativar equipamento?"
        description={`${toggle?.name} deixa de aparecer no painel e no checklist diário. As leituras e alertas anteriores continuam no histórico.`}
        confirmLabel="Desativar"
        onCancel={() => setToggle(null)}
        onConfirm={() => {
          if (toggle) {
            const r = setEquipmentActive(toggle.id, false)
            if (r.ok) toast.success('Equipamento desativado', toggle.name)
            else toast.error('Não foi possível desativar', r.error)
          }
          setToggle(null)
        }}
      />
    </div>
  )
}
