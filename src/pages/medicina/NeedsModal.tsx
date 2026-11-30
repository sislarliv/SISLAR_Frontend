import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button, Checkbox, Sheet, SelectInput, TextInput, useToast } from '@/components/ui'
import { minToTime } from '@/data/agenda'
import { DAY_ORDER, DAY_SHORT, PLACE_LABEL, newId, tMin, type Need, type Place } from '@/data/medicina'
import { useMed } from './shared'

interface Row { id: string; label: string; place: Place; days: number[]; from: string; to: string }

export default function NeedsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return <Form onClose={onClose} />
}
function Form({ onClose }: { onClose: () => void }) {
  const { needs, setNeeds } = useMed()
  const toast = useToast()
  const [rows, setRows] = useState<Row[]>(() => needs.map((n) => ({ ...n, from: minToTime(n.from), to: minToTime(n.to) })))
  const [err, setErr] = useState('')
  const patch = (id: string, p: Partial<Row>) => { setRows((l) => l.map((r) => (r.id === id ? { ...r, ...p } : r))); setErr('') }
  const save = () => {
    const bad = rows.find((r) => !r.label.trim() || r.days.length === 0 || tMin(r.to) <= tMin(r.from))
    if (bad) return setErr('Em cada regra: informe o nome, ao menos um dia e um horário final depois do inicial.')
    const next: Need[] = rows.map((r) => ({ id: r.id, label: r.label.trim(), place: r.place, days: r.days, from: tMin(r.from), to: tMin(r.to) }))
    setNeeds(next)
    toast.success('Necessidade de cobertura atualizada.')
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Editar necessidade de cobertura" description="Regras simples: quem deve haver, onde, em quais dias e horários." size="lg"
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={save}>Salvar necessidade</Button></div>}>
      <div className="space-y-4">
        {rows.length === 0 && <p className="text-ink-3">Nenhuma regra. Sem regras, o sistema não aponta lacunas.</p>}
        {rows.map((r) => (
          <fieldset key={r.id} data-surface className="space-y-3 rounded-[var(--r-lg)] border border-line bg-surface p-4">
            <legend className="sr-only">Regra {r.label}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput label="Profissional necessário" value={r.label} onChange={(e) => patch(r.id, { label: e.target.value })} placeholder="Ex.: Clínico geral" />
              <SelectInput label="Local" value={r.place} onChange={(e) => patch(r.id, { place: e.target.value as Place })} options={(Object.keys(PLACE_LABEL) as Place[]).map((p) => ({ value: p, label: PLACE_LABEL[p] }))} />
            </div>
            <div className="flex flex-wrap gap-x-4">
              {DAY_ORDER.map((d) => <Checkbox key={d} label={DAY_SHORT[d]} checked={r.days.includes(d)} onChange={(v) => patch(r.id, { days: v ? [...r.days, d] : r.days.filter((x) => x !== d) })} />)}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <TextInput label="Das" type="time" step={300} value={r.from} onChange={(e) => patch(r.id, { from: e.target.value })} />
              <TextInput label="Até" type="time" step={300} value={r.to} onChange={(e) => patch(r.id, { to: e.target.value })} />
            </div>
            <Button variant="ghost" leftIcon={<Trash2 className="size-5" />} onClick={() => setRows((l) => l.filter((x) => x.id !== r.id))}>Remover regra</Button>
          </fieldset>
        ))}
        {err && <p role="alert" className="text-sm font-semibold text-danger-ink">{err}</p>}
        <Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => setRows((l) => [...l, { id: newId('n'), label: '', place: 'medico', days: [1, 2, 3, 4, 5], from: '08:00', to: '12:00' }])}>Adicionar regra</Button>
      </div>
    </Sheet>
  )
}
