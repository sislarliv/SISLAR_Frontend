import { useMemo, useState } from 'react'
import { BedDouble, CalendarSearch } from 'lucide-react'
import { Alert, Avatar, Badge, Button, SearchSelect, SelectInput, Sheet, TextInput, useToast } from '@/components/ui'
import { PATIENT_NAMES, PATIENT_ROOMS, dateKey, fmtDM, minToTime, parseKey } from '@/data/agenda'
import { CONSULTA_LABEL, SLOT_MIN, isMedical, nextDates, slotsFor, type Consulta, type Slot } from '@/data/consultas'
import { PLACE_LABEL, newId, type Place } from '@/data/medicina'
import { plural } from '@/lib/format'
import { MONTHS, WEEKDAYS_LONG } from '@/pages/agenda/shared'
import { useMed } from './shared'
import { useDemo } from '@/state/demo'

export const dayLabel = (key: string) => {
  const d = parseKey(key)
  return `${WEEKDAYS_LONG[(d.getDay() + 6) % 7]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`
}

export default function ConsultaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return <Form onClose={onClose} />
}

function Form({ onClose }: { onClose: () => void }) {
  const { pros, shifts, consultas, setConsultas } = useMed()
  const toast = useToast()
  const { forceError } = useDemo()
  const today = dateKey(new Date())
  const [f, setF] = useState({ patient: '', proId: '', date: '', time: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = (k: keyof typeof f, v: string) => { setF((s) => ({ ...s, [k]: v, ...(k !== 'time' ? { time: '' } : {}) })); setErrs((e) => ({ ...e, [k]: '' })) }
  const doctors = pros.filter((p) => p.active && isMedical(p))
  const pro = pros.find((p) => p.id === f.proId)
  const room = PATIENT_ROOMS[f.patient]

  const slots: Slot[] = useMemo(() => {
    if (!f.proId || !f.date) return []
    const now = new Date()
    const nowMin = now.getHours() * 60 + now.getMinutes()
    return slotsFor(f.proId, f.date, shifts, consultas).map((s) => (f.date === today && s.from <= nowMin && s.state === 'livre' ? { ...s, state: 'fora' as const } : s))
  }, [f.proId, f.date, shifts, consultas, today])
  const hasScale = slots.some((s) => s.state !== 'fora')
  const freeCount = slots.filter((s) => s.state === 'livre').length
  const noScale = !!f.proId && !!f.date && f.date >= today && !hasScale
  const suggestions = useMemo(() => (noScale || (f.proId && f.date && hasScale && !freeCount) ? nextDates(f.proId, f.date, shifts, consultas) : []), [noScale, f.proId, f.date, hasScale, freeCount, shifts, consultas])
  const picked = slots.find((s) => s.from === Number(f.time) && s.state === 'livre')
  const place: Place = picked?.place ?? 'medico'

  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.patient) e.patient = 'Escolha o idoso.'
    if (!f.proId) e.proId = 'Escolha o profissional.'
    if (!f.date) e.date = 'Informe a data.'
    else if (f.date < today) e.date = 'Escolha uma data de hoje em diante.'
    if (f.proId && f.date && !e.date && !noScale && !picked) e.time = 'Escolha um horário disponível.'
    if (!e.time && picked && f.patient) {
      const from = picked.from
      const clash = consultas.find((c) => c.patient === f.patient && c.date === f.date && c.status !== 'cancelada' && c.from < from + SLOT_MIN && c.to > from)
      if (clash) e.time = `${f.patient} já tem consulta às ${minToTime(clash.from)} neste dia.`
    }
    setErrs(e)
    if (Object.keys(e).length || !picked) return
    if (forceError) return toast.error('Não foi possível agendar a consulta.', 'O que você digitou foi mantido. Tente novamente.')
    const c: Consulta = { id: newId('c'), patient: f.patient, proId: f.proId, place: picked.place ?? 'medico', date: f.date, from: picked.from, to: picked.from + SLOT_MIN, status: 'agendada' }
    setConsultas((l) => [...l, c])
    toast.success('Consulta agendada', `${f.patient} · ${fmtDM(f.date)} às ${minToTime(c.from)} com ${pro?.name}`)
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title="Agendar consulta médica" description="Os horários vêm da escala do profissional."
      footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={submit}>Agendar consulta</Button></div>}>
      <div className="space-y-4">
        <div className="space-y-2">
          <SearchSelect label="Idoso" required value={f.patient} error={errs.patient} onChange={(v) => set('patient', v)} placeholder="Busque pelo nome" searchPlaceholder="Digite o nome do idoso"
            options={PATIENT_NAMES.map((n) => ({ value: n, label: n, description: `${PATIENT_ROOMS[n].room} · ${PATIENT_ROOMS[n].bed}` }))} />
          {room && (
            <div className="flex items-center gap-3 rounded-[var(--r-md)] border border-line bg-surface-2 p-3 anim-in">
              <Avatar name={f.patient} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{f.patient}</p>
                <p className="flex items-center gap-1.5 text-sm text-ink-2"><BedDouble className="size-4 text-ink-3" aria-hidden /> {room.room} · {room.bed}</p>
              </div>
            </div>
          )}
        </div>
        <SelectInput label="Profissional médico" required value={f.proId} error={errs.proId} onChange={(e) => set('proId', e.target.value)} placeholder="Escolha o profissional"
          options={doctors.map((p) => ({ value: p.id, label: `${p.name} — ${p.specialty}` }))} />
        <TextInput label="Data" type="date" required min={today} value={f.date} error={errs.date} onChange={(e) => set('date', e.target.value)} />

        {f.proId && f.date && f.date >= today && (
          noScale ? (
            <Alert tone="warn" title="Sem escala nesta data">
              {pro?.name} não atende em {dayLabel(f.date).toLowerCase()}.
              <NextDates dates={suggestions} onPick={(d) => set('date', d)} />
            </Alert>
          ) : (
            <fieldset className="space-y-2" aria-invalid={errs.time ? true : undefined}>
              <legend className="flex w-full items-baseline justify-between gap-3">
                <span className="text-base font-semibold text-ink">Horário</span>
                <span className="text-xs font-semibold text-danger-ink">Obrigatório</span>
              </legend>
              <ul className="grid grid-cols-3 gap-2 min-[420px]:grid-cols-4" aria-label="Horários de 30 minutos">
                {slots.map((s) => {
                  const on = String(s.from) === f.time
                  const why = s.state === 'ocupado' ? 'já ocupado' : s.state === 'fora' ? 'fora da escala' : 'disponível'
                  return (
                    <li key={s.from}>
                      <Button size="sm" block variant={on ? 'primary' : 'secondary'} disabled={s.state !== 'livre'} aria-pressed={on} aria-label={`${minToTime(s.from)}, ${why}`}
                        title={s.state === 'livre' ? undefined : s.state === 'ocupado' ? 'Horário já ocupado' : 'Fora da escala'} onClick={() => set('time', String(s.from))}
                        className={s.state === 'ocupado' ? 'line-through' : undefined}>
                        {minToTime(s.from)}
                      </Button>
                    </li>
                  )
                })}
              </ul>
              <p className="text-sm text-ink-3">Horários riscados já estão ocupados; os apagados estão fora da escala.</p>
              {errs.time && <p role="alert" className="text-sm font-semibold text-danger-ink">{errs.time}</p>}
              {hasScale && !freeCount && (
                <Alert tone="warn" title="Sem horários livres neste dia">
                  Todos os horários da escala já estão ocupados.
                  <NextDates dates={suggestions} onPick={(d) => set('date', d)} />
                </Alert>
              )}
            </fieldset>
          )
        )}

        <TextInput label="Local" readOnly value={PLACE_LABEL[place]} hint="Definido pela escala do profissional." onChange={() => {}} />
        <div className="flex items-center justify-between gap-3 rounded-[var(--r-md)] bg-surface-2 px-3.5 py-2.5">
          <span className="text-base font-semibold text-ink">Status da consulta</span>
          <Badge tone="petrol">{CONSULTA_LABEL.agendada}</Badge>
        </div>
      </div>
    </Sheet>
  )
}

function NextDates({ dates, onPick }: { dates: { date: string; free: number }[]; onPick: (d: string) => void }) {
  if (!dates.length) return <span className="mt-2 block text-sm">Não há datas próximas com escala. Peça ao gestor para incluir o profissional na escala.</span>
  return (
    <div className="mt-3">
      <p className="mb-2 flex items-center gap-1.5 font-semibold text-ink"><CalendarSearch className="size-4" aria-hidden /> Próximas datas disponíveis</p>
      <ul className="flex flex-wrap gap-2">
        {dates.map((d) => (
          <li key={d.date}>
            <Button size="sm" variant="secondary" onClick={() => onPick(d.date)} aria-label={`Usar ${dayLabel(d.date)}, ${plural(d.free, 'horário livre', 'horários livres')}`}>
              {dayLabel(d.date).split(',')[0].slice(0, 3)}, {fmtDM(d.date)} · {plural(d.free, 'horário', 'horários')}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}
