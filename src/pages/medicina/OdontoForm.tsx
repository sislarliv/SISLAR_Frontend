import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Button, Card, ChoiceGroup, PageHeader, SearchSelect, SectionTitle, SelectInput, Textarea, TextInput, useToast } from '@/components/ui'
import { dateKey } from '@/data/agenda'
import { ELDERS, PERIOD_LABEL, PERIOD_MONTHS, TREAT_LABEL, addMonthsKey, slugOf, type OdontoRec, type Periodicity, type TreatStatus } from '@/data/odonto'
import { newId } from '@/data/medicina'
import { PATIENT_ROOMS } from '@/data/agenda'
import { useMed } from './shared'
import { useDemo } from '@/state/demo'

export default function OdontoForm() {
  const { pros, setOdonto } = useMed()
  const nav = useNavigate()
  const toast = useToast()
  const { forceError } = useDemo()
  const [sp] = useSearchParams()
  const dentists = pros.filter((p) => p.active && p.specialty === 'Dentista')
  const today = dateKey(new Date())
  const first = sp.get('idoso')
  const [f, setF] = useState({ patient: first && ELDERS.includes(first) ? first : '', proId: dentists.length === 1 ? dentists[0].id : '', date: today, procedures: '', notes: '', status: '' as '' | TreatStatus, period: '' as '' | Periodicity, next: '' })
  const [touched, setTouched] = useState(false)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const clear = (k: string) => setErrs((e) => ({ ...e, [k]: '' }))
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((s) => ({ ...s, [k]: v })); clear(k) }
  const suggest = (date: string, period: '' | Periodicity) => (period && date ? addMonthsKey(date, PERIOD_MONTHS[period]) : '')
  const changePeriod = (period: '' | Periodicity) => setF((s) => ({ ...s, period, next: touched || !period ? (period ? s.next : '') : suggest(s.date, period) }))
  const changeDate = (date: string) => { setF((s) => ({ ...s, date, next: touched ? s.next : suggest(date, s.period) })); clear('date') }

  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.patient) e.patient = 'Escolha o idoso.'
    if (!f.proId) e.proId = 'Escolha o dentista.'
    if (!f.date) e.date = 'Informe a data.'
    else if (f.date > today) e.date = 'A data não pode ser futura. Para agendar, use a escala da equipe.'
    if (f.procedures.trim().length < 3) e.procedures = 'Descreva os procedimentos realizados.'
    if (!f.status) e.status = 'Escolha a situação do tratamento.'
    if (f.period && !f.next) e.next = 'Informe a data prevista da próxima avaliação.'
    else if (f.next && f.date && f.next <= f.date) e.next = 'A próxima avaliação deve ser depois da data da consulta.'
    setErrs(e)
    if (Object.keys(e).length) return
    if (forceError) return toast.error('Não foi possível salvar a consulta.', 'O que você digitou foi mantido. Tente novamente.')
    const r: OdontoRec = { id: newId('o'), kind: 'consulta', patient: f.patient, date: f.date, proId: f.proId, procedures: f.procedures.trim(), notes: f.notes.trim(), status: f.status as TreatStatus, periodicity: f.period, nextDate: f.next || undefined }
    setOdonto((l) => [...l, r])
    toast.success('Consulta odontológica registrada', `${f.patient} · ${TREAT_LABEL[r.status!]}`)
    nav(`/medicina/odontologia/idoso/${slugOf(f.patient)}`)
  }

  return (
    <>
      <PageHeader title="Consulta odontológica" description="Registre o atendimento e defina o acompanhamento periódico." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Odontologia', to: '/medicina/odontologia' }, { label: 'Nova consulta' }]} />
      <Card pad="lg">
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SearchSelect label="Idoso" required value={f.patient} error={errs.patient} onChange={(v) => set('patient', v)} placeholder="Busque pelo nome" searchPlaceholder="Digite o nome do idoso"
              options={ELDERS.map((n) => ({ value: n, label: n, description: PATIENT_ROOMS[n] ? `${PATIENT_ROOMS[n].room} · ${PATIENT_ROOMS[n].bed}` : undefined }))} />
            <SelectInput label="Dentista" required value={f.proId} error={errs.proId} onChange={(e) => set('proId', e.target.value)} placeholder="Escolha o dentista" options={dentists.map((p) => ({ value: p.id, label: p.name }))} />
            <TextInput label="Data da consulta" type="date" required max={today} value={f.date} error={errs.date} onChange={(e) => changeDate(e.target.value)} />
          </div>
          <Textarea label="Procedimentos realizados" required rows={4} value={f.procedures} error={errs.procedures} onChange={(e) => set('procedures', e.target.value)} />
          <Textarea label="Observações" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
          <ChoiceGroup label="Situação do tratamento" required columns={3} value={f.status} error={errs.status} onChange={(v) => set('status', v as TreatStatus)}
            options={(Object.keys(TREAT_LABEL) as TreatStatus[]).map((s) => ({ value: s, label: TREAT_LABEL[s] }))} />
          <div className="space-y-3 border-t border-line pt-5">
            <SectionTitle level={3} title="Acompanhamento periódico" description="Opcional. Ao escolher a periodicidade, sugerimos a data da próxima avaliação, que você pode ajustar." />
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <SelectInput label="Periodicidade" value={f.period} onChange={(e) => changePeriod(e.target.value as '' | Periodicity)} placeholder="Sem acompanhamento periódico" options={(Object.keys(PERIOD_LABEL) as Periodicity[]).map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />
              <TextInput label="Data prevista da próxima avaliação" type="date" required={!!f.period} min={f.date} value={f.next} error={errs.next} onChange={(e) => { setTouched(true); set('next', e.target.value) }} />
            </div>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => nav(-1)}>Cancelar</Button>
            <Button onClick={submit}>Salvar consulta</Button>
          </div>
        </div>
      </Card>
    </>
  )
}
