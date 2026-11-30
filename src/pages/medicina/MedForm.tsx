import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Alert, Button, Card, Checkbox, NoPermission, PageHeader, SectionTitle, SelectInput, TextInput, useToast } from '@/components/ui'
import { BOND_LABEL, DAY_ORDER, SPECIALTIES, newId, tMin, type Band, type Bond, type MedPro } from '@/data/medicina'
import { WEEKDAYS_LONG } from '@/pages/agenda/shared'
import { useMed } from './shared'
import { useCanManage } from './MedLista'
import { useDemo } from '@/state/demo'

type Hours = Record<number, { on: boolean; from: string; to: string }>
const blank = (): Hours => Object.fromEntries(DAY_ORDER.map((d) => [d, { on: false, from: '08:00', to: '12:00' }]))

export default function MedForm() {
  const { id } = useParams()
  const { pros, setPros } = useMed()
  const manage = useCanManage()
  const toast = useToast()
  const { forceError } = useDemo()
  const nav = useNavigate()
  const current = pros.find((p) => p.id === id)
  const [f, setF] = useState(() => ({
    name: current?.name ?? '', specialty: current?.specialty ?? '', registry: current?.registry ?? '', bond: (current?.bond ?? '') as Bond | '', active: current ? (current.active ? 'ativo' : 'inativo') : 'ativo', phone: current?.phone ?? '', email: current?.email ?? '',
  }))
  const [hours, setHours] = useState<Hours>(() => {
    const h = blank()
    current?.availability.forEach((b) => (h[b.day] = { on: true, from: b.from, to: b.to }))
    return h
  })
  const [errs, setErrs] = useState<Record<string, string>>({})
  if (id && !current) return <Alert tone="warn" title="Profissional não encontrado">Esse cadastro não existe. <Button to="/medicina" variant="secondary">Voltar para a lista</Button></Alert>
  if (!manage) return <NoPermission what="o cadastro de profissionais" />

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((s) => ({ ...s, [k]: v })); setErrs((e) => ({ ...e, [k]: '' })) }
  const setDay = (d: number, patch: Partial<Hours[number]>) => { setHours((h) => ({ ...h, [d]: { ...h[d], ...patch } })); setErrs((e) => ({ ...e, hours: '' })) }

  const submit = () => {
    const e: Record<string, string> = {}
    if (f.name.trim().length < 3) e.name = 'Informe o nome completo.'
    if (!f.specialty) e.specialty = 'Escolha a especialidade.'
    if (!f.bond) e.bond = 'Escolha o vínculo.'
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Informe um e-mail válido.'
    if (f.phone && f.phone.replace(/\D/g, '').length < 10) e.phone = 'Informe o telefone com DDD.'
    const bad = DAY_ORDER.filter((d) => hours[d].on && (!hours[d].from || !hours[d].to || tMin(hours[d].to) <= tMin(hours[d].from)))
    if (bad.length) e.hours = 'Em cada dia marcado, o horário final deve ser depois do inicial.'
    setErrs(e)
    if (Object.keys(e).length) return toast.error('Revise os campos destacados.')
    if (forceError) return toast.error('Não foi possível salvar o profissional.', 'O que você digitou foi mantido. Tente novamente.')
    const availability: Band[] = DAY_ORDER.filter((d) => hours[d].on).map((day) => ({ day, from: hours[day].from, to: hours[day].to }))
    const pro: MedPro = { id: current?.id ?? newId('m'), name: f.name.trim(), specialty: f.specialty, registry: f.registry.trim(), bond: f.bond as Bond, active: f.active === 'ativo', phone: f.phone.trim(), email: f.email.trim(), availability }
    setPros((l) => (current ? l.map((p) => (p.id === pro.id ? pro : p)) : [...l, pro]))
    toast.success(current ? 'Cadastro atualizado.' : 'Profissional cadastrado.', pro.name)
    nav('/medicina')
  }

  return (
    <>
      <PageHeader title={current ? current.name : 'Novo profissional'} description="Dados do profissional e disponibilidade informada por ele." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Medicina e odontologia', to: '/medicina' }, { label: current ? 'Editar' : 'Novo profissional' }]} />
      <div className="mx-auto w-full max-w-3xl space-y-5">
        <Card>
          <SectionTitle title="Dados do profissional" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><TextInput label="Nome" required value={f.name} error={errs.name} onChange={(e) => set('name', e.target.value)} /></div>
            <SelectInput label="Especialidade" required value={f.specialty} error={errs.specialty} onChange={(e) => set('specialty', e.target.value)} placeholder="Escolha" options={SPECIALTIES.map((s) => ({ value: s.label, label: s.label }))} />
            <TextInput label="Registro profissional" value={f.registry} onChange={(e) => set('registry', e.target.value)} hint="CRM ou CRO. Opcional." placeholder="CRM 000000-UF" />
            <SelectInput label="Vínculo" required value={f.bond} error={errs.bond} onChange={(e) => set('bond', e.target.value as Bond)} placeholder="Escolha" options={(Object.keys(BOND_LABEL) as Bond[]).map((b) => ({ value: b, label: BOND_LABEL[b] }))} />
            <SelectInput label="Status" required value={f.active} onChange={(e) => set('active', e.target.value)} options={[{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }]} />
            <TextInput label="Telefone" type="tel" value={f.phone} error={errs.phone} onChange={(e) => set('phone', e.target.value)} placeholder="(11) 90000-0000" />
            <TextInput label="E-mail" type="email" value={f.email} error={errs.email} onChange={(e) => set('email', e.target.value)} />
          </div>
        </Card>

        <Card>
          <SectionTitle title="Disponibilidade" description="Marque os dias e preencha as faixas de horário. A escala é montada manualmente; não há recorrência automática." />
          <ul className="mt-3 divide-y divide-line">
            {DAY_ORDER.map((d) => (
              <li key={d} className="grid items-center gap-x-4 sm:grid-cols-[200px_1fr]">
                <Checkbox label={WEEKDAYS_LONG[(d + 6) % 7]} checked={hours[d].on} onChange={(v) => setDay(d, { on: v })} />
                {hours[d].on ? (
                  <div className="grid grid-cols-2 gap-3 pb-3 sm:pb-0">
                    <TextInput label="Das" type="time" step={300} value={hours[d].from} onChange={(e) => setDay(d, { from: e.target.value })} />
                    <TextInput label="Até" type="time" step={300} value={hours[d].to} onChange={(e) => setDay(d, { to: e.target.value })} />
                  </div>
                ) : (
                  <p className="pb-3 text-sm text-ink-3 sm:pb-0">Indisponível</p>
                )}
              </li>
            ))}
          </ul>
          {errs.hours && <p role="alert" className="mt-2 text-sm font-semibold text-danger-ink">{errs.hours}</p>}
        </Card>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" to="/medicina">Cancelar</Button>
          <Button onClick={submit}>{current ? 'Salvar alterações' : 'Cadastrar profissional'}</Button>
        </div>
      </div>
    </>
  )
}
