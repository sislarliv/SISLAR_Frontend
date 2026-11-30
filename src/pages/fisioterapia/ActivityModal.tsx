import { useState } from 'react'
import { Button, SegmentedControl, Sheet, TextInput, Textarea } from '@/components/ui'
import { LEVEL_LABEL, newId, type Level, type PhysioActivity } from '@/data/fisioterapia'

export default function ActivityModal({ open, initial, onSave, onClose }: { open: boolean; initial?: PhysioActivity | null; onSave: (a: PhysioActivity) => void; onClose: () => void }) {
  if (!open) return null
  return <Form initial={initial} onSave={onSave} onClose={onClose} />
}

function Form({ initial, onSave, onClose }: { initial?: PhysioActivity | null; onSave: (a: PhysioActivity) => void; onClose: () => void }) {
  const [f, setF] = useState({
    description: initial?.description ?? '',
    frequency: initial?.frequency ?? '',
    minutes: initial ? String(initial.minutes) : '',
    level: (initial?.level ?? 'leve') as Level,
    adjust: initial?.adjust ?? '',
    notes: initial?.notes ?? '',
  })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((s) => ({ ...s, [k]: v }))
    setErrs((e) => ({ ...e, [k]: '' }))
  }
  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.description.trim()) e.description = 'Descreva a atividade.'
    if (!f.frequency.trim()) e.frequency = 'Informe a frequência, por exemplo: 3x por semana.'
    const m = Number(f.minutes)
    if (!f.minutes || !Number.isInteger(m) || m < 1 || m > 240) e.minutes = 'Informe a duração em minutos, de 1 a 240.'
    setErrs(e)
    if (Object.values(e).some(Boolean)) return
    onSave({ id: initial?.id ?? newId('fa'), description: f.description.trim(), frequency: f.frequency.trim(), minutes: m, level: f.level, adjust: f.adjust.trim(), notes: f.notes.trim() })
  }
  return (
    <Sheet
      open
      onClose={onClose}
      title={initial ? 'Editar atividade' : 'Nova atividade'}
      description="Exercício ou conduta que faz parte do plano de tratamento."
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit}>{initial ? 'Salvar atividade' : 'Adicionar atividade'}</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <TextInput label="Descrição" required value={f.description} error={errs.description} onChange={(e) => set('description', e.target.value)} placeholder="Ex.: Caminhada assistida" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Frequência" required value={f.frequency} error={errs.frequency} onChange={(e) => set('frequency', e.target.value)} placeholder="Ex.: 3x por semana" />
          <TextInput label="Duração" required type="number" inputMode="numeric" min={1} max={240} suffix="min" value={f.minutes} error={errs.minutes} onChange={(e) => set('minutes', e.target.value)} />
        </div>
        <div>
          <span className="mb-1.5 block font-semibold text-ink">Intensidade</span>
          <SegmentedControl<Level> label="Intensidade" value={f.level} onChange={(v) => set('level', v)} options={(Object.keys(LEVEL_LABEL) as Level[]).map((l) => ({ value: l, label: LEVEL_LABEL[l] }))} />
        </div>
        <TextInput label="Configuração / ajuste" value={f.adjust} onChange={(e) => set('adjust', e.target.value)} hint="Campo livre: o modelo de intensidade ainda será validado pela instituição." placeholder="Ex.: faixa amarela, 3 séries de 10" />
        <Textarea label="Observações" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>
    </Sheet>
  )
}
