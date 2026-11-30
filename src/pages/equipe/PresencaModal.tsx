import { useMemo, useState } from 'react'
import { Button, ChoiceGroup, SearchSelect, SelectInput, Sheet, Textarea, TextInput, useToast } from '@/components/ui'
import { dateKey } from '@/data/agenda'
import { KIND_LABEL, PERIOD_LABEL, newMemberId, type MemberKind, type Period } from '@/data/equipe'
import { dmy } from '@/data/odonto'
import { useEquipe } from './shared'
import { useDemo } from '@/state/demo'

export default function PresencaModal({ open, defaultDate, onClose }: { open: boolean; defaultDate: string; onClose: () => void }) {
  if (!open) return null
  return <Form defaultDate={defaultDate} onClose={onClose} />
}

function Form({ defaultDate, onClose }: { defaultDate: string; onClose: () => void }) {
  const { members, presence, setPresence } = useEquipe()
  const toast = useToast()
  const { forceError } = useDemo()
  const today = dateKey(new Date())
  const [f, setF] = useState({ kind: '' as '' | MemberKind, memberId: '', date: defaultDate > today ? today : defaultDate, period: '' as '' | Period, notes: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const clear = (k: string) => setErrs((e) => ({ ...e, [k]: '' }))
  const options = useMemo(() => members.filter((m) => m.active && (!f.kind || m.kind === f.kind)).map((m) => ({ value: m.id, label: m.name, description: `${KIND_LABEL[m.kind]} · ${m.role || m.area}` })), [members, f.kind])

  const pickMember = (id: string) => {
    const m = members.find((x) => x.id === id)
    setF((s) => ({ ...s, memberId: id, kind: m?.kind ?? s.kind, period: s.period || m?.shift || '' }))
    clear('memberId')
  }
  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.memberId) e.memberId = 'Escolha a pessoa.'
    if (!f.date) e.date = 'Informe a data.'
    else if (f.date > today) e.date = 'Registre presenças de hoje ou de dias anteriores.'
    if (!f.period) e.period = 'Escolha o período.'
    if (!e.memberId && !e.date && presence.some((p) => p.memberId === f.memberId && p.date === f.date)) e.memberId = 'Esta pessoa já tem presença registrada neste dia.'
    setErrs(e)
    if (Object.keys(e).length) return
    if (forceError) return toast.error('Não foi possível registrar a presença.', 'O que você digitou foi mantido. Tente novamente.')
    const m = members.find((x) => x.id === f.memberId)
    setPresence((l) => [...l, { id: newMemberId('p'), memberId: f.memberId, date: f.date, period: f.period as Period, notes: f.notes.trim() }])
    toast.success('Presença registrada', `${m?.name} · ${dmy(f.date)} · ${PERIOD_LABEL[f.period as Period].toLowerCase()}`)
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title="Registrar presença" description="Informe quem trabalhou e em que período."
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={submit}>Registrar presença</Button></div>}>
      <div className="space-y-4">
        <SelectInput label="Vínculo" value={f.kind} onChange={(e) => setF((s) => ({ ...s, kind: e.target.value as '' | MemberKind, memberId: '' }))} placeholder="Todos" hint="Filtra a lista de pessoas."
          options={(Object.keys(KIND_LABEL) as MemberKind[]).map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
        <SearchSelect label="Pessoa" required value={f.memberId} error={errs.memberId} onChange={pickMember} options={options} placeholder="Busque pelo nome" searchPlaceholder="Digite o nome" />
        <TextInput label="Data" type="date" required max={today} value={f.date} error={errs.date} onChange={(e) => { setF((s) => ({ ...s, date: e.target.value })); clear('date') }} />
        <ChoiceGroup label="Período" required columns={3} value={f.period} error={errs.period} onChange={(v) => { setF((s) => ({ ...s, period: v as Period })); clear('period') }}
          options={(Object.keys(PERIOD_LABEL) as Period[]).map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />
        <Textarea label="Observação" rows={3} value={f.notes} onChange={(e) => setF((s) => ({ ...s, notes: e.target.value }))} />
      </div>
    </Sheet>
  )
}
