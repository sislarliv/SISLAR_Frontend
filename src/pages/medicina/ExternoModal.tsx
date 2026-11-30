import { useState } from 'react'
import { Button, Sheet, Textarea, TextInput, useToast } from '@/components/ui'
import { dateKey } from '@/data/agenda'
import { newId } from '@/data/medicina'
import { dmy } from '@/data/odonto'
import { useMed } from './shared'

export default function ExternoModal({ open, patient, onClose }: { open: boolean; patient: string; onClose: () => void }) {
  if (!open) return null
  return <Form patient={patient} onClose={onClose} />
}

function Form({ patient, onClose }: { patient: string; onClose: () => void }) {
  const { setOdonto } = useMed()
  const toast = useToast()
  const today = dateKey(new Date())
  const [f, setF] = useState({ place: '', date: today, type: '', pro: '', notes: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = (k: keyof typeof f, v: string) => { setF((s) => ({ ...s, [k]: v })); setErrs((e) => ({ ...e, [k]: '' })) }
  const submit = () => {
    const e: Record<string, string> = {}
    if (f.place.trim().length < 2) e.place = 'Informe o local do atendimento.'
    if (!f.date) e.date = 'Informe a data.'
    else if (f.date > today) e.date = 'A data não pode ser futura.'
    if (f.type.trim().length < 3) e.type = 'Informe o tipo de tratamento.'
    setErrs(e)
    if (Object.keys(e).length) return
    setOdonto((l) => [...l, { id: newId('o'), kind: 'externo', patient, date: f.date, place: f.place.trim(), treatType: f.type.trim(), proName: f.pro.trim() || undefined, notes: f.notes.trim() }])
    toast.success('Tratamento externo registrado', `${patient} · ${dmy(f.date)} · ${f.place.trim()}`)
    onClose()
  }
  return (
    <Sheet open onClose={onClose} title="Tratamento realizado fora da instituição" description={`Registro para ${patient}. Aparecerá na linha do tempo com a etiqueta “Externo”.`}
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={submit}>Registrar tratamento</Button></div>}>
      <div className="space-y-4">
        <TextInput label="Local externo" required value={f.place} error={errs.place} placeholder="Ex.: Clínica Odontológica Sorriso" onChange={(e) => set('place', e.target.value)} />
        <TextInput label="Data" type="date" required max={today} value={f.date} error={errs.date} onChange={(e) => set('date', e.target.value)} />
        <TextInput label="Tipo de tratamento" required value={f.type} error={errs.type} placeholder="Ex.: Extração, prótese, canal" onChange={(e) => set('type', e.target.value)} />
        <TextInput label="Profissional / instituição" value={f.pro} onChange={(e) => set('pro', e.target.value)} />
        <Textarea label="Observações" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>
    </Sheet>
  )
}
