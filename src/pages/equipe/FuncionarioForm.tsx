import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Alert, Button, Card, NoPermission, PageHeader, SearchSelect, SectionTitle, SelectInput, Textarea, TextInput, useToast } from '@/components/ui'
import { SECTORS, newMemberId, type Member } from '@/data/equipe'
import { STAFF } from '@/data/staff'
import { useCanManage } from '@/pages/medicina/MedLista'
import { useEquipe } from './shared'
import { useDemo } from '@/state/demo'

export default function FuncionarioForm() {
  const { id } = useParams()
  const { members, setMembers } = useEquipe()
  const manage = useCanManage()
  const toast = useToast()
  const { forceError } = useDemo()
  const nav = useNavigate()
  const current = members.find((m) => m.id === id && m.kind === 'funcionario')
  const [f, setF] = useState({ name: current?.name ?? '', role: current?.role ?? '', area: current?.area ?? '', active: current ? (current.active ? 'ativo' : 'inativo') : 'ativo', phone: current?.phone ?? '', email: current?.email ?? '', notes: current?.notes ?? '', userId: current?.userId ?? '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  if (id && !current) return <Alert tone="warn" title="Funcionário não encontrado">Esse cadastro não existe. <Button to="/equipe" variant="secondary">Voltar para a lista</Button></Alert>
  if (!manage) return <NoPermission what="o cadastro de funcionários" />

  const taken = new Set(members.filter((m) => m.userId && m.id !== current?.id).map((m) => m.userId))
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((s) => ({ ...s, [k]: v })); setErrs((e) => ({ ...e, [k]: '' })) }
  const submit = () => {
    const e: Record<string, string> = {}
    if (f.name.trim().split(/\s+/).length < 2) e.name = 'Informe o nome completo.'
    if (f.role.trim().length < 2) e.role = 'Informe o cargo.'
    if (!f.area) e.area = 'Escolha o setor.'
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = 'Informe um e-mail válido.'
    if (f.phone && f.phone.replace(/\D/g, '').length < 10) e.phone = 'Informe o telefone com DDD.'
    setErrs(e)
    if (Object.keys(e).length) return toast.error('Revise os campos destacados.')
    if (forceError) return toast.error('Não foi possível salvar o funcionário.', 'O que você digitou foi mantido. Tente novamente.')
    const m: Member = { id: current?.id ?? newMemberId('f'), kind: 'funcionario', name: f.name.trim(), role: f.role.trim(), area: f.area, active: f.active === 'ativo', phone: f.phone.trim(), email: f.email.trim(), notes: f.notes.trim(), shift: current?.shift ?? 'manha', userId: f.userId || undefined, availability: [] }
    setMembers((l) => (current ? l.map((x) => (x.id === m.id ? m : x)) : [...l, m]))
    toast.success(current ? 'Cadastro atualizado.' : 'Funcionário cadastrado.', m.name)
    nav('/equipe')
  }

  return (
    <>
      <PageHeader title={current ? current.name : 'Novo funcionário'} description="Dados do funcionário e vínculo opcional com um usuário do sistema." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Equipe', to: '/equipe' }, { label: current ? 'Editar' : 'Novo funcionário' }]} />
      <div className="max-w-3xl space-y-5">
        <Card>
          <SectionTitle title="Dados do funcionário" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><TextInput label="Nome completo" required value={f.name} error={errs.name} onChange={(e) => set('name', e.target.value)} /></div>
            <TextInput label="Cargo" required value={f.role} error={errs.role} onChange={(e) => set('role', e.target.value)} placeholder="Ex.: Enfermeiro" />
            <SelectInput label="Setor" required value={f.area} error={errs.area} onChange={(e) => set('area', e.target.value)} placeholder="Escolha" options={SECTORS.map((s) => ({ value: s, label: s }))} />
            <SelectInput label="Status" required value={f.active} onChange={(e) => set('active', e.target.value)} options={[{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }]} />
            <TextInput label="Telefone" type="tel" value={f.phone} error={errs.phone} onChange={(e) => set('phone', e.target.value)} placeholder="(11) 90000-0000" />
            <div className="sm:col-span-2"><TextInput label="E-mail" type="email" value={f.email} error={errs.email} onChange={(e) => set('email', e.target.value)} /></div>
            <div className="sm:col-span-2"><Textarea label="Observações" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} /></div>
          </div>
        </Card>
        <Card>
          <SectionTitle title="Acesso ao sistema" description="Opcional. Vincule este funcionário a um usuário já criado em Usuários." />
          <div className="mt-4 max-w-md">
            <SearchSelect label="Vincular a usuário do sistema" value={f.userId} onChange={(v) => set('userId', v)} placeholder="Sem vínculo" searchPlaceholder="Digite o nome do usuário"
              options={[{ value: '', label: 'Sem vínculo' }, ...STAFF.filter((s) => !taken.has(s.id)).map((s) => ({ value: s.id, label: s.name, description: s.roleLabel }))]} />
          </div>
        </Card>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" to="/equipe">Cancelar</Button>
          <Button onClick={submit}>{current ? 'Salvar alterações' : 'Cadastrar funcionário'}</Button>
        </div>
      </div>
    </>
  )
}
