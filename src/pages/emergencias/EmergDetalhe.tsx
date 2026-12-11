import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router'
import { Ambulance, CheckCircle2, ClipboardPen, Hospital, Phone, PhoneCall, UserCheck } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, KeyValue, PageHeader, SectionTitle, SelectInput, Sheet, SkeletonList, TextInput, Textarea, Timeline, TimelineItem, useToast, type Tone } from '@/components/ui'
import { Failure } from '@/components/ui/api-data'
import { EMERGENCY_OUTCOME_LABEL, EMERGENCY_TYPE_LABEL, type Emergency, type EmergencyEventKind, type EmergencyOutcome, type EmergencyStatus } from '@/data/emergencies'
import { useApiQuery } from '@/hooks/useApiQuery'
import { errorMessage } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { useDemo } from '@/state/demo'
import { useCan, useUser } from '@/state/session'
import { useCollection, useStoreRaw } from '@/state/store'
import { assumeEmergency, forwardEmergency, registerEmergencyEvent, resolveEmergency, toEmergency, toEmergencyEvent, type ApiEmergencyEventListResponse, type ApiEmergencyRecord } from '@/services/emergencies'
import { EmergencyStatusBadge, SeverityBadge, durationLabel, isActive, minutesBetween, patientOf, responseMinutes } from './shared'

const KIND_ICON: Record<EmergencyEventKind, React.ReactNode> = { acionamento: <Ambulance />, assumiu: <UserCheck />, conduta: <ClipboardPen />, samu: <PhoneCall />, familia: <Phone />, encaminhamento: <Hospital />, encerramento: <CheckCircle2 /> }
const KIND_TONE: Record<EmergencyEventKind, Tone> = { acionamento: 'orange', assumiu: 'petrol', conduta: 'petrol', samu: 'orange', familia: 'teal', encaminhamento: 'teal', encerramento: 'ok' }
const API_OUTCOME: Record<EmergencyOutcome, string> = {
  estabilizado: 'Estabilizado',
  hospital: 'Encaminhado e internado',
  alta_hospital: 'Encaminhado e retornou',
  obito: 'Óbito',
}
type Panel = null | 'conduta' | 'familia' | 'hospital' | 'encerrar'

export default function EmergDetalhe() {
  const { emergencyId } = useParams()
  const [list, setList] = useCollection('emergencies')
  const { setData } = useStoreRaw()
  const listQuery = useApiQuery<ApiEmergencyRecord[]>(list.some((item) => item.id === emergencyId) ? null : '/emergencias', {}, true)
  const fetchedList = useMemo(() => listQuery.data?.map((record) => toEmergency(record)) ?? [], [listQuery.data])
  const e = list.find((item) => item.id === emergencyId) ?? fetchedList.find((item) => item.id === emergencyId)
  const eventsQuery = useApiQuery<ApiEmergencyEventListResponse>(e ? `/emergencias/${encodeURIComponent(e.id)}/eventos` : null)
  const apiEvents = useMemo(() => eventsQuery.data?.data.map(toEmergencyEvent) ?? [], [eventsQuery.data])
  const can = useCan()
  const user = useUser()
  const toast = useToast()
  const { forceError } = useDemo()
  const [panel, setPanel] = useState<Panel>(null)
  const [text, setText] = useState('')
  const [who, setWho] = useState('')
  const [dest, setDest] = useState('')
  const [outcome, setOutcome] = useState('')
  const [err, setErr] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30000)
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (listQuery.data) setData((current) => ({ ...current, emergencies: fetchedList }))
  }, [listQuery.data, setData, fetchedList])
  useEffect(() => {
    if (e && eventsQuery.data) {
      setData((current) => ({
        ...current,
        emergencies: current.emergencies.map((item) => item.id === e.id ? { ...item, events: apiEvents } : item),
      }))
    }
  }, [e?.id, eventsQuery.data, setData, apiEvents])
  const close = useCallback(() => {
    setPanel(null)
    setText('')
    setWho('')
    setDest('')
    setOutcome('')
    setErr({})
  }, [])

  if (!e) {
    if (listQuery.pending) return <SkeletonList count={4} />
    if (listQuery.error) return <div className="space-y-3"><Failure error={listQuery.error} /><Button variant="secondary" onClick={listQuery.retry}>Tentar novamente</Button></div>
    return <EmptyState title="Emergência não encontrada" description="Este chamado não existe na sessão atual." action={<Button to="/modulos/emergencias">Voltar ao painel</Button>} />
  }
  const p = patientOf(e.patientId)
  const active = isActive(e)
  const manage = can('emergencia.manage') && active

  const apply = async (request: () => Promise<void>, patch: Partial<Emergency>, ok: string) => {
    if (forceError) return toast.error('Não foi possível salvar.', 'Nada foi alterado. Tente novamente.')
    setSaving(true)
    try {
      await request()
      setList((l) => l.map((x) => (x.id === e.id ? { ...x, ...patch } : x)))
      eventsQuery.retry()
      toast.success(ok)
      close()
    } catch (error) {
      toast.error('Não foi possível salvar a alteração.', errorMessage(error))
    } finally {
      setSaving(false)
    }
  }
  const status = (s: EmergencyStatus) => ({ status: s })

  const assume = () => apply(
    () => assumeEmergency(e.id),
    { ...status('em_atendimento'), responder: user.name },
    'Você assumiu o atendimento.',
  )
  const samu = () => apply(
    () => registerEmergencyEvent(e.id, { type: 'samu', description: 'SAMU (192) acionado.' }),
    { samuCalledAt: new Date().toISOString() },
    'Acionamento do SAMU registrado.',
  )
  const saveConduta = () => (text.trim().length < 5
    ? setErr({ text: 'Descreva a conduta (mínimo de 5 letras).' })
    : apply(
      () => registerEmergencyEvent(e.id, { type: 'conduta', description: text.trim() }),
      {},
      'Conduta registrada.',
    ))
  const saveFamilia = () => {
    if (!who) return setErr({ who: 'Escolha quem foi comunicado.' })
    return apply(
      () => registerEmergencyEvent(e.id, {
        type: 'familia',
        description: `${who} comunicado(a) por telefone.${text.trim() ? ` ${text.trim()}` : ''}`,
      }),
      { familyNotifiedAt: new Date().toISOString() },
      'Comunicação à família registrada.',
    )
  }
  const saveHospital = () => {
    const errors: Record<string, string> = {}
    if (dest.trim().length < 3) errors.dest = 'Informe o hospital de destino.'
    if (!text.trim()) errors.text = 'Descreva o encaminhamento.'
    if (Object.keys(errors).length) return setErr(errors)
    return apply(
      () => forwardEmergency(e.id, { destination: dest.trim(), description: text.trim() }),
      { ...status('encaminhada'), destination: dest.trim() },
      'Encaminhamento registrado.',
    )
  }
  const saveClose = () => {
    const x: Record<string, string> = {}
    if (!outcome) x.outcome = 'Escolha o desfecho.'
    if (text.trim().length < 10) x.text = 'Escreva o resumo do atendimento (mínimo de 10 letras).'
    setErr(x)
    if (Object.keys(x).length) return
    return apply(
      () => resolveEmergency(e.id, { outcome: API_OUTCOME[outcome as EmergencyOutcome], closureSummary: text.trim() }),
      { ...status('resolvida'), outcome: outcome as EmergencyOutcome, summary: text.trim(), closedAt: new Date().toISOString() },
      'Emergência encerrada.',
    )
  }

  const resp = responseMinutes(e)
  const events = [...apiEvents].sort((a, b) => +new Date(b.at) - +new Date(a.at))
  const sheetFooter = (label: string, onSave: () => void, danger?: boolean) => (
    <div className="grid grid-cols-1 gap-2 sm:grid-flow-col sm:auto-cols-fr [&>*]:w-full">
      <Button variant="secondary" onClick={close} disabled={saving}>Voltar</Button>
      <Button variant={danger ? 'danger' : 'primary'} onClick={onSave} loading={saving}>{label}</Button>
    </div>
  )

  return (
    <>
      <PageHeader
        title={`${EMERGENCY_TYPE_LABEL[e.type]} · ${p?.name ?? e.patientName ?? 'Pessoa não identificada'}`}
        description={e.location}
        eyebrow={<span className="inline-flex flex-wrap items-center gap-2"><SeverityBadge severity={e.severity} /><EmergencyStatusBadge status={e.status} /></span>}
        breadcrumbs={[{ label: 'Emergências', to: '/modulos/emergencias' }, { label: p?.name ?? 'Chamado' }]}
        actions={can('prontuario.view') && p ? <Button variant="secondary" to={`/prontuarios/${p.id}`}>Abrir prontuário</Button> : undefined}
      />
      <div className="space-y-5">
        {!active && <Alert tone="ok" title="Emergência encerrada">O registro é somente leitura e permanece no histórico.</Alert>}
        {manage && (
          <Card>
            <SectionTitle title="Ações do atendimento" description="Cada ação fica registrada com horário e responsável." level={3} />
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {e.status === 'aberta' && <Button leftIcon={<UserCheck className="size-5" />} onClick={assume} loading={saving}>Assumir atendimento</Button>}
              <Button variant="secondary" leftIcon={<ClipboardPen className="size-5" />} onClick={() => setPanel('conduta')} disabled={saving}>Registrar conduta</Button>
              <Button variant="secondary" leftIcon={<PhoneCall className="size-5" />} onClick={samu} disabled={saving || !!e.samuCalledAt}>{e.samuCalledAt ? 'SAMU já acionado' : 'Registrar SAMU acionado'}</Button>
              <Button variant="secondary" leftIcon={<Phone className="size-5" />} onClick={() => setPanel('familia')} disabled={saving}>Comunicar família</Button>
              {e.status === 'em_atendimento' && <Button variant="secondary" leftIcon={<Hospital className="size-5" />} onClick={() => setPanel('hospital')} disabled={saving}>Encaminhar ao hospital</Button>}
              {(e.status === 'em_atendimento' || e.status === 'encaminhada') && <Button variant="danger" leftIcon={<CheckCircle2 className="size-5" />} onClick={() => setPanel('encerrar')} disabled={saving}>Encerrar emergência</Button>}
            </div>
          </Card>
        )}
        {!can('emergencia.manage') && active && <Alert tone="info">Seu perfil pode acompanhar este chamado, mas não alterá-lo.</Alert>}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <Card>
            <SectionTitle title="Chamado" level={3} />
            <p className="mb-4 text-ink">{e.description}</p>
            <KeyValue cols={1} items={[
              { label: 'Acionado por', value: `${e.openedBy}, ${formatDateTime(e.openedAt)}` },
              { label: 'Tempo decorrido', value: active ? durationLabel(minutesBetween(e.openedAt)) : durationLabel(minutesBetween(e.openedAt, e.closedAt)) },
              { label: 'Tempo até o atendimento', value: resp !== null ? durationLabel(resp) : e.responder ? 'Atendimento assumido; horário indisponível' : 'Ninguém assumiu ainda' },
              { label: 'Responsável', value: e.responder ?? 'Sem responsável' },
              { label: 'SAMU', value: e.samuCalledAt ? `Acionado às ${formatDateTime(e.samuCalledAt)}` : 'Não acionado' },
              { label: 'Família', value: e.familyNotifiedAt ? `Comunicada às ${formatDateTime(e.familyNotifiedAt)}` : 'Não comunicada' },
              ...(e.destination ? [{ label: 'Destino', value: e.destination }] : []),
              ...(e.outcome ? [{ label: 'Desfecho', value: EMERGENCY_OUTCOME_LABEL[e.outcome] }] : []),
              ...(e.summary ? [{ label: 'Resumo do atendimento', value: e.summary }] : []),
            ]} />
          </Card>
          <Card>
            <SectionTitle title="Idoso" level={3} />
            {p && (
              <>
                <KeyValue cols={1} items={[
                  { label: 'Nome', value: p.name },
                  { label: 'Localização', value: `${p.wing} · Quarto ${p.room} · Leito ${p.bed}` },
                ]} />
                <h4 className="mb-2 mt-4 font-display font-bold text-ink">Alertas assistenciais</h4>
                {p.alerts.length ? <div className="flex flex-wrap gap-2">{p.alerts.map((a) => <Badge key={a.id} tone={a.kind === 'alergia' ? 'danger' : 'warn'}>{a.label}{a.detail ? `: ${a.detail}` : ''}</Badge>)}</div> : <p className="text-sm text-ink-3">Nenhum alerta cadastrado.</p>}
                <h4 className="mb-2 mt-4 font-display font-bold text-ink">Contatos da família</h4>
                <ul className="space-y-2">
                  {p.contacts.map((c) => (
                    <li key={c.name} className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-md)] border border-line p-3">
                      <span><span className="font-semibold text-ink">{c.name}</span><span className="block text-sm text-ink-3">{c.relation}{c.primary ? ' · referência' : ''}</span></span>
                      <a href={`tel:${c.phone.replace(/\D/g, '')}`} className="inline-flex min-h-[var(--tap)] items-center gap-2 font-bold text-primary"><Phone className="size-4" aria-hidden />{c.phone}</a>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {!p && <p className="text-sm text-ink-2">{e.patientName ?? 'Nenhum idoso associado a este chamado.'}</p>}
          </Card>
        </div>

        <Card>
          <SectionTitle title="Linha do tempo" description="Do mais recente ao mais antigo." level={3} />
          {eventsQuery.pending ? (
            <p className="mt-4 text-sm text-ink-3" role="status">Carregando linha do tempo…</p>
          ) : eventsQuery.error ? (
            <div className="mt-4 space-y-3">
              <Failure error={eventsQuery.error} />
              <Button variant="secondary" onClick={eventsQuery.retry}>Tentar novamente</Button>
            </div>
          ) : events.length === 0 ? (
            <p className="mt-4 text-sm text-ink-3">Nenhum evento registrado.</p>
          ) : (
            <Timeline className="mt-4">
              {events.map((ev, i) => (
                <TimelineItem key={ev.id} last={i === events.length - 1} icon={KIND_ICON[ev.kind]} tone={KIND_TONE[ev.kind]} time={formatDateTime(ev.at)} title={ev.text} meta={`Por ${ev.by}`} />
              ))}
            </Timeline>
          )}
        </Card>
      </div>

      <Sheet open={panel === 'conduta'} onClose={close} variant="drawer" title="Registrar conduta" description="O que foi observado ou feito agora." footer={sheetFooter('Salvar conduta', saveConduta)}>
        <Textarea label="Conduta" required rows={5} value={text} onChange={(x) => (setText(x.target.value), setErr({}))} error={err.text} hint="Ex.: sinais vitais, medicação, posição, orientações." />
      </Sheet>
      <Sheet open={panel === 'familia'} onClose={close} variant="drawer" title="Comunicar família" description="Registre quem foi avisado." footer={sheetFooter('Registrar comunicação', saveFamilia)}>
        <div className="space-y-4">
          <SelectInput label="Quem foi comunicado" required value={who} onChange={(x) => (setWho(x.target.value), setErr({}))} error={err.who} placeholder="Escolha" options={(p?.contacts ?? []).map((c) => ({ value: c.name, label: `${c.name} (${c.relation}) · ${c.phone}` }))} />
          <Textarea label="Observação" rows={3} value={text} onChange={(x) => setText(x.target.value)} />
        </div>
      </Sheet>
      <Sheet open={panel === 'hospital'} onClose={close} variant="drawer" title="Encaminhar ao hospital" footer={sheetFooter('Registrar encaminhamento', saveHospital)}>
        <div className="space-y-4">
          <TextInput label="Hospital de destino" required value={dest} onChange={(x) => (setDest(x.target.value), setErr({}))} error={err.dest} placeholder="Ex.: Hospital de referência" />
          <Textarea label="Descrição do encaminhamento" required rows={3} value={text} onChange={(x) => (setText(x.target.value), setErr({}))} error={err.text} hint="Transporte, acompanhante, documentos enviados." />
        </div>
      </Sheet>
      <Sheet open={panel === 'encerrar'} onClose={close} variant="drawer" title="Encerrar emergência" description="Depois de encerrada, o registro fica somente leitura." footer={sheetFooter('Encerrar emergência', saveClose, true)}>
        <div className="space-y-4">
          <SelectInput label="Desfecho" required value={outcome} onChange={(x) => (setOutcome(x.target.value), setErr((o) => ({ ...o, outcome: '' })))} error={err.outcome} placeholder="Escolha" options={(Object.keys(EMERGENCY_OUTCOME_LABEL) as EmergencyOutcome[]).map((k) => ({ value: k, label: EMERGENCY_OUTCOME_LABEL[k] }))} />
          <Textarea label="Resumo do atendimento" required rows={5} value={text} onChange={(x) => (setText(x.target.value), setErr((o) => ({ ...o, text: '' })))} error={err.text} />
        </div>
      </Sheet>
    </>
  )
}
