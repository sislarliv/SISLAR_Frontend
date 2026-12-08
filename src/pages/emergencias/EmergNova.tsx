import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Siren } from 'lucide-react'
import { Alert, Button, Card, ChoiceGroup, Checkbox, NoPermission, PageHeader, SearchSelect, SelectInput, TextInput, Textarea, useToast } from '@/components/ui'
import { EMERGENCY_SEVERITY_LABEL, EMERGENCY_TYPE_LABEL, newEmergencyId, type Emergency, type EmergencySeverity, type EmergencyType } from '@/data/emergencies'
import { PATIENTS } from '@/data/patients'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { useDemo } from '@/state/demo'
import { useCan, useUser } from '@/state/session'
import { useCollection } from '@/state/store'
import { useNotifications } from '@/state/notifications'
import { uid } from '@/lib/format'

export default function EmergNova() {
  const [, setEmergencies] = useCollection('emergencies')
  const { addLocal: notify } = useNotifications()
  const can = useCan()
  const user = useUser()
  const toast = useToast()
  const nav = useNavigate()
  const { forceError } = useDemo()
  const [f, setF] = useState({ patientId: '', type: '', severity: '' as '' | EmergencySeverity, location: '', description: '', samu: false, family: false })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const guard = useUnsavedGuard(dirty)
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => (setDirty(true), setF((s) => ({ ...s, [k]: v })), setErrs((e) => ({ ...e, [k]: '' })))
  const patient = PATIENTS.find((p) => p.id === f.patientId)

  if (!can('emergencia.manage')) return <NoPermission what="o acionamento de emergências" />

  const pickPatient = (id: string) => {
    set('patientId', id)
    const p = PATIENTS.find((x) => x.id === id)
    if (p && !f.location) setF((s) => ({ ...s, patientId: id, location: `${p.wing}, quarto ${p.room}` }))
  }

  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.patientId) e.patientId = 'Escolha o idoso.'
    if (!f.type) e.type = 'Escolha o tipo de ocorrência.'
    if (!f.severity) e.severity = 'Escolha a gravidade.'
    if (!f.location.trim()) e.location = 'Informe onde o idoso está.'
    if (f.description.trim().length < 10) e.description = 'Descreva o que aconteceu (mínimo de 10 letras).'
    setErrs(e)
    if (Object.keys(e).length) return toast.error('Revise os campos destacados.')
    if (forceError) return toast.error('Não foi possível acionar a emergência.', 'O que você digitou foi mantido. Se for urgente, ligue 192.')
    const now = new Date().toISOString()
    const id = newEmergencyId()
    const type = f.type as EmergencyType
    const sev = f.severity as EmergencySeverity
    const mk = (kind: Emergency['events'][number]['kind'], text: string) => ({ id: uid('ev'), at: now, by: user.name, kind, text })
    const events = [mk('acionamento', `Emergência acionada: ${EMERGENCY_TYPE_LABEL[type]} (${EMERGENCY_SEVERITY_LABEL[sev].toLowerCase()}).`)]
    if (f.samu) events.push(mk('samu', 'SAMU (192) acionado no momento do chamado.'))
    if (f.family) events.push(mk('familia', 'Familiar de referência comunicado no momento do chamado.'))
    const created: Emergency = {
      id, patientId: f.patientId, type, severity: sev, location: f.location.trim(), description: f.description.trim(), status: 'aberta', openedAt: now, openedBy: user.name,
      samuCalledAt: f.samu ? now : undefined, familyNotifiedAt: f.family ? now : undefined, events,
    }
    setEmergencies((l) => [created, ...l])
    notify({ id: uid('n'), title: `Emergência: ${EMERGENCY_TYPE_LABEL[type]}`, body: `${patient?.name} · ${created.location}. Gravidade ${EMERGENCY_SEVERITY_LABEL[sev].toLowerCase()}.`, at: now, read: false, link: `/modulos/emergencias/${id}` })
    setDirty(false)
    toast.success('Emergência acionada.', 'A equipe foi notificada.')
    setTimeout(() => nav(`/modulos/emergencias/${id}`), 0)
  }

  return (
    <>
      {guard}
      <PageHeader title="Acionar emergência" description="Preencha o essencial. Os detalhes podem ser completados no atendimento." breadcrumbs={[{ label: 'Emergências', to: '/modulos/emergencias' }, { label: 'Acionar' }]} />
      <div className="mx-auto w-full max-w-3xl space-y-5 pb-6">
        <Alert tone="danger" title="Risco de vida?">Ligue primeiro para o SAMU (192). Depois registre aqui, ou marque a opção abaixo para registrar a ligação.</Alert>
        <Card>
          <div className="space-y-4">
            <SearchSelect label="Idoso" required value={f.patientId} onChange={pickPatient} error={errs.patientId} placeholder="Busque pelo nome" options={[...PATIENTS].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((p) => ({ value: p.id, label: p.name, description: `${p.wing} · Quarto ${p.room}` }))} />
            {patient && patient.alerts.length > 0 && (
              <Alert tone="warn" title="Informações importantes deste idoso">{patient.alerts.map((a) => a.label + (a.detail ? ` (${a.detail})` : '')).join(' · ')}</Alert>
            )}
            <SelectInput label="O que aconteceu?" required value={f.type} onChange={(e) => set('type', e.target.value)} error={errs.type} placeholder="Escolha" options={(Object.keys(EMERGENCY_TYPE_LABEL) as EmergencyType[]).map((t) => ({ value: t, label: EMERGENCY_TYPE_LABEL[t] }))} />
            <ChoiceGroup label="Gravidade" required columns={3} value={f.severity} onChange={(v) => set('severity', v as EmergencySeverity)} error={errs.severity} options={[
              { value: 'critica', label: 'Crítica', description: 'Risco imediato de vida' },
              { value: 'alta', label: 'Alta', description: 'Precisa de equipe agora' },
              { value: 'moderada', label: 'Moderada', description: 'Atenção rápida' },
            ]} />
            <TextInput label="Local" required value={f.location} onChange={(e) => set('location', e.target.value)} error={errs.location} placeholder="Ex.: Ala Ipê, quarto 12" />
            <Textarea label="Descrição" required rows={4} value={f.description} onChange={(e) => set('description', e.target.value)} error={errs.description} hint="Estado do idoso, o que foi observado e o que já foi feito." />
            <div className="rounded-[var(--r-md)] bg-surface-2 p-3">
              <Checkbox checked={f.samu} onChange={(v) => set('samu', v)} label="SAMU (192) já foi acionado" description="Registra a ligação no histórico do chamado." />
              <Checkbox checked={f.family} onChange={(v) => set('family', v)} label="Familiar de referência já foi comunicado" />
            </div>
          </div>
        </Card>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" to="/modulos/emergencias">Cancelar</Button>
          <Button variant="danger" leftIcon={<Siren className="size-5" />} onClick={submit}>Acionar emergência</Button>
        </div>
      </div>
    </>
  )
}
