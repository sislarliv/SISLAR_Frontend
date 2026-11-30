import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Alert, Button, Card, Checkbox, NoPermission, PageHeader, SectionTitle, SelectInput, TextInput, useToast } from '@/components/ui'
import { KIND_LABEL, newMemberId, type Member } from '@/data/equipe'
import { DAY_ORDER, tMin, type Band } from '@/data/medicina'
import { WEEKDAYS_LONG } from '@/pages/agenda/shared'
import { useCanManage } from '@/pages/medicina/MedLista'
import { useEquipe } from './shared'
import { useDemo } from '@/state/demo'

type Hours = Record<number, { on: boolean; from: string; to: string }>
const blank = (): Hours => Object.fromEntries(DAY_ORDER.map((d) => [d, { on: false, from: '09:00', to: '12:00' }]))

export default function VoluntarioForm() {
  const { id } = useParams()
  const { members, setMembers } = useEquipe()
  const manage = useCanManage()
  const toast = useToast()
  const { forceError } = useDemo()
  const nav = useNavigate()
  const current = members.find((m) => m.id === id && m.kind !== 'funcionario')
  const [f, setF] = useState({ name: current?.name ?? '', kind: current?.kind ?? '', role: current?.role ?? '', area: current?.area ?? '', active: current ? (current.active ? 'ativo' : 'inativo') : 'ativo', phone: current?.phone ?? '', email: current?.email ?? '' })
  const [hours, setHours] = useState<Hours>(() => { const h = blank(); current?.availability.forEach((b) => (h[b.day] = { on: true, from: b.from, to: b.to })); return h })
  const [errs, setErrs] = useState<Record<string, string>>({})
  if (id && !current) return <Alert tone="warn" title="Cadastro não encontrado">Esse cadastro não existe. <Button to="/equipe/voluntarios" variant="secondary">Voltar para a lista</Button></Alert>
  if (!manage) return <NoPermission what="o cadastro de voluntários" />

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((s) => ({ ...s, [k]: v })); setErrs((e) => ({ ...e, [k]: '' })) }
  const setDay = (d: number, patch: Partial<Hours[number]>) => { setHours((h) => ({ ...h, [d]: { ...h[d], ...patch } })); setErrs((e) => ({ ...e, hours: '' })) }
  const submit = () => {
    const e: Record<string, string> = {}
    if (f.name.trim().split(/\s+/).length < 2) e.name = 'Informe o nome completo.'
    if (!f.kind) e.kind = 'Escolha o vínculo.'
    if (f.area.trim().length < 2) e.area = 'Informe a área de atuação.'
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Informe um e-mail válido.'
    if (f.phone && f.phone.replace(/\D/g, '').length < 10) e.phone = 'Informe o telefone com DDD.'
    if (DAY_ORDER.some((d) => hours[d].on && (!hours[d].from || !hours[d].to || tMin(hours[d].to) <= tMin(hours[d].from)))) e.hours = 'Em cada dia marcado, o horário final deve ser depois do inicial.'
    setErrs(e)
    if (Object.keys(e).length) return toast.error('Revise os campos destacados.')
    if (forceError) return toast.error('Não foi possível salvar o cadastro.', 'O que você digitou foi mantido. Tente novamente.')
    const availability: Band[] = DAY_ORDER.filter((d) => hours[d].on).map((day) => ({ day, from: hours[day].from, to: hours[day].to }))
    const first = availability[0]
    const shift = !first ? current?.shift ?? 'manha' : tMin(first.from) >= 18 * 60 ? 'noite' : tMin(first.from) >= 12 * 60 ? 'tarde' : 'manha'
    const m: Member = { id: current?.id ?? newMemberId('v'), kind: f.kind as 'voluntario' | 'externo', name: f.name.trim(), role: f.role.trim(), area: f.area.trim(), active: f.active === 'ativo', phone: f.phone.trim(), email: f.email.trim(), notes: current?.notes ?? '', shift, availability }
    setMembers((l) => (current ? l.map((x) => (x.id === m.id ? m : x)) : [...l, m]))
    toast.success(current ? 'Cadastro atualizado.' : 'Cadastro realizado.', m.name)
    nav(m.kind === 'externo' ? '/equipe/externos' : '/equipe/voluntarios')
  }

  return (
    <>
      <PageHeader title={current ? current.name : 'Novo voluntário ou colaborador externo'} description="Dados de contato e disponibilidade informada por ele." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Equipe', to: '/equipe' }, { label: 'Voluntários', to: '/equipe/voluntarios' }, { label: current ? 'Editar' : 'Novo cadastro' }]} />
      <div className="max-w-3xl space-y-5">
        <Card>
          <SectionTitle title="Dados do cadastro" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><TextInput label="Nome completo" required value={f.name} error={errs.name} onChange={(e) => set('name', e.target.value)} /></div>
            <SelectInput label="Vínculo" required value={f.kind} error={errs.kind} onChange={(e) => set('kind', e.target.value as 'voluntario' | 'externo')} placeholder="Escolha" options={(['voluntario', 'externo'] as const).map((k) => ({ value: k, label: KIND_LABEL[k] }))} />
            <SelectInput label="Status" required value={f.active} onChange={(e) => set('active', e.target.value)} options={[{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }]} />
            <TextInput label="Área de atuação" required value={f.area} error={errs.area} onChange={(e) => set('area', e.target.value)} placeholder="Ex.: Cuidados pessoais" />
            <TextInput label="Ocupação" value={f.role} onChange={(e) => set('role', e.target.value)} hint="Opcional. Ex.: cabeleireira." />
            <TextInput label="Telefone" type="tel" value={f.phone} error={errs.phone} onChange={(e) => set('phone', e.target.value)} placeholder="(11) 90000-0000" />
            <TextInput label="E-mail" type="email" value={f.email} error={errs.email} onChange={(e) => set('email', e.target.value)} />
          </div>
        </Card>
        <Card>
          <SectionTitle title="Disponibilidade" description="Marque os dias e preencha as faixas de horário informadas." />
          <ul className="mt-3 divide-y divide-line">
            {DAY_ORDER.map((d) => (
              <li key={d} className="grid items-center gap-x-4 sm:grid-cols-[200px_1fr]">
                <Checkbox label={WEEKDAYS_LONG[(d + 6) % 7]} checked={hours[d].on} onChange={(v) => setDay(d, { on: v })} />
                {hours[d].on ? (
                  <div className="grid grid-cols-2 gap-3 pb-3 sm:pb-0">
                    <TextInput label="Das" type="time" step={300} value={hours[d].from} onChange={(e) => setDay(d, { from: e.target.value })} />
                    <TextInput label="Até" type="time" step={300} value={hours[d].to} onChange={(e) => setDay(d, { to: e.target.value })} />
                  </div>
                ) : <p className="pb-3 text-sm text-ink-3 sm:pb-0">Indisponível</p>}
              </li>
            ))}
          </ul>
          {errs.hours && <p role="alert" className="mt-2 text-sm font-semibold text-danger-ink">{errs.hours}</p>}
        </Card>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" to="/equipe/voluntarios">Cancelar</Button>
          <Button onClick={submit}>{current ? 'Salvar alterações' : 'Cadastrar'}</Button>
        </div>
      </div>
    </>
  )
}
