import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Alert, Button, Card, EmptyState, KeyValue, PageHeader, ReadOnlyNotice, Textarea, useToast } from '@/components/ui'
import { Stethoscope } from 'lucide-react'
import { fmtDM, minToTime } from '@/data/agenda'
import { PATIENTS } from '@/data/patients'
import { PLACE_LABEL } from '@/data/medicina'
import { dayLabel } from './ConsultaModal'
import { ConsultaBadge, useMed } from './shared'

const REQUIRED: Record<string, string> = { reason: 'Informe o motivo da consulta.', assessment: 'Descreva a avaliação.', conduct: 'Informe a conduta ou o resultado.' }

export default function ConsultaRegistro() {
  const { id } = useParams()
  const { consultas, setConsultas, pros } = useMed()
  const c = consultas.find((x) => x.id === id)
  if (!c) return <EmptyState icon={<Stethoscope />} title="Consulta não encontrada" description="Ela pode ter sido removida." action={<Button to="/medicina/consultas" variant="secondary">Voltar às consultas</Button>} />
  return <Form key={c.id} consulta={c} proName={pros.find((p) => p.id === c.proId)?.name ?? '—'} onSave={(r) => setConsultas((l) => l.map((x) => (x.id === c.id ? { ...x, status: 'realizada', record: r } : x)))} />
}

function Form({ consulta: c, proName, onSave }: { consulta: ReturnType<typeof useMed>['consultas'][number]; proName: string; onSave: (r: NonNullable<typeof c.record>) => void }) {
  const toast = useToast()
  const [f, setF] = useState({ reason: c.record?.reason ?? '', assessment: c.record?.assessment ?? '', conduct: c.record?.conduct ?? '', notes: c.record?.notes ?? '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState(false)
  const set = (k: keyof typeof f, v: string) => { setF((s) => ({ ...s, [k]: v })); setErrs((e) => ({ ...e, [k]: '' })); setSaved(false) }
  const locked = c.status === 'cancelada'
  const patient = PATIENTS.find((p) => p.name === c.patient)
  const history = patient ? `/prontuarios/${patient.id}/atendimentos` : '/prontuarios'

  const submit = () => {
    const e: Record<string, string> = {}
    ;(Object.keys(REQUIRED) as (keyof typeof REQUIRED)[]).forEach((k) => { if (f[k as keyof typeof f].trim().length < 3) e[k] = REQUIRED[k] })
    setErrs(e)
    if (Object.keys(e).length) return
    const n = new Date()
    const at = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}T${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`
    onSave({ reason: f.reason.trim(), assessment: f.assessment.trim(), conduct: f.conduct.trim(), notes: f.notes.trim(), savedAt: at })
    setSaved(true)
    toast.success('Registro salvo', c.patient)
  }

  return (
    <>
      <PageHeader title="Registrar consulta" description="Anote o motivo, a avaliação e o resultado da consulta." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Consultas médicas', to: '/medicina/consultas' }, { label: c.patient }]} />
      <Card className="mb-4">
        <KeyValue cols={3} items={[
          { label: 'Idoso', value: c.patient },
          { label: 'Profissional', value: proName },
          { label: 'Data e hora', value: <>{dayLabel(c.date)}<span className="block text-sm font-normal text-ink-3">{fmtDM(c.date)}/{c.date.slice(0, 4)} às {minToTime(c.from)} · {PLACE_LABEL[c.place]}</span></> },
          { label: 'Status', value: <ConsultaBadge status={c.status} /> },
        ]} />
      </Card>
      {saved && (
        <div className="mb-4">
          <Alert tone="ok" title="Registro salvo no histórico do idoso" action={<Button size="sm" variant="secondary" to={history}>Ver no histórico</Button>}>
            A consulta foi marcada como realizada.
          </Alert>
        </div>
      )}
      <Card pad="lg">
        <div className="space-y-4">
          {locked && <ReadOnlyNotice>Esta consulta foi cancelada e não aceita registro.</ReadOnlyNotice>}
          <Textarea label="Motivo da consulta" required rows={3} disabled={locked} value={f.reason} error={errs.reason} onChange={(e) => set('reason', e.target.value)} />
          <Textarea label="Avaliação" required rows={4} disabled={locked} value={f.assessment} error={errs.assessment} onChange={(e) => set('assessment', e.target.value)} />
          <Textarea label="Conduta / resultado" required rows={4} disabled={locked} value={f.conduct} error={errs.conduct} onChange={(e) => set('conduct', e.target.value)} />
          <Textarea label="Observações" rows={3} disabled={locked} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" to="/medicina/consultas">Voltar</Button>
            {!locked && <Button onClick={submit}>Salvar registro</Button>}
          </div>
        </div>
      </Card>
      {c.record && !saved && <p className="mt-3 text-sm text-ink-3">Último registro salvo em {fmtDM(c.record.savedAt.slice(0, 10))} às {c.record.savedAt.slice(11, 16)}. <Link className="font-semibold text-primary underline" to={history}>Ver no histórico</Link></p>}
    </>
  )
}
