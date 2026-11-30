import { useState } from 'react'
import { useParams } from 'react-router'
import { ClipboardList, Dumbbell, LineChart, MessageSquarePlus, Pencil, Plus, Power, PowerOff, Trash2, UserRound } from 'lucide-react'
import { Badge, Button, Card, ConfirmDialog, DataTable, EmptyState, KeyValue, PageHeader, SegmentedControl, SelectInput, Sheet, Tabs, Textarea, TextInput, Timeline, TimelineDay, TimelineItem, useToast, type Column } from '@/components/ui'
import { dateKey } from '@/data/agenda'
import { LEVEL_LABEL, fmtDate, freqLabel, newId, type PhysioActivity, type PhysioEvolution, type PhysioPlan, type PhysioRecord } from '@/data/fisioterapia'
import { nowLocal } from '@/data/agenda'
import { useCan, useUser } from '@/state/session'
import { useDemo } from '@/state/demo'
import ActivityModal from './ActivityModal'
import { PlanStatus, useFisio } from './shared'

type Tab = 'atividades' | 'registros' | 'evolucao'

export default function FisioDetalhe() {
  const { planId } = useParams()
  const { plans, setPlans } = useFisio()
  const can = useCan()
  const toast = useToast()
  const plan = plans.find((p) => p.id === planId)
  const [tab, setTab] = useState<Tab>('atividades')
  const [actModal, setActModal] = useState<PhysioActivity | 'new' | null>(null)
  const [removing, setRemoving] = useState<PhysioActivity | null>(null)
  const [regOpen, setRegOpen] = useState(false)
  const [evoOpen, setEvoOpen] = useState(false)
  const [closing, setClosing] = useState(false)

  if (!plan) return <EmptyState title="Plano não encontrado" description="Esse plano não existe ou foi removido." action={<Button to="/fisioterapia">Voltar para a lista</Button>} />
  const canEdit = can('plano.create')
  const lock = canEdit ? undefined : 'Seu perfil não edita planos de fisioterapia'
  const patch = (fn: (p: PhysioPlan) => PhysioPlan) => setPlans((l) => l.map((p) => (p.id === plan.id ? fn(p) : p)))

  const saveAct = (a: PhysioActivity) => {
    const exists = plan.activities.some((x) => x.id === a.id)
    patch((p) => ({ ...p, activities: exists ? p.activities.map((x) => (x.id === a.id ? a : x)) : [...p.activities, a] }))
    setActModal(null)
    toast.success(exists ? 'Atividade atualizada.' : 'Atividade adicionada ao plano.')
  }
  const removeAct = () => {
    if (!removing) return
    patch((p) => ({ ...p, activities: p.activities.filter((x) => x.id !== removing.id) }))
    setRemoving(null)
    toast.success('Atividade removida. Os registros já feitos continuam no plano.')
  }
  const toggleClosed = () => {
    patch((p) => ({ ...p, closed: !p.closed }))
    setClosing(false)
    toast.success(plan.closed ? 'Plano reativado.' : 'Plano encerrado.')
  }

  const recColumns: Column<PhysioRecord>[] = [
    { key: 'd', header: 'Data', cell: (r) => <span className="whitespace-nowrap font-semibold text-ink">{fmtDate(r.date)}</span> },
    { key: 'a', header: 'Atividade', cell: (r) => <span className="text-ink-2">{r.activityName}</span> },
    { key: 'p', header: 'Profissional', cell: (r) => <span className="text-ink-2">{r.pro}</span> },
    { key: 's', header: 'Status', cell: (r) => <Badge tone={r.done ? 'ok' : 'warn'}>{r.done ? 'Realizada' : 'Não realizada'}</Badge> },
    { key: 'o', header: 'Observações', cell: (r) => <span className="text-ink-2">{r.notes || '—'}</span> },
  ]
  const records = [...plan.records].sort((a, b) => b.date.localeCompare(a.date))
  const evos = [...plan.evolutions].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time))
  const evoDays = [...new Set(evos.map((e) => e.date))]

  return (
    <>
      <PageHeader
        title={plan.patient}
        eyebrow="Plano de tratamento"
        breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Fisioterapia', to: '/fisioterapia' }, { label: plan.patient }]}
        actions={
          <>
            {!plan.closed && <Button leftIcon={<ClipboardList className="size-5" />} onClick={() => setRegOpen(true)} lockedReason={lock ?? (plan.activities.length ? undefined : 'Adicione uma atividade ao plano primeiro')}>Registrar realização</Button>}
            <Button variant="secondary" leftIcon={plan.closed ? <Power className="size-5" /> : <PowerOff className="size-5" />} onClick={() => setClosing(true)} lockedReason={lock}>
              {plan.closed ? 'Reativar plano' : 'Encerrar plano'}
            </Button>
          </>
        }
      />
      <Card className="mb-5">
        <div className="mb-3 flex flex-wrap items-center gap-2"><PlanStatus closed={plan.closed} /><span className="text-sm text-ink-3">{freqLabel(plan)}</span></div>
        <KeyValue
          cols={3}
          items={[
            { label: 'Idoso', value: plan.patient },
            { label: 'Objetivo', value: plan.goal },
            { label: 'Período', value: `${fmtDate(plan.start)} a ${fmtDate(plan.end)}` },
            { label: 'Responsável', value: plan.pro },
            { label: 'Status', value: plan.closed ? 'Encerrado' : 'Ativo' },
            { label: 'Observações', value: plan.notes || '—' },
          ]}
        />
      </Card>

      <Tabs
        variant="pills"
        label="Seções do plano"
        active={tab}
        onChange={(id) => setTab(id as Tab)}
        className="mb-4"
        items={[
          { id: 'atividades', label: 'Atividades', icon: <Dumbbell />, count: plan.activities.length },
          { id: 'registros', label: 'Registro de realização', icon: <ClipboardList />, count: plan.records.length },
          { id: 'evolucao', label: 'Evolução', icon: <LineChart />, count: plan.evolutions.length },
        ]}
      />

      {tab === 'atividades' && (
        <section aria-label="Atividades">
          {plan.activities.length === 0 ? (
            <EmptyState icon={<Dumbbell />} title="Este plano ainda não tem atividades" description="Adicione os exercícios e condutas previstos para o tratamento." action={<Button leftIcon={<Plus className="size-5" />} onClick={() => setActModal('new')} lockedReason={lock}>Adicionar atividade</Button>} />
          ) : (
            <>
              <div className="mb-3 flex justify-end"><Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => setActModal('new')} lockedReason={lock}>Adicionar atividade</Button></div>
              <ul className="grid gap-3 md:grid-cols-2">
                {plan.activities.map((a) => (
                  <li key={a.id} data-surface className="rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-ink">{a.description}</h3>
                      <Badge tone="teal">{LEVEL_LABEL[a.level]}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-ink-2">{a.frequency} · {a.minutes} min</p>
                    {a.adjust && <p className="mt-1 text-sm text-ink-2"><span className="font-semibold">Ajuste:</span> {a.adjust}</p>}
                    {a.notes && <p className="mt-1 text-sm text-ink-3">{a.notes}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button variant="secondary" leftIcon={<Pencil className="size-5" />} onClick={() => setActModal(a)} lockedReason={lock}>Editar</Button>
                      <Button variant="ghost" leftIcon={<Trash2 className="size-5" />} onClick={() => setRemoving(a)} lockedReason={lock}>Remover</Button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {tab === 'registros' && (
        <section aria-label="Registro de realização">
          {records.length === 0 ? (
            <EmptyState icon={<ClipboardList />} title="Nenhuma realização registrada" description={plan.activities.length ? 'Registre quando uma atividade for feita ou não.' : 'Adicione atividades ao plano antes de registrar a realização.'} action={plan.activities.length ? <Button leftIcon={<Plus className="size-5" />} onClick={() => setRegOpen(true)} lockedReason={lock}>Registrar realização</Button> : <Button leftIcon={<Plus className="size-5" />} onClick={() => { setTab('atividades'); setActModal('new') }} lockedReason={lock}>Adicionar atividade</Button>} />
          ) : (
            <>
              <div className="mb-3 flex justify-end"><Button leftIcon={<Plus className="size-5" />} onClick={() => setRegOpen(true)} lockedReason={lock ?? (plan.activities.length ? undefined : 'Adicione uma atividade ao plano primeiro')}>Registrar realização</Button></div>
              <DataTable
                caption="Registro de realização"
                columns={recColumns}
                rows={records}
                rowKey={(r) => r.id}
                renderCard={(r) => (
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2"><span className="font-semibold text-ink">{r.activityName}</span><Badge tone={r.done ? 'ok' : 'warn'}>{r.done ? 'Realizada' : 'Não realizada'}</Badge></div>
                    <p className="text-sm text-ink-3">{fmtDate(r.date)} · {r.pro}</p>
                    {r.notes && <p className="text-sm text-ink-2">{r.notes}</p>}
                  </div>
                )}
              />
            </>
          )}
        </section>
      )}

      {tab === 'evolucao' && (
        <section aria-label="Evolução">
          {evos.length === 0 ? (
            <EmptyState icon={<LineChart />} title="Nenhuma evolução registrada" description="Registre como o idoso está respondendo ao tratamento." action={<Button leftIcon={<MessageSquarePlus className="size-5" />} onClick={() => setEvoOpen(true)} lockedReason={lock}>Nova evolução</Button>} />
          ) : (
            <>
              <div className="mb-3 flex justify-end"><Button leftIcon={<MessageSquarePlus className="size-5" />} onClick={() => setEvoOpen(true)} lockedReason={lock}>Nova evolução</Button></div>
              <Timeline>
                {evoDays.map((d) => (
                  <div key={d} className="contents">
                    <TimelineDay label={fmtDate(d)} />
                    {evos.filter((e) => e.date === d).map((e, i, arr) => (
                      <TimelineItem key={e.id} icon={<UserRound />} time={e.time} title={e.pro} summary={e.text} last={i === arr.length - 1}>
                        <p className="text-base text-ink-2">{e.text}</p>
                      </TimelineItem>
                    ))}
                  </div>
                ))}
              </Timeline>
            </>
          )}
        </section>
      )}

      <ActivityModal open={actModal !== null} initial={actModal === 'new' ? null : actModal} onSave={saveAct} onClose={() => setActModal(null)} />
      <ConfirmDialog open={!!removing} tone="danger" title="Remover atividade?" description={removing ? `“${removing.description}” sai do plano. Os registros de realização já feitos continuam na lista.` : undefined} confirmLabel="Remover" onConfirm={removeAct} onCancel={() => setRemoving(null)} />
      <ConfirmDialog open={closing} tone={plan.closed ? 'info' : 'warn'} title={plan.closed ? 'Reativar este plano?' : 'Encerrar este plano?'} description={plan.closed ? 'O plano volta a ficar ativo.' : 'O plano passa a Encerrado. Atividades, registros e evoluções continuam consultáveis.'} confirmLabel={plan.closed ? 'Reativar' : 'Encerrar'} onConfirm={toggleClosed} onCancel={() => setClosing(false)} />
      {regOpen && <RegisterSheet activities={plan.activities} onClose={() => setRegOpen(false)} onSave={(r) => { patch((p) => ({ ...p, records: [r, ...p.records] })); setRegOpen(false); toast.success('Realização registrada.') }} />}
      {evoOpen && <EvolutionSheet onClose={() => setEvoOpen(false)} onSave={(e) => { patch((p) => ({ ...p, evolutions: [e, ...p.evolutions] })); setEvoOpen(false); toast.success('Evolução registrada.') }} />}
    </>
  )
}

function RegisterSheet({ activities, onSave, onClose }: { activities: PhysioActivity[]; onSave: (r: PhysioRecord) => void; onClose: () => void }) {
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [f, setF] = useState({ date: dateKey(new Date()), activityId: '', done: 'sim', notes: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = (k: string, v: string) => { setF((s) => ({ ...s, [k]: v })); setErrs((e) => ({ ...e, [k]: '' })) }
  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.date) e.date = 'Informe a data.'
    else if (f.date > dateKey(new Date())) e.date = 'A data não pode ser futura.'
    if (!f.activityId) e.activityId = 'Escolha a atividade.'
    if (f.done === 'nao' && !f.notes.trim()) e.notes = 'Explique por que não foi realizada.'
    setErrs(e)
    if (Object.values(e).some(Boolean)) return
    if (forceError) return toast.error('Não foi possível salvar a realização.', 'O que você digitou foi mantido. Tente novamente.')
    const a = activities.find((x) => x.id === f.activityId)!
    onSave({ id: newId('fr'), date: f.date, activityId: a.id, activityName: a.description, pro: user.name, done: f.done === 'sim', notes: f.notes.trim() })
  }
  return (
    <Sheet open onClose={onClose} title="Registrar realização" description="Informe se a atividade foi feita." footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={submit}>Registrar</Button></div>}>
      <div className="space-y-4">
        <TextInput label="Data" type="date" required value={f.date} max={dateKey(new Date())} error={errs.date} onChange={(e) => set('date', e.target.value)} />
        <SelectInput label="Atividade" required value={f.activityId} error={errs.activityId} onChange={(e) => set('activityId', e.target.value)} placeholder="Escolha a atividade" options={activities.map((a) => ({ value: a.id, label: a.description }))} />
        <div>
          <span className="mb-1.5 block font-semibold text-ink">Status</span>
          <SegmentedControl label="Status" value={f.done} onChange={(v) => set('done', v)} options={[{ value: 'sim', label: 'Realizada' }, { value: 'nao', label: 'Não realizada' }]} />
        </div>
        <TextInput label="Profissional" value={user.name} readOnly />
        <Textarea label="Observações" required={f.done === 'nao'} rows={3} value={f.notes} error={errs.notes} onChange={(e) => set('notes', e.target.value)} />
      </div>
    </Sheet>
  )
}

function EvolutionSheet({ onSave, onClose }: { onSave: (e: PhysioEvolution) => void; onClose: () => void }) {
  const user = useUser()
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const submit = () => {
    if (text.trim().length < 10) return setErr('Escreva ao menos 10 caracteres sobre a evolução.')
    const n = nowLocal()
    onSave({ id: newId('fe'), date: n.date, time: n.time, pro: user.name, text: text.trim() })
  }
  return (
    <Sheet open onClose={onClose} title="Nova evolução" description={`Registrada por ${user.name}, com data e hora de agora.`} footer={<div className="flex flex-wrap justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button onClick={submit}>Salvar evolução</Button></div>}>
      <Textarea label="Evolução" required rows={7} value={text} error={err} onChange={(e) => { setText(e.target.value); setErr('') }} placeholder="Como o idoso respondeu ao tratamento?" />
    </Sheet>
  )
}
