import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { Save, UserPlus } from 'lucide-react'
import { Button, Card, EmptyState, NoPermission, PageHeader, SearchSelect, SectionTitle, SelectInput, SkeletonList, TextInput, Textarea, useToast } from '@/components/ui'
import { Failure } from '@/components/ui/api-data'
import { MAX_PEOPLE_PER_ELDER, peopleInSlot, VISIT_HOURS, VISIT_RELATIONS } from '@/data/visits'
import { PATIENTS } from '@/data/patients'
import { errorMessage } from '@/lib/api'
import { formatDateTime, toISO } from '@/lib/format'
import { useApiQuery } from '@/hooks/useApiQuery'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { useDemo } from '@/state/demo'
import { useCan } from '@/state/session'
import { useCollection, useStoreRaw } from '@/state/store'
import { createVisit, rescheduleVisit, toVisit, type ApiVisit } from '@/services/visits'
import { todayKey } from './shared'

const MAX_COMPANIONS = 3
const nowHm = () => `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`
const plusHour = (hm: string) => {
  const [h, m] = hm.split(':').map(Number)
  return `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export default function VisitaForm() {
  const { visitId } = useParams()
  const [params] = useSearchParams()
  const avulsa = params.get('avulsa') === '1'
  const [, setVisits] = useCollection('visits')
  const { setData } = useStoreRaw()
  const can = useCan()
  const toast = useToast()
  const nav = useNavigate()
  const { forceError } = useDemo()
  const editing = !!visitId
  const listQuery = useApiQuery<ApiVisit[]>('/visitas', {}, true)
  const fetchedVisits = useMemo(() => listQuery.data?.map(toVisit) ?? [], [listQuery.data])
  const current = visitId ? fetchedVisits.find((visit) => visit.id === visitId) : undefined
  useEffect(() => {
    if (listQuery.data) setData((state) => ({ ...state, visits: fetchedVisits }))
  }, [listQuery.data, setData, fetchedVisits])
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
  })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const bypassGuardRef = useRef(false)
  const [saving, setSaving] = useState(false)
  const guard = useUnsavedGuard(dirty, bypassGuardRef)
  const set = (k: keyof typeof f, v: string) => (bypassGuardRef.current = false, setDirty(true), setF((s) => ({ ...s, [k]: v })), setErrs((e) => ({ ...e, [k]: '' })))
  const initializedVisit = useRef<string | null>(null)
  useEffect(() => {
    if (!editing || !current || initializedVisit.current === current.id) return
    initializedVisit.current = current.id
    setF({
      patientId: current.patientId,
      visitorName: current.visitorName,
      relation: current.relation,
      document: current.document ?? '',
      phone: current.phone ?? '',
      companions: String(current.companions),
      date: current.date,
      start: current.start,
      end: current.end,
      notes: current.notes ?? '',
    })
  }, [current, editing])

  const patient = PATIENTS.find((p) => p.id === f.patientId)

  if (!can('visita.manage')) return <NoPermission what="o agendamento de visitas" />
  if (editing && listQuery.pending) return <SkeletonList count={4} />
  if (editing && !current) {
    if (listQuery.error) return <div className="space-y-3"><Failure error={listQuery.error} /><Button variant="secondary" onClick={listQuery.retry}>Tentar novamente</Button></div>
    return <EmptyState title="Visita não encontrada" description="Esta visita não existe na sessão atual." action={<Button to="/modulos/visitas/todas">Voltar às visitas</Button>} />
  }
  if (editing && current && initializedVisit.current !== current.id) return <SkeletonList count={4} />
  if (current && current.status !== 'agendada') return <EmptyState title="Esta visita não pode ser editada" description="Somente visitas agendadas podem ser reagendadas. O registro permanece no histórico." action={<Button to={`/modulos/visitas/${current.id}`}>Ver visita</Button>} />

  const validate = () => {
    const e: Record<string, string> = {}
    if (!f.patientId) e.patientId = 'Escolha o idoso a ser visitado.'
    if (f.visitorName.trim().length < 3 || f.visitorName.trim().length > 120) e.visitorName = 'Informe um nome completo entre 3 e 120 caracteres.'
    if (!VISIT_RELATIONS.some((relation) => relation === f.relation)) e.relation = 'Escolha o parentesco ou vínculo.'
    if (f.document.trim().length > 40) e.document = 'O documento deve ter no máximo 40 caracteres.'
    if (f.phone && f.phone.replace(/\D/g, '').length < 10) e.phone = 'Informe o telefone com DDD.'
    if (f.notes.trim().length > 500) e.notes = 'As observações devem ter no máximo 500 caracteres.'
    const c = Number(f.companions)
    if (!Number.isInteger(c) || c < 0 || c > MAX_COMPANIONS) e.companions = `Use de 0 a ${MAX_COMPANIONS} acompanhantes.`
    if (f.patientId && f.date && f.start && f.end && Number.isInteger(c) && c >= 0 && c <= MAX_COMPANIONS && f.start < f.end) {
      const alreadyScheduled = peopleInSlot(fetchedVisits, {
        patientId: f.patientId,
        date: f.date,
        start: f.start,
        end: f.end,
        ignoreId: current?.id,
      })
      if (alreadyScheduled + c + 1 > MAX_PEOPLE_PER_ELDER) {
        e.companions = `Neste horário já há ${alreadyScheduled} pessoa(s) agendada(s). O limite é ${MAX_PEOPLE_PER_ELDER}, incluindo visitante e acompanhantes.`
      }
    }
    if (!f.date) e.date = 'Informe a data.'
    else if (f.date < todayKey()) e.date = 'A data não pode ser anterior a hoje.'
    if (!f.start) e.start = 'Informe o início.'
    else if (f.start < VISIT_HOURS.from || f.start > VISIT_HOURS.to) e.start = `A visitação funciona das ${VISIT_HOURS.from} às ${VISIT_HOURS.to}.`
    if (!f.end) e.end = 'Informe o término.'
    else if (f.start && f.end <= f.start) e.end = 'O término deve ser depois do início.'
    else if (f.end > VISIT_HOURS.to) e.end = `A visitação termina às ${VISIT_HOURS.to}.`
    if (!avulsa && f.date === todayKey() && f.start && f.start < nowHm() && !editing) e.start = e.start || 'Este horário já passou. Use “Visita sem agendamento” para entrada imediata.'
    if (patient?.status === 'hospital') e.patientId = 'Este idoso está hospitalizado e não pode receber visitas agora.'
    setErrs(e)
    return Object.keys(e).length === 0
  }

  const save = async () => {
    if (listQuery.pending) return toast.error('Aguarde o carregamento da agenda antes de salvar.')
    if (listQuery.error || !listQuery.data) return toast.error('Não foi possível verificar a agenda.', listQuery.error ? errorMessage(listQuery.error) : 'Tente carregar as visitas novamente.')
    if (!validate()) return toast.error('Revise os campos destacados.')
    if (forceError) return toast.error('Não foi possível salvar a visita.', 'O que você digitou foi mantido. Tente novamente.')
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
    }
    if (current) {
      setSaving(true)
      try {
        const updated = await rescheduleVisit(current.id, {
          visitStartAt: toISO(base.date, base.start),
          visitEndAt: toISO(base.date, base.end),
        })
        setVisits((list) => list.map((visit) => visit.id === current.id ? { ...updated, patient: updated.patient ?? visit.patient } : visit))
        bypassGuardRef.current = true
        setDirty(false)
        toast.success('Visita reagendada.', `${base.visitorName} · ${patient?.name}`)
        window.setTimeout(() => nav(`/modulos/visitas/${current.id}`), 0)
      } catch (error) {
        toast.error('Não foi possível reagendar a visita.', errorMessage(error))
      } finally {
        setSaving(false)
      }
      return
    }

    setSaving(true)
    try {
      const created = await createVisit({
        patientId: base.patientId,
        visitorName: base.visitorName,
        relation: base.relation,
        visitType: avulsa ? 'avulsa' : 'agendada',
        visitStartAt: toISO(base.date, base.start),
        visitEndAt: toISO(base.date, base.end),
        document: base.document,
        phone: base.phone,
        companions: base.companions,
        notes: base.notes,
      })
      const saved = { ...created, patient: created.patient ?? (patient ? { id: patient.id, name: patient.name } : undefined) }
      setVisits((l) => [saved, ...l.filter((v) => v.id !== saved.id)])
      bypassGuardRef.current = true
      setDirty(false)
      toast.success(avulsa ? 'Entrada registrada.' : 'Visita agendada.', `${base.visitorName} · ${patient?.name}`)
      window.setTimeout(() => nav(`/modulos/visitas/${saved.id}`), 0)
    } catch (error) {
      toast.error('Não foi possível salvar a visita.', errorMessage(error))
    } finally {
      setSaving(false)
    }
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
      {listQuery.error && (
        <div className="mb-5 space-y-3">
          <Failure error={listQuery.error} />
          <Button variant="secondary" onClick={listQuery.retry}>Tentar carregar a agenda novamente</Button>
        </div>
      )}
      <div className="mx-auto w-full max-w-3xl space-y-5 pb-6">
        <Card>
          <SectionTitle title="Idoso visitado" />
          <div className="mt-4 space-y-4">
            {editing ? (
              <TextInput label="Idoso" value={patient?.name ?? current?.patient?.name ?? ''} readOnly />
            ) : (
              <SearchSelect label="Idoso" required value={f.patientId} onChange={(v) => set('patientId', v)} error={errs.patientId} placeholder="Busque pelo nome" options={[...PATIENTS].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((p) => ({ value: p.id, label: p.name, description: `${p.wing} · Quarto ${p.room}` }))} />
            )}
            {!editing && contacts.length > 0 && (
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
            <div className="sm:col-span-2"><TextInput label="Nome completo" required value={f.visitorName} onChange={(e) => set('visitorName', e.target.value)} error={errs.visitorName} readOnly={editing} /></div>
            <SelectInput label="Parentesco ou vínculo" required value={f.relation} onChange={(e) => set('relation', e.target.value)} error={errs.relation} placeholder="Escolha" options={VISIT_RELATIONS.map((r) => ({ value: r, label: r }))} disabled={editing} />
            <TextInput label="Acompanhantes" type="number" min={0} max={MAX_COMPANIONS} required value={f.companions} onChange={(e) => set('companions', e.target.value)} error={errs.companions} hint={`Use de 0 a ${MAX_COMPANIONS} acompanhantes.`} readOnly={editing} />
            <TextInput label="Documento" value={f.document} onChange={(e) => set('document', e.target.value)} placeholder="RG ou CPF" readOnly={editing} />
            <TextInput label="Telefone" type="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} error={errs.phone} placeholder="(11) 90000-0000" readOnly={editing} />
          </div>
        </Card>

        <Card>
          <SectionTitle title="Data e horário" />
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextInput label="Data" type="date" required min={todayKey()} value={f.date} onChange={(e) => set('date', e.target.value)} error={errs.date} readOnly={avulsa} />
            <TextInput label="Início" type="time" required value={f.start} onChange={(e) => set('start', e.target.value)} error={errs.start} />
            <TextInput label="Término previsto" type="time" required value={f.end} onChange={(e) => set('end', e.target.value)} error={errs.end} />
          </div>
          <div className="mt-4">
            <Textarea label="Observações" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} hint="Ex.: traz alimentos, precisa de cadeira de rodas." readOnly={editing} />
          </div>
        </Card>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" to={current ? `/modulos/visitas/${current.id}` : '/modulos/visitas'}>Cancelar</Button>
          <Button loading={saving || listQuery.pending} disabled={!!listQuery.error} onClick={save} leftIcon={editing ? <Save className="size-5" /> : <UserPlus className="size-5" />}>{editing ? 'Salvar alterações' : avulsa ? 'Registrar entrada' : 'Agendar visita'}</Button>
        </div>
        {current && current.history.length > 0 && <p className="text-center text-sm text-ink-3">Última alteração: {formatDateTime(current.history[current.history.length - 1].at)}</p>}
      </div>
    </>
  )
}
