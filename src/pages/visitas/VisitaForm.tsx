import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Save, UserPlus } from 'lucide-react'
import { Alert, Button, Card, EmptyState, NoPermission, PageHeader, SearchSelect, SectionTitle, SelectInput, TextInput, Textarea, useToast } from '@/components/ui'
import { GUARDIAN_CHANNELS, MAX_PEOPLE_PER_ELDER, VISIT_HOURS, VISIT_RELATIONS, newVisitId, peopleInSlot, type Visit } from '@/data/visits'
import { PATIENTS } from '@/data/patients'
import { formatDateTime } from '@/lib/format'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { useDemo } from '@/state/demo'
import { useCan, useUser } from '@/state/session'
import { useCollection } from '@/state/store'
import { todayKey } from './shared'

const nowHm = () => `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`
const plusHour = (hm: string) => {
  const [h, m] = hm.split(':').map(Number)
  return `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export default function VisitaForm() {
  const { visitId } = useParams()
  const [params] = useSearchParams()
  const avulsa = params.get('avulsa') === '1'
  const [visits, setVisits] = useCollection('visits')
  const can = useCan()
  const user = useUser()
  const toast = useToast()
  const nav = useNavigate()
  const { forceError } = useDemo()
  const current = visitId ? visits.find((v) => v.id === visitId) : undefined
  const editing = !!visitId
  const start0 = avulsa ? nowHm() : '14:00'

  const [f, setF] = useState({
    patientId: current?.patientId ?? '',
    visitorName: current?.visitorName ?? '',
    relation: current?.relation ?? '',
    document: current?.document ?? '',
    phone: current?.phone ?? '',
    companions: String(current?.companions ?? 0),
    date: current?.date ?? todayKey(),
    start: current?.start ?? start0,
    end: current?.end ?? plusHour(start0),
    notes: current?.notes ?? '',
    guardianConfirmed: current?.guardianStatus === 'confirmada' ? 'sim' : 'nao',
    guardianChannel: current?.guardianChannel ?? GUARDIAN_CHANNELS[0],
  })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const guard = useUnsavedGuard(dirty)
  const set = (k: keyof typeof f, v: string) => (setDirty(true), setF((s) => ({ ...s, [k]: v })), setErrs((e) => ({ ...e, [k]: '' })))

  const patient = PATIENTS.find((p) => p.id === f.patientId)
  const legal = patient?.contacts[0]
  const people = 1 + Math.max(0, Number(f.companions) || 0)
  const already = useMemo(() => (f.patientId && f.date && f.start && f.end && f.start < f.end ? peopleInSlot(visits, { patientId: f.patientId, date: f.date, start: f.start, end: f.end, ignoreId: current?.id }) : 0), [visits, f.patientId, f.date, f.start, f.end, current?.id])
  const overCapacity = already + people > MAX_PEOPLE_PER_ELDER

  if (!can('visita.manage')) return <NoPermission what="o agendamento de visitas" />
  if (editing && !current) return <EmptyState title="Visita não encontrada" description="Esta visita não existe na sessão atual." action={<Button to="/modulos/visitas/todas">Voltar às visitas</Button>} />
  if (current && current.status !== 'agendada') return <EmptyState title="Esta visita não pode ser editada" description="Somente visitas agendadas podem ser reagendadas. O registro permanece no histórico." action={<Button to={`/modulos/visitas/${current.id}`}>Ver visita</Button>} />

  const validate = () => {
    const e: Record<string, string> = {}
    if (!f.patientId) e.patientId = 'Escolha o idoso a ser visitado.'
    if (f.visitorName.trim().length < 3) e.visitorName = 'Informe o nome completo do visitante.'
    if (!f.relation) e.relation = 'Escolha o parentesco ou vínculo.'
    if (f.phone && f.phone.replace(/\D/g, '').length < 10) e.phone = 'Informe o telefone com DDD.'
    const c = Number(f.companions)
    if (!Number.isInteger(c) || c < 0 || c > MAX_PEOPLE_PER_ELDER - 1) e.companions = `Use de 0 a ${MAX_PEOPLE_PER_ELDER - 1} acompanhantes.`
    if (!f.date) e.date = 'Informe a data.'
    else if (f.date < todayKey()) e.date = 'A data não pode ser anterior a hoje.'
    if (!f.start) e.start = 'Informe o início.'
    else if (f.start < VISIT_HOURS.from || f.start > VISIT_HOURS.to) e.start = `A visitação funciona das ${VISIT_HOURS.from} às ${VISIT_HOURS.to}.`
    if (!f.end) e.end = 'Informe o término.'
    else if (f.start && f.end <= f.start) e.end = 'O término deve ser depois do início.'
    else if (f.end > VISIT_HOURS.to) e.end = `A visitação termina às ${VISIT_HOURS.to}.`
    if (!avulsa && f.date === todayKey() && f.start && f.start < nowHm() && !editing) e.start = e.start || 'Este horário já passou. Use “Visita sem agendamento” para entrada imediata.'
    if (!avulsa && !e.patientId && !legal) e.patientId = 'Este idoso não tem responsável legal cadastrado para confirmar a visita.'
    if (!e.patientId && patient?.status === 'hospital') e.patientId = 'Este idoso está hospitalizado e não pode receber visitas agora.'
    if (!e.patientId && overCapacity) e.start = `Limite de ${MAX_PEOPLE_PER_ELDER} pessoas por idoso no mesmo horário. Já previstas: ${already}.`
    setErrs(e)
    return Object.keys(e).length === 0
  }

  const save = () => {
    if (!validate()) return toast.error('Revise os campos destacados.')
    if (forceError) return toast.error('Não foi possível salvar a visita.', 'O que você digitou foi mantido. Tente novamente.')
    const now = new Date().toISOString()
    const base = {
      patientId: f.patientId,
      visitorName: f.visitorName.trim(),
      relation: f.relation,
      document: f.document.trim() || undefined,
      phone: f.phone.trim() || undefined,
      companions: Number(f.companions) || 0,
      date: f.date,
      start: f.start,
      end: f.end,
      notes: f.notes.trim() || undefined,
      ...(avulsa ? {} : legal ? { guardian: { name: legal.name, phone: legal.phone } } : {}),
    }
    const confirmedNow = !avulsa && !!legal && f.guardianConfirmed === 'sim'
    const guardianFields: Partial<Visit> = avulsa
      ? {}
      : confirmedNow
        ? { guardianStatus: 'confirmada', guardianChannel: f.guardianChannel, guardianAt: now }
        : { guardianStatus: 'pendente', guardianChannel: undefined, guardianAt: undefined }
    const guardianText = confirmedNow ? `Visita confirmada pelo responsável legal ${legal!.name} (${f.guardianChannel}).` : legal ? `Confirmação solicitada ao responsável legal ${legal.name}.` : ''
    let id = current?.id ?? newVisitId()
    if (current) {
      const wasConfirmed = current.guardianStatus === 'confirmada'
      const moved = current.date !== f.date || current.start !== f.start || current.end !== f.end
      const extra = moved && wasConfirmed && !confirmedNow ? [{ id: `${id}-g${Date.now()}`, at: now, by: user.name, text: `Nova confirmação solicitada ao responsável legal ${legal?.name ?? ''} por mudança de horário.` }] : []
      setVisits((l) => l.map((v) => (v.id === current.id ? { ...v, ...base, ...(moved || confirmedNow ? guardianFields : {}), history: [...v.history, { id: `${id}-h${Date.now()}`, at: now, by: user.name, text: moved ? `Visita reagendada para ${f.date.split('-').reverse().join('/')}, ${f.start}–${f.end}.` : 'Dados da visita atualizados.' }, ...extra, ...(confirmedNow && !wasConfirmed ? [{ id: `${id}-c${Date.now()}`, at: now, by: user.name, text: guardianText }] : [])] } : v)))
    } else {
      const created: Visit = avulsa
        ? { id, ...base, status: 'presente', checkInAt: now, history: [{ id: `${id}-h0`, at: now, by: user.name, text: 'Visita sem agendamento cadastrada.' }, { id: `${id}-h1`, at: now, by: user.name, text: 'Entrada registrada na portaria.' }] }
        : { id, ...base, ...guardianFields, status: 'agendada', history: [{ id: `${id}-h0`, at: now, by: user.name, text: 'Visita agendada.' }, ...(guardianText ? [{ id: `${id}-h1`, at: now, by: user.name, text: guardianText }] : [])] }
      setVisits((l) => [created, ...l])
    }
    setDirty(false)
    toast.success(current ? 'Visita atualizada.' : avulsa ? 'Entrada registrada.' : 'Visita agendada.', `${base.visitorName} · ${patient?.name}`)
    setTimeout(() => nav(`/modulos/visitas/${id}`), 0)
  }

  const contacts = patient?.contacts ?? []
  return (
    <>
      {guard}
      <PageHeader
        title={editing ? 'Reagendar visita' : avulsa ? 'Visita sem agendamento' : 'Agendar visita'}
        description={avulsa ? 'Cadastre quem chegou sem aviso. A entrada é registrada agora.' : 'Informe o idoso, o visitante e o horário. A visitação funciona das 09:00 às 18:00.'}
        breadcrumbs={[{ label: 'Visitas', to: '/modulos/visitas' }, { label: editing ? 'Reagendar' : avulsa ? 'Sem agendamento' : 'Agendar' }]}
      />
      <div className="mx-auto w-full max-w-3xl space-y-5 pb-6">
        <Card>
          <SectionTitle title="Idoso visitado" />
          <div className="mt-4 space-y-4">
            <SearchSelect label="Idoso" required value={f.patientId} onChange={(v) => set('patientId', v)} error={errs.patientId} placeholder="Busque pelo nome" options={[...PATIENTS].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((p) => ({ value: p.id, label: p.name, description: `${p.wing} · Quarto ${p.room}` }))} />
            {contacts.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-semibold text-ink-2">Contatos cadastrados deste idoso (toque para preencher o visitante)</p>
                <div className="flex flex-wrap gap-2">
                  {contacts.map((c) => (
                    <Button key={c.name} size="sm" variant="secondary" onClick={() => (set('visitorName', c.name), set('relation', VISIT_RELATIONS.find((r) => r.toLowerCase().startsWith(c.relation.toLowerCase().slice(0, 4))) ?? 'Outro'), set('phone', c.phone))}>
                      {c.name} · {c.relation}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <SectionTitle title="Visitante" />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><TextInput label="Nome completo" required value={f.visitorName} onChange={(e) => set('visitorName', e.target.value)} error={errs.visitorName} /></div>
            <SelectInput label="Parentesco ou vínculo" required value={f.relation} onChange={(e) => set('relation', e.target.value)} error={errs.relation} placeholder="Escolha" options={VISIT_RELATIONS.map((r) => ({ value: r, label: r }))} />
            <TextInput label="Acompanhantes" type="number" min={0} max={MAX_PEOPLE_PER_ELDER - 1} required value={f.companions} onChange={(e) => set('companions', e.target.value)} error={errs.companions} hint={`Máximo de ${MAX_PEOPLE_PER_ELDER} pessoas por idoso ao mesmo tempo.`} />
            <TextInput label="Documento" value={f.document} onChange={(e) => set('document', e.target.value)} placeholder="RG ou CPF" />
            <TextInput label="Telefone" type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} error={errs.phone} placeholder="(11) 90000-0000" />
          </div>
        </Card>

        <Card>
          <SectionTitle title="Data e horário" />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextInput label="Data" type="date" required min={todayKey()} value={f.date} onChange={(e) => set('date', e.target.value)} error={errs.date} readOnly={avulsa} />
            <TextInput label="Início" type="time" required value={f.start} onChange={(e) => set('start', e.target.value)} error={errs.start} />
            <TextInput label="Término previsto" type="time" required value={f.end} onChange={(e) => set('end', e.target.value)} error={errs.end} />
          </div>
          {patient && f.start < f.end && (
            <Alert tone={overCapacity ? 'danger' : already > 0 ? 'warn' : 'info'} className="mt-4" title={overCapacity ? 'Horário lotado para este idoso' : already > 0 ? 'Outras visitas no mesmo horário' : 'Horário disponível'}>
              {already > 0 ? `Já há ${already} pessoa(s) prevista(s) para ${patient.name} neste horário. Com esta visita seriam ${already + people} de ${MAX_PEOPLE_PER_ELDER}.` : `Nenhuma outra visita prevista para ${patient.name} neste horário.`}
            </Alert>
          )}
          <div className="mt-4">
            <Textarea label="Observações" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} hint="Ex.: traz alimentos, precisa de cadeira de rodas." />
          </div>
        </Card>

        {!avulsa && (
          <Card>
            <SectionTitle title="Confirmação do responsável legal" />
            {legal ? (
              <div className="mt-4 space-y-4">
                <Alert tone="info" title={`Responsável legal: ${legal.name}`}>
                  {legal.relation} · {legal.phone}. A visita só pode ter a entrada registrada depois da confirmação do responsável.
                </Alert>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <SelectInput label="O responsável já confirmou?" value={f.guardianConfirmed} onChange={(e) => set('guardianConfirmed', e.target.value)} options={[{ value: 'nao', label: 'Ainda não, aguardando confirmação' }, { value: 'sim', label: 'Sim, já confirmou' }]} />
                  {f.guardianConfirmed === 'sim' && <SelectInput label="Como confirmou" value={f.guardianChannel} onChange={(e) => set('guardianChannel', e.target.value)} options={GUARDIAN_CHANNELS.map((c) => ({ value: c, label: c }))} />}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-ink-2">{patient ? 'Este idoso não tem responsável legal cadastrado. Complete o cadastro antes de agendar.' : 'Escolha o idoso para ver o responsável legal.'}</p>
            )}
          </Card>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" to={current ? `/modulos/visitas/${current.id}` : '/modulos/visitas'}>Cancelar</Button>
          <Button onClick={save} leftIcon={editing ? <Save className="size-5" /> : <UserPlus className="size-5" />}>{editing ? 'Salvar alterações' : avulsa ? 'Registrar entrada' : 'Agendar visita'}</Button>
        </div>
        {current && <p className="text-center text-sm text-ink-3">Última alteração: {formatDateTime(current.history[current.history.length - 1].at)}</p>}
      </div>
    </>
  )
}
