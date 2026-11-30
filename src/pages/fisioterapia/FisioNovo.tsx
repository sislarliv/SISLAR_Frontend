import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Badge, Button, Card, Checkbox, NoPermission, PageHeader, SearchSelect, SectionTitle, SelectInput, TextInput, Textarea, useToast } from '@/components/ui'
import { PATIENT_NAMES, PATIENT_ROOMS, dateKey } from '@/data/agenda'
import { LEVEL_LABEL, PHYSIOS, WEEKDAY_SHORT, newId, type PhysioActivity, type PhysioPlan } from '@/data/fisioterapia'
import { useCan, useUser } from '@/state/session'
import ActivityModal from './ActivityModal'
import { useFisio } from './shared'

const ORDER = [1, 2, 3, 4, 5, 6, 0]

export default function FisioNovo() {
  const can = useCan()
  const user = useUser()
  const toast = useToast()
  const nav = useNavigate()
  const { setPlans } = useFisio()
  const [f, setF] = useState({ patient: '', goal: '', start: dateKey(new Date()), end: '', days: [] as number[], perWeek: '', pro: PHYSIOS.includes(user.name) ? user.name : PHYSIOS[0], notes: '' })
  const [acts, setActs] = useState<PhysioActivity[]>([])
  const [modal, setModal] = useState<PhysioActivity | 'new' | null>(null)
  const [errs, setErrs] = useState<Record<string, string>>({})
  if (!can('plano.create')) return <NoPermission what="a criação de planos de fisioterapia" />

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => {
    setF((s) => ({ ...s, [k]: v }))
    setErrs((e) => ({ ...e, [k]: '' }))
  }
  const toggleDay = (d: number, on: boolean) => set('days', on ? [...f.days, d] : f.days.filter((x) => x !== d))
  const saveAct = (a: PhysioActivity) => {
    setActs((l) => (l.some((x) => x.id === a.id) ? l.map((x) => (x.id === a.id ? a : x)) : [...l, a]))
    setModal(null)
  }

  const submit = () => {
    const e: Record<string, string> = {}
    if (!f.patient) e.patient = 'Escolha o idoso.'
    if (f.goal.trim().length < 5) e.goal = 'Descreva o objetivo do tratamento.'
    if (!f.start) e.start = 'Informe a data de início.'
    if (!f.end) e.end = 'Informe a data de fim.'
    else if (f.start && f.end < f.start) e.end = 'A data de fim deve ser igual ou posterior ao início.'
    if (f.days.length === 0) e.days = 'Escolha ao menos um dia da semana.'
    const n = Number(f.perWeek)
    if (!f.perWeek) e.perWeek = 'Informe quantas vezes por semana.'
    else if (f.days.length && n > f.days.length) e.perWeek = 'Não pode ser maior que a quantidade de dias escolhidos.'
    setErrs(e)
    if (Object.values(e).some(Boolean)) {
      toast.error('Revise os campos destacados.')
      return
    }
    const plan: PhysioPlan = { id: newId('fp'), patient: f.patient, goal: f.goal.trim(), start: f.start, end: f.end, days: f.days, perWeek: n, pro: f.pro, notes: f.notes.trim(), closed: false, activities: acts, records: [], evolutions: [] }
    setPlans((l) => [plan, ...l])
    toast.success(`Plano de ${f.patient} criado.`)
    nav(`/fisioterapia/${plan.id}`)
  }

  return (
    <>
      <PageHeader title="Novo plano de tratamento" description="Preencha os dados do plano e liste as atividades previstas." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Fisioterapia', to: '/fisioterapia' }, { label: 'Novo plano' }]} />
      <div className="mx-auto w-full max-w-3xl space-y-5">
        <Card>
          <SectionTitle title="Dados do plano" />
          <div className="mt-4 space-y-4">
            <SearchSelect label="Idoso" required options={PATIENT_NAMES.map((n) => ({ value: n, label: n, description: `${PATIENT_ROOMS[n].room} · ${PATIENT_ROOMS[n].bed}` }))} value={f.patient} onChange={(v) => set('patient', v)} placeholder="Busque pelo nome" error={errs.patient} />
            <Textarea label="Objetivo" required rows={3} value={f.goal} error={errs.goal} onChange={(e) => set('goal', e.target.value)} placeholder="Ex.: melhorar equilíbrio e marcha" />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label="Início" type="date" required value={f.start} error={errs.start} onChange={(e) => set('start', e.target.value)} />
              <TextInput label="Fim" type="date" required value={f.end} min={f.start} error={errs.end} onChange={(e) => set('end', e.target.value)} />
            </div>
            <fieldset>
              <legend className="font-semibold text-ink">Dias da semana <span className="text-sm font-semibold text-danger-ink">Obrigatório</span></legend>
              <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-4">
                {ORDER.map((d) => <Checkbox key={d} label={WEEKDAY_SHORT[d]} checked={f.days.includes(d)} onChange={(v) => toggleDay(d, v)} />)}
              </div>
              {errs.days && <p role="alert" className="text-sm font-semibold text-danger-ink">{errs.days}</p>}
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectInput label="Vezes por semana" required value={f.perWeek} error={errs.perWeek} onChange={(e) => set('perWeek', e.target.value)} placeholder="Escolha" options={[1, 2, 3, 4, 5, 6, 7].map((n) => ({ value: String(n), label: `${n}x por semana` }))} />
              <SelectInput label="Fisioterapeuta responsável" required value={f.pro} onChange={(e) => set('pro', e.target.value)} options={PHYSIOS.map((n) => ({ value: n, label: n }))} />
            </div>
            <Textarea label="Observações" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
          </div>
        </Card>

        <Card>
          <SectionTitle title="Atividades do plano" description="Você também pode adicionar atividades depois, no detalhe do plano." action={<Button variant="secondary" leftIcon={<Plus className="size-5" />} onClick={() => setModal('new')}>Adicionar atividade</Button>} />
          {acts.length === 0 ? (
            <p className="mt-4 rounded-[var(--r-md)] border-2 border-dashed border-line p-5 text-center text-ink-3">Nenhuma atividade adicionada ainda.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {acts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{a.description}</p>
                    <p className="text-sm text-ink-3">{a.frequency} · {a.minutes} min</p>
                  </div>
                  <Badge tone="teal">{LEVEL_LABEL[a.level]}</Badge>
                  <Button variant="ghost" leftIcon={<Pencil className="size-5" />} onClick={() => setModal(a)}>Editar</Button>
                  <Button variant="ghost" leftIcon={<Trash2 className="size-5" />} onClick={() => setActs((l) => l.filter((x) => x.id !== a.id))}>Remover</Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" to="/fisioterapia">Cancelar</Button>
          <Button onClick={submit}>Salvar plano</Button>
        </div>
      </div>
      <ActivityModal open={modal !== null} initial={modal === 'new' ? null : modal} onSave={saveAct} onClose={() => setModal(null)} />
    </>
  )
}
