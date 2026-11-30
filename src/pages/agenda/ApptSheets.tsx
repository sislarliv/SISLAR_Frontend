import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CalendarCheck, CalendarClock, CalendarPlus, CalendarX2, CircleCheck, CircleX, Clock, History, BedDouble } from 'lucide-react'
import { Alert, Avatar, Button, ChoiceGroup, KeyValue, SearchSelect, SectionTitle, SelectInput, Sheet, Textarea, TextInput, Timeline, TimelineItem, useToast, type Tone } from '@/components/ui'
import {
  DAY_END, DAY_START, PATIENT_NAMES, PATIENT_ROOMS, PROFESSIONALS, conflictsFor, dateKey, fmtDM, fmtStamp, freeSlots, historyOf, isOpen, minToTime, nowLocal, nowStamp, parseKey, timeToMin, uid0, withHistory,
  type Appt, type ApptType, type HistItem, type HistKind,
} from '@/data/agenda'
import { cx } from '@/lib/format'
import { useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import { COLORS, MONTHS, StatusBadge, WEEKDAYS_LONG, useAgenda } from './shared'

/* ------------------------------ peças compartilhadas ------------------------------ */
const proOf = (id: string) => PROFESSIONALS.find((p) => p.id === id)
const dayLabel = (key: string) => {
  const d = parseKey(key)
  return `${WEEKDAYS_LONG[(d.getDay() + 6) % 7]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`
}

function slotError(date: string, time: string, duration: number, durationRaw: string): { date?: string; time?: string; duration?: string } {
  const e: { date?: string; time?: string; duration?: string } = {}
  if (!date) e.date = 'Informe a data.'
  else if (date < dateKey(new Date())) e.date = 'A data não pode ser anterior a hoje.'
  if (!durationRaw) e.duration = 'Informe a duração.'
  else if (!(duration >= 5 && duration <= 240)) e.duration = 'Use de 5 a 240 minutos.'
  if (!time) e.time = 'Informe o horário de início.'
  else if (!e.duration && (timeToMin(time) < DAY_START || timeToMin(time) + duration > DAY_END)) e.time = `O atendimento deve ficar entre ${minToTime(DAY_START)} e ${minToTime(DAY_END)}.`
  return e
}

function ConflictPanel({ conflicts, proName, slots, current, duration, onPick, children }: { conflicts: Appt[]; proName: string; slots: number[]; current: number; duration: number; onPick: (m: number) => void; children?: ReactNode }) {
  const sentence = conflicts.map((o) => `das ${minToTime(o.start)} às ${minToTime(o.start + o.duration)} (${o.patient})`).join(' e ')
  return (
    <div className="space-y-3">
      <Alert tone="danger" title={`${proName} já tem atendimento ${sentence}`}>
        O horário escolhido se sobrepõe a outro compromisso do mesmo profissional.
      </Alert>
      <div>
        <p className="mb-2 text-base font-semibold text-ink">Horários livres neste dia</p>
        {slots.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Horários livres sugeridos">
            {slots.map((m) => (
              <li key={m}>
                <Button size="sm" variant={m === current ? 'soft' : 'secondary'} leftIcon={<Clock className="size-4" />} aria-label={`Usar o horário das ${minToTime(m)} às ${minToTime(m + duration)}`} onClick={() => onPick(m)}>
                  {minToTime(m)}
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-3">Não há horário livre com esta duração neste dia. Escolha outra data.</p>
        )}
      </div>
      {children}
    </div>
  )
}

/* ------------------------------ Tela 1 e 2: Novo atendimento / Conflito ------------------------------ */
export function NewApptSheet({ open, onClose, onCreated, defaultDate, defaultPro, defaultType = '' }: { open: boolean; onClose: () => void; onCreated?: (id: string) => void; defaultDate: string; defaultPro: string; defaultType?: string }) {
  if (!open) return null
  return <NewApptForm onClose={onClose} onCreated={onCreated} defaultDate={defaultDate} defaultPro={defaultPro} defaultType={defaultType} />
}

function NewApptForm({ onClose, onCreated, defaultDate, defaultPro, defaultType }: { onClose: () => void; onCreated?: (id: string) => void; defaultDate: string; defaultPro: string; defaultType: string }) {
  const { appts, setAppts, types } = useAgenda()
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const active = types.filter((t) => t.active)
  const [f, setF] = useState({ patient: '', typeId: defaultType, proId: defaultPro, date: defaultDate < dateKey(new Date()) ? dateKey(new Date()) : defaultDate, time: '09:00', duration: '30', notes: '', justification: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [exception, setException] = useState(false)
  const set = (k: keyof typeof f, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setErrs((e) => ({ ...e, [k]: '' }))
  }

  const dur = Number(f.duration)
  const slotErrs = slotError(f.date, f.time, dur, f.duration)
  const q = f.patient && f.proId && f.typeId && !Object.keys(slotErrs).length ? { date: f.date, start: timeToMin(f.time), duration: dur, proId: f.proId, typeId: f.typeId } : null
  const conflicts = useMemo(() => (q ? conflictsFor(appts, q, types) : []), [appts, types, q?.date, q?.start, q?.duration, q?.proId, q?.typeId]) // eslint-disable-line react-hooks/exhaustive-deps
  const slots = useMemo(() => (q && conflicts.length ? freeSlots(appts, q, types) : []), [appts, types, conflicts.length, q?.date, q?.start, q?.duration, q?.proId, q?.typeId]) // eslint-disable-line react-hooks/exhaustive-deps
  const hasConflict = conflicts.length > 0
  const room = PATIENT_ROOMS[f.patient]

  const validate = () => {
    const e: Record<string, string> = { ...slotErrs }
    if (!f.patient) e.patient = 'Escolha o idoso.'
    if (!f.typeId) e.typeId = 'Escolha o tipo de atendimento.'
    if (!f.proId) e.proId = 'Escolha o profissional.'
    setErrs(e)
    return Object.keys(e).length === 0
  }
  const save = (withException: boolean) => {
    if (!validate()) return
    if (withException && f.justification.trim().length < 5) {
      setErrs((e) => ({ ...e, justification: 'Explique por que o atendimento precisa ficar neste horário (mínimo de 5 letras).' }))
      return
    }
    if (forceError) {
      toast.error('Não foi possível salvar o atendimento.', 'O que você digitou foi mantido. Tente novamente.')
      return
    }
    const start = timeToMin(f.time)
    const id = uid0()
    const at = nowStamp()
    const base = `Agendado por ${user.name} em ${fmtStamp(at)}`
    const item: HistItem = withException
      ? { id: `${id}-h0`, at, kind: 'excecao', by: user.name, text: `${base} como exceção, com sobreposição a ${conflicts.map((o) => o.patient).join(' e ')} — justificativa: ${f.justification.trim()}` }
      : { id: `${id}-h0`, at, kind: 'agendado', by: user.name, text: base }
    const n: Appt = { id, date: f.date, start, duration: dur, patient: f.patient, typeId: f.typeId, proId: f.proId, status: 'agendado', notes: f.notes.trim() || undefined, history: [item] }
    setAppts((l) => [...l, n])
    toast.success(withException ? 'Atendimento agendado como exceção' : 'Atendimento agendado', `${f.patient} · ${fmtDM(f.date)} às ${f.time}${withException ? '. A justificativa ficou no histórico.' : ''}`)
    onClose()
    onCreated?.(id)
  }

  return (
    <Sheet
      open
      onClose={onClose}
      variant="drawer"
      size="lg"
      title="Novo atendimento"
      description="Escolha quem será atendido, o tipo, o profissional e o horário."
      footer={
        <div className="grid grid-cols-1 gap-2 sm:grid-flow-col sm:auto-cols-fr [&>*]:h-full [&>*]:w-full">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          {hasConflict && (
            <Button variant="secondary" leftIcon={<AlertTriangle className="size-5" />} onClick={() => (exception ? save(true) : setException(true))}>
              Agendar mesmo assim
            </Button>
          )}
          <Button leftIcon={<CalendarPlus className="size-5" />} lockedReason={hasConflict ? 'Horário em conflito. Escolha um horário livre.' : undefined} onClick={() => save(false)}>
            Agendar
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <SearchSelect
            label="Idoso"
            required
            options={PATIENT_NAMES.map((n) => ({ value: n, label: n, description: `${PATIENT_ROOMS[n].room} · ${PATIENT_ROOMS[n].bed}` }))}
            value={f.patient}
            onChange={(v) => set('patient', v)}
            placeholder="Busque pelo nome"
            searchPlaceholder="Digite o nome do idoso"
            error={errs.patient}
          />
          {room && (
            <div className="flex items-center gap-3 rounded-[var(--r-md)] border border-line bg-surface-2 p-3 anim-in">
              <Avatar name={f.patient} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-ink">{f.patient}</p>
                <p className="flex items-center gap-1.5 text-sm text-ink-2">
                  <BedDouble className="size-4 text-ink-3" aria-hidden /> {room.room} · {room.bed}
                </p>
              </div>
            </div>
          )}
        </div>
        <SelectInput
          label="Tipo de atendimento"
          required
          value={f.typeId}
          error={errs.typeId}
          onChange={(e) => {
            set('typeId', e.target.value)
            const t = types.find((x) => x.id === e.target.value)
            if (t) set('duration', String(t.duration))
          }}
          placeholder="Escolha o tipo"
          options={active.map((t) => ({ value: t.id, label: t.name }))}
        />
        <SelectInput label="Profissional" required value={f.proId} error={errs.proId} onChange={(e) => set('proId', e.target.value)} placeholder="Escolha o profissional" options={PROFESSIONALS.map((p) => ({ value: p.id, label: `${p.name} — ${p.role}` }))} />
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-3">
          <TextInput label="Data" type="date" required value={f.date} min={dateKey(new Date())} error={errs.date} onChange={(e) => set('date', e.target.value)} />
          <TextInput label="Início" type="time" required step={300} value={f.time} error={errs.time} onChange={(e) => set('time', e.target.value)} />
          <TextInput label="Duração" type="number" required min={5} max={240} step={5} suffix="min" value={f.duration} error={errs.duration} onChange={(e) => set('duration', e.target.value)} />
        </div>
        {hasConflict && (
          <ConflictPanel
            conflicts={conflicts}
            proName={proOf(f.proId)?.name ?? 'O profissional'}
            slots={slots}
            current={timeToMin(f.time)}
            duration={dur}
            onPick={(m) => {
              set('time', minToTime(m))
              setException(false)
            }}
          >
            {exception ? (
              <Textarea
                label="Justificativa da exceção"
                hint="Fica registrada no histórico do atendimento. Depois, toque em “Agendar mesmo assim”."
                required
                rows={3}
                data-autofocus
                value={f.justification}
                error={errs.justification}
                counter={{ value: f.justification.length, max: 200 }}
                onChange={(e) => set('justification', e.target.value.slice(0, 200))}
              />
            ) : (
              <p className="text-sm text-ink-3">Se for realmente necessário, use “Agendar mesmo assim”. Será preciso escrever uma justificativa.</p>
            )}
          </ConflictPanel>
        )}
        <Textarea label="Observações" rows={3} value={f.notes} counter={{ value: f.notes.length, max: 300 }} onChange={(e) => set('notes', e.target.value.slice(0, 300))} placeholder="Ex.: levar a bengala, jejum, acompanhante" />
      </div>
    </Sheet>
  )
}

/* ------------------------------ Tela 3: Detalhe do atendimento ------------------------------ */
const HIST_VIEW: Record<HistKind, { icon: ReactNode; tone: Tone }> = {
  agendado: { icon: <CalendarPlus />, tone: 'petrol' },
  excecao: { icon: <AlertTriangle />, tone: 'warn' },
  reagendado: { icon: <CalendarClock />, tone: 'teal' },
  cancelado: { icon: <CalendarX2 />, tone: 'neutral' },
  realizado: { icon: <CircleCheck />, tone: 'ok' },
  nao_realizado: { icon: <CircleX />, tone: 'warn' },
}

type ModalId = 'reagendar' | 'cancelar' | 'registrar' | null

export function ApptDrawer({ apptId, onClose, conflictIds }: { apptId: string | null; onClose: () => void; conflictIds: Set<string> }) {
  const { appts, types } = useAgenda()
  const a = appts.find((x) => x.id === apptId)
  const [modal, setModal] = useState<ModalId>(null)
  const modalRef = useRef<ModalId>(null)
  modalRef.current = modal
  const closeDrawer = useCallback(() => {
    if (!modalRef.current) onClose()
  }, [onClose])
  const closeModal = useCallback(() => setModal(null), [])

  const t = a && types.find((x) => x.id === a.typeId)
  const p = a && proOf(a.proId)
  const partners = a && conflictIds.has(a.id) ? appts.filter((o) => o.id !== a.id && o.proId === a.proId && o.date === a.date && o.status !== 'cancelado' && o.start < a.start + a.duration && a.start < o.start + o.duration) : []
  const room = a && PATIENT_ROOMS[a.patient]
  const hist = a ? [...historyOf(a)].reverse() : []
  const openAppt = !!a && isOpen(a)

  return (
    <>
      <Sheet
        open={!!a}
        onClose={closeDrawer}
        variant="drawer"
        size="lg"
        title="Detalhe do atendimento"
        description={a ? `${a.patient} · ${dayLabel(a.date)}, ${minToTime(a.start)} às ${minToTime(a.start + a.duration)}` : undefined}
        footer={
          a && (
            <div className="flex gap-2">
              {openAppt && (
                <Button variant="success" leftIcon={<CircleCheck className="size-5" />} onClick={() => setModal('registrar')}>Registrar realização</Button>
              )}
              {(openAppt || a.status === 'nao_realizado' || a.status === 'cancelado') && (
                <Button variant="secondary" leftIcon={<CalendarClock className="size-5" />} onClick={() => setModal('reagendar')}>Reagendar</Button>
              )}
              {openAppt && (
                <Button variant="danger" leftIcon={<CalendarX2 className="size-5" />} onClick={() => setModal('cancelar')}>Cancelar</Button>
              )}
              {!openAppt && a.status === 'realizado' && <Button variant="secondary" onClick={onClose}>Fechar</Button>}
            </div>
          )
        }
      >
        {a && t && p && (
          <div className="space-y-6">
            <div className={cx('flex items-center gap-3 rounded-[var(--r-md)] p-3', COLORS[t.color].card)}>
              <span aria-hidden className={cx('h-10 w-1.5 rounded-full', COLORS[t.color].bar)} />
              <div className="min-w-0 flex-1">
                <p className={cx('font-bold', COLORS[t.color].ink)}>{t.name}</p>
                <p className="text-sm text-ink-2">{p.name} · {p.role}</p>
              </div>
              <StatusBadge status={a.status} />
            </div>
            {partners.length > 0 && (
              <Alert tone="danger" title="Conflito de horário">
                {p.name} também tem {partners.map((o) => `${o.patient} (${minToTime(o.start)}–${minToTime(o.start + o.duration)})`).join(' e ')} neste horário. Reagende um dos dois atendimentos.
              </Alert>
            )}
            <KeyValue
              cols={2}
              items={[
                { label: 'Idoso', value: <>{a.patient}{room && <span className="block text-sm font-normal text-ink-3">{room.room} · {room.bed}</span>}</> },
                { label: 'Tipo de atendimento', value: t.name },
                { label: 'Profissional', value: `${p.name} — ${p.role}` },
                { label: 'Data e hora', value: <>{dayLabel(a.date)}<span className="block">{minToTime(a.start)} às {minToTime(a.start + a.duration)}</span></> },
                { label: 'Duração', value: `${a.duration} min` },
                { label: 'Status', value: <StatusBadge status={a.status} /> },
              ]}
            />
            <div>
              <h3 className="text-base font-semibold text-ink">Observações</h3>
              <p className="mt-1 text-base text-ink-2">{a.notes || 'Sem observações.'}</p>
            </div>
            <section aria-labelledby="hist-title">
              <div id="hist-title">
                <SectionTitle level={3} icon={<History />} title="Histórico de alterações" description="Nada é apagado: cada mudança vira um registro." />
              </div>
              <Timeline className="mt-4">
                {hist.map((h, i) => (
                  <TimelineItem key={h.id} icon={HIST_VIEW[h.kind].icon} tone={HIST_VIEW[h.kind].tone} time={fmtStamp(h.at)} title={h.text} meta={`Registrado por ${h.by}`} last={i === hist.length - 1} />
                ))}
              </Timeline>
            </section>
          </div>
        )}
      </Sheet>
      {a && modal === 'reagendar' && <RescheduleModal appt={a} onClose={closeModal} />}
      {a && modal === 'cancelar' && <CancelModal appt={a} onClose={closeModal} />}
      {a && modal === 'registrar' && t && <RegisterModal appt={a} type={t} onClose={closeModal} />}
    </>
  )
}

/* ------------------------------ Tela 4: Reagendar ------------------------------ */
function CurrentSlot({ a, type }: { a: Appt; type?: ApptType }) {
  return (
    <div className="rounded-[var(--r-md)] border border-line bg-surface-2 p-3">
      <p className="font-bold text-ink">{a.patient}</p>
      <p className="text-sm text-ink-2">
        {type?.name} · {proOf(a.proId)?.name}
      </p>
      <p className="mt-1 text-sm text-ink-2">
        Atual: {dayLabel(a.date)}, {minToTime(a.start)} às {minToTime(a.start + a.duration)}
      </p>
    </div>
  )
}

function RescheduleModal({ appt, onClose }: { appt: Appt; onClose: () => void }) {
  const { appts, setAppts, types } = useAgenda()
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [f, setF] = useState({ date: appt.date < dateKey(new Date()) ? dateKey(new Date()) : appt.date, time: minToTime(appt.start), reason: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = (k: keyof typeof f, v: string) => {
    setF((s) => ({ ...s, [k]: v }))
    setErrs((e) => ({ ...e, [k]: '' }))
  }
  const slotErrs = slotError(f.date, f.time, appt.duration, String(appt.duration))
  const same = f.date === appt.date && timeToMin(f.time) === appt.start
  const q = !Object.keys(slotErrs).length ? { id: appt.id, date: f.date, start: timeToMin(f.time), duration: appt.duration, proId: appt.proId, typeId: appt.typeId } : null
  const conflicts = q ? conflictsFor(appts, q, types) : []
  const slots = q && conflicts.length ? freeSlots(appts, q, types) : []
  const type = types.find((t) => t.id === appt.typeId)

  const save = () => {
    const e: Record<string, string> = { ...slotErrs }
    if (!Object.keys(e).length && same) e.time = 'Escolha uma data ou um horário diferente do atual.'
    if (f.reason.trim().length < 3) e.reason = 'Informe o motivo do reagendamento.'
    if (!Object.keys(e).length && conflicts.length) e.time = 'Este horário está em conflito. Escolha um dos horários livres.'
    setErrs(e)
    if (Object.keys(e).length) return
    if (forceError) return toast.error('Não foi possível reagendar o atendimento.', 'O que você digitou foi mantido. Tente novamente.')
    const start = timeToMin(f.time)
    const text = `Reagendado de ${fmtDM(appt.date)} ${minToTime(appt.start)} para ${fmtDM(f.date)} ${f.time} — motivo: ${f.reason.trim()}`
    setAppts((l) => l.map((x) => (x.id === appt.id ? { ...withHistory(x, { kind: 'reagendado', by: user.name, text }), date: f.date, start, status: 'reagendado' } : x)))
    toast.success('Atendimento reagendado', `${appt.patient} agora está em ${fmtDM(f.date)} às ${f.time}.`)
    onClose()
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Reagendar atendimento"
      description="Escolha o novo horário e explique o motivo da mudança."
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>Voltar</Button>
          <Button leftIcon={<CalendarCheck className="size-5" />} lockedReason={conflicts.length ? 'Horário em conflito. Escolha um horário livre.' : undefined} onClick={save}>Reagendar</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <CurrentSlot a={appt} type={type} />
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
          <TextInput label="Nova data" type="date" required min={dateKey(new Date())} value={f.date} error={errs.date} onChange={(e) => set('date', e.target.value)} />
          <TextInput label="Novo horário" type="time" required step={300} value={f.time} error={errs.time} onChange={(e) => set('time', e.target.value)} />
        </div>
        {conflicts.length > 0 && (
          <ConflictPanel conflicts={conflicts} proName={proOf(appt.proId)?.name ?? 'O profissional'} slots={slots} current={timeToMin(f.time)} duration={appt.duration} onPick={(m) => set('time', minToTime(m))} />
        )}
        <Textarea label="Motivo do reagendamento" required rows={3} value={f.reason} error={errs.reason} counter={{ value: f.reason.length, max: 200 }} onChange={(e) => set('reason', e.target.value.slice(0, 200))} placeholder="Ex.: idoso em consulta externa" />
      </div>
    </Sheet>
  )
}

/* ------------------------------ Tela 5: Cancelar ------------------------------ */
function CancelModal({ appt, onClose }: { appt: Appt; onClose: () => void }) {
  const { setAppts, types } = useAgenda()
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [reason, setReason] = useState('')
  const [err, setErr] = useState('')
  const save = () => {
    if (reason.trim().length < 3) {
      setErr('Informe o motivo do cancelamento.')
      return
    }
    if (forceError) return toast.error('Não foi possível cancelar o atendimento.', 'O motivo digitado foi mantido. Tente novamente.')
    setAppts((l) => l.map((x) => (x.id === appt.id ? { ...withHistory(x, { kind: 'cancelado', by: user.name, text: `Cancelado — motivo: ${reason.trim()}` }), status: 'cancelado' } : x)))
    toast.success('Atendimento cancelado', 'O registro continua na agenda e no histórico.')
    onClose()
  }
  return (
    <Sheet
      open
      onClose={onClose}
      size="sm"
      title="Cancelar atendimento"
      description="Confirme o cancelamento e explique o motivo."
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>Manter atendimento</Button>
          <Button variant="danger" leftIcon={<CalendarX2 className="size-5" />} onClick={save}>Cancelar atendimento</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <CurrentSlot a={appt} type={types.find((t) => t.id === appt.typeId)} />
        <Alert tone="info" title="O registro não é apagado">
          O atendimento continua na agenda com a etiqueta “Cancelado”, e o motivo fica salvo no histórico de alterações.
        </Alert>
        <Textarea label="Motivo do cancelamento" required rows={3} data-autofocus value={reason} error={err} counter={{ value: reason.length, max: 200 }} onChange={(e) => (setReason(e.target.value.slice(0, 200)), setErr(''))} />
      </div>
    </Sheet>
  )
}

/* ------------------------------ Tela 6: Registrar realização ------------------------------ */
type Result = 'realizado' | 'nao_realizado' | 'cancelado'
const RESULT_TEXT: Record<Result, string> = { realizado: 'Realizado', nao_realizado: 'Não realizado', cancelado: 'Cancelado' }

export function RegisterModal({ appt, type, onClose }: { appt: Appt; type: ApptType; onClose: () => void }) {
  const { setAppts } = useAgenda()
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const now = nowLocal()
  const scheduled = { date: appt.date, time: minToTime(appt.start) }
  const init = `${scheduled.date}T${scheduled.time}` > `${now.date}T${now.time}` ? now : scheduled
  const [f, setF] = useState({ result: 'realizado' as Result, date: init.date, time: init.time, notes: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((s) => ({ ...s, [k]: v }))
    setErrs((e) => ({ ...e, [k]: '' }))
  }
  const needsNote = f.result !== 'realizado'

  const save = () => {
    const e: Record<string, string> = {}
    if (!f.date) e.date = 'Informe a data.'
    if (!f.time) e.time = 'Informe a hora.'
    if (f.date && f.time && f.result === 'realizado' && `${f.date}T${f.time}` > `${now.date}T${now.time}`) e.time = 'A hora realizada não pode estar no futuro.'
    if (needsNote && f.notes.trim().length < 3) e.notes = f.result === 'cancelado' ? 'Explique o motivo do cancelamento.' : 'Explique por que não foi realizado.'
    setErrs(e)
    if (Object.keys(e).length) return
    if (forceError) return toast.error('Não foi possível registrar a realização.', 'O que você digitou foi mantido. Tente novamente.')
    const note = f.notes.trim()
    const when = `${fmtDM(f.date)} às ${f.time}`
    const text =
      f.result === 'realizado'
        ? `Realizado em ${when}, registrado por ${user.name}${note ? ` — observação: ${note}` : ''}`
        : f.result === 'nao_realizado'
          ? `Marcado como não realizado em ${when} — motivo: ${note}`
          : `Cancelado ao registrar o resultado em ${when} — motivo: ${note}`
    setAppts((l) => l.map((x) => (x.id === appt.id ? { ...withHistory(x, { kind: f.result, by: user.name, text }), status: f.result } : x)))
    toast.success('Resultado registrado', `${appt.patient}: ${RESULT_TEXT[f.result].toLowerCase()}. A agenda foi atualizada.`)
    onClose()
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Registrar realização"
      description={`${appt.patient} · ${type.name}`}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>Voltar</Button>
          <Button variant={f.result === 'realizado' ? 'success' : 'primary'} leftIcon={<CircleCheck className="size-5" />} onClick={save}>Registrar</Button>
        </div>
      }
    >
      <div className="space-y-4">
        <ChoiceGroup
          label="Resultado"
          required
          columns={3}
          value={f.result}
          onChange={(v) => set('result', v as Result)}
          options={[
            { value: 'realizado', label: 'Realizado', icon: <CircleCheck className="size-5 text-ok-ink" /> },
            { value: 'nao_realizado', label: 'Não realizado', icon: <CircleX className="size-5 text-warn-ink" /> },
            { value: 'cancelado', label: 'Cancelado', icon: <CalendarX2 className="size-5 text-ink-2" /> },
          ]}
        />
        <TextInput label="Responsável" value={user.name} readOnly hint="Preenchido com o usuário logado." />
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
          <TextInput label="Data realizada" type="date" required value={f.date} error={errs.date} onChange={(e) => set('date', e.target.value)} />
          <TextInput label="Hora realizada" type="time" required value={f.time} error={errs.time} onChange={(e) => set('time', e.target.value)} />
        </div>
        <Textarea
          label="Observação"
          required={needsNote}
          rows={3}
          value={f.notes}
          error={errs.notes}
          counter={{ value: f.notes.length, max: 300 }}
          onChange={(e) => set('notes', e.target.value.slice(0, 300))}
          placeholder={needsNote ? 'Explique o motivo' : 'Ex.: idoso colaborou, sem intercorrências'}
        />
      </div>
    </Sheet>
  )
}
