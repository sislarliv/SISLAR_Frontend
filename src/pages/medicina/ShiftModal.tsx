import { useState } from 'react'
import { Button, Sheet, SelectInput, TextInput, useToast } from '@/components/ui'
import { fmtDM, minToTime } from '@/data/agenda'
import { PLACE_LABEL, SHIFT_LABEL, newId, placeOfSpecialty, tMin, type Place, type Shift, type ShiftStatus } from '@/data/medicina'
import { useMed } from './shared'
import { useDemo } from '@/state/demo'

export interface ShiftSeed { date: string; from: number; to: number; place?: Place }

export default function ShiftModal({ open, initial, seed, onClose }: { open: boolean; initial?: Shift | null; seed?: ShiftSeed | null; onClose: () => void }) {
  if (!open) return null
  return <Form initial={initial} seed={seed} onClose={onClose} />
}

function Form({ initial, seed, onClose }: { initial?: Shift | null; seed?: ShiftSeed | null; onClose: () => void }) {
  const { pros, shifts, setShifts } = useMed()
  const toast = useToast()
  const { forceError } = useDemo()
  const base = initial ?? seed
  const [f, setF] = useState({
    proId: initial?.proId ?? '',
    place: (base?.place ?? 'medico') as Place,
    date: base?.date ?? '',
    from: base ? minToTime(base.from) : '08:00',
    to: base ? minToTime(base.to) : '12:00',
    status: (initial?.status ?? 'confirmada') as ShiftStatus,
  })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = (k: keyof typeof f, v: string) => { setF((s) => ({ ...s, [k]: v })); setErrs((e) => ({ ...e, [k]: '' })) }
  const options = pros.filter((p) => p.active || p.id === initial?.proId)

  const pickPro = (id: string) => {
    const p = pros.find((x) => x.id === id)
    setF((s) => ({ ...s, proId: id, place: p ? placeOfSpecialty(p.specialty) : s.place }))
    setErrs((e) => ({ ...e, proId: '' }))
  }
  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.proId) e.proId = 'Escolha o profissional.'
    if (!f.date) e.date = 'Informe a data.'
    const a = tMin(f.from || '00:00'), b = tMin(f.to || '00:00')
    if (!f.from) e.from = 'Informe o horário inicial.'
    if (!f.to) e.to = 'Informe o horário final.'
    else if (f.from && b <= a) e.to = 'O horário final deve ser depois do inicial.'
    if (!Object.keys(e).length && f.status !== 'cancelada') {
      const clash = shifts.filter((s) => s.id !== initial?.id && s.date === f.date && s.status !== 'cancelada' && s.from < b && s.to > a)
      const same = clash.find((s) => s.proId === f.proId)
      const room = clash.find((s) => s.place === f.place)
      if (same) e.from = 'Este profissional já tem escala neste horário.'
      else if (room) e.from = `${PLACE_LABEL[f.place]} já está ocupado por ${pros.find((p) => p.id === room.proId)?.name ?? 'outro profissional'} neste horário.`
    }
    setErrs(e)
    if (Object.keys(e).length) return
    if (forceError) return toast.error('Não foi possível salvar a escala.', 'O que você digitou foi mantido. Tente novamente.')
    const s: Shift = { id: initial?.id ?? newId('s'), proId: f.proId, place: f.place, date: f.date, from: a, to: b, status: f.status }
    setShifts((l) => (initial ? l.map((x) => (x.id === s.id ? s : x)) : [...l, s]))
    toast.success(initial ? 'Escala atualizada' : 'Escala criada', `${pros.find((p) => p.id === f.proId)?.name} · ${fmtDM(f.date)} das ${f.from} às ${f.to}`)
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title={initial ? 'Editar escala' : 'Nova escala'} description="Defina quem atende, onde e em que horário."
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={submit}>{initial ? 'Salvar escala' : 'Criar escala'}</Button></div>}>
      <div className="space-y-4">
        <SelectInput label="Profissional" required value={f.proId} error={errs.proId} onChange={(e) => pickPro(e.target.value)} placeholder="Escolha o profissional" options={options.map((p) => ({ value: p.id, label: `${p.name} — ${p.specialty}` }))} />
        <SelectInput label="Local" required value={f.place} onChange={(e) => set('place', e.target.value)} options={(Object.keys(PLACE_LABEL) as Place[]).map((p) => ({ value: p, label: PLACE_LABEL[p] }))} />
        <TextInput label="Data" type="date" required value={f.date} error={errs.date} onChange={(e) => set('date', e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <TextInput label="Horário inicial" type="time" step={300} required value={f.from} error={errs.from} onChange={(e) => set('from', e.target.value)} />
          <TextInput label="Horário final" type="time" step={300} required value={f.to} error={errs.to} onChange={(e) => set('to', e.target.value)} />
        </div>
        <SelectInput label="Situação" required value={f.status} onChange={(e) => set('status', e.target.value)} options={(Object.keys(SHIFT_LABEL) as ShiftStatus[]).map((s) => ({ value: s, label: SHIFT_LABEL[s] }))} />
      </div>
    </Sheet>
  )
}
