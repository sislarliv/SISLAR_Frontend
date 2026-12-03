import { useMemo, useState } from 'react'
import { Check, Plus, Search, ShieldCheck, UserCog } from 'lucide-react'
import { useSession } from '@/state/session'
import { MATRIX, PROFILE_DESCRIPTION, PROFILE_LABEL, hasPermission, profilesLabel } from '@/lib/permissions'
import { MODULE_NAV } from '@/components/layout/nav-items'
import type { ProfileId, Staff } from '@/lib/types'
import { Avatar, Badge, Card } from '@/components/ui/display'
import { Button } from '@/components/ui/button'
import { Checkbox, TextInput } from '@/components/ui/form'
import { Alert, EmptyState, useToast } from '@/components/ui/feedback'
import { Sheet } from '@/components/ui/overlay'
import { PageHeader } from '@/components/ui/nav'
import { cx } from '@/lib/format'

const ALL_ROLES = Object.keys(PROFILE_LABEL) as ProfileId[]

function accessPreview(roles: ProfileId[]) {
  const mods = MODULE_NAV.filter((m) => m.perm && hasPermission(roles, m.perm)).map((m) => m.label)
  const areas = [
    hasPermission(roles, 'prontuario.view') && 'Prontuários',
    hasPermission(roles, 'pae.view') && 'PAE',
    hasPermission(roles, 'pop.view') && 'POP',
    hasPermission(roles, 'usuarios.manage') && 'Usuários e funções',
  ].filter(Boolean) as string[]
  return { areas, mods }
}

function RoleEditor({ initial, onSave, onCancel, extra, saveLabel, lockAdmin }: { initial: ProfileId[]; onSave: (r: ProfileId[]) => void; onCancel: () => void; extra?: React.ReactNode; saveLabel: string; lockAdmin?: boolean }) {
  const [roles, setRoles] = useState<ProfileId[]>(initial)
  const toggle = (r: ProfileId) => setRoles((cur) => (cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r]))
  const prev = accessPreview(roles)
  return (
    <div className="space-y-5">
      {extra}
      <fieldset>
        <legend className="mb-2 font-display text-base font-bold text-ink">Funções do usuário</legend>
        <p className="mb-3 text-sm text-ink-2">Escolha uma ou mais. O acesso final é a soma de todas as funções marcadas.</p>
        <div className="grid grid-cols-1 gap-2">
          {ALL_ROLES.map((r) => {
            const on = roles.includes(r)
            const locked = lockAdmin && r === 'admin'
            return (
              <div key={r} className={cx('rounded-[var(--r-md)] border-2 p-3 transition', on ? 'border-primary bg-primary-soft' : 'border-line bg-surface')}>
                <Checkbox
                  checked={on}
                  onChange={() => !locked && toggle(r)}
                  label={<span className="font-bold">{PROFILE_LABEL[r]}{locked && <span className="ml-2 text-xs font-semibold text-ink-3">(não pode ser removida de si mesmo)</span>}</span>}
                  description={PROFILE_DESCRIPTION[r]}
                />
              </div>
            )
          })}
        </div>
      </fieldset>
      <div className="rounded-[var(--r-md)] bg-surface-2 p-4" aria-live="polite">
        <p className="mb-2 flex items-center gap-2 font-display font-bold text-ink"><ShieldCheck className="size-5 text-primary" aria-hidden /> Acesso resultante</p>
        {roles.length === 0 ? (
          <p className="text-sm text-danger-ink">Marque ao menos uma função.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">{prev.areas.length ? prev.areas.map((a) => <Badge key={a} tone="petrol">{a}</Badge>) : <span className="text-sm text-ink-2">Nenhuma área assistencial.</span>}</div>
            {prev.mods.length > 0 && <p className="mt-2 text-sm text-ink-2">Também enxerga: {prev.mods.join(', ')}.</p>}
          </>
        )}
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button disabled={roles.length === 0} leftIcon={<Check className="size-5" />} onClick={() => onSave(roles)}>{saveLabel}</Button>
      </div>
    </div>
  )
}

export default function Users() {
  const { user, staff, setStaffProfiles, addStaff } = useSession()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [edit, setEdit] = useState<Staff | null>(null)
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', sector: '', password: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})

  const list = useMemo(() => {
    const n = q.trim().toLowerCase()
    return staff.filter((s) => !n || `${s.name} ${s.email} ${s.sector} ${s.roleLabel}`.toLowerCase().includes(n))
  }, [staff, q])

  const submitNew = async (roles: ProfileId[]) => {
    const e: Record<string, string> = {}
    if (form.name.trim().length < 3) e.name = 'Informe o nome completo.'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = 'Informe um e-mail válido.'
    if (!form.sector.trim()) e.sector = 'Informe o setor.'
    if (form.password.length < 8) e.password = 'A senha inicial precisa de ao menos 8 caracteres.'
    if (roles.length === 0) e.roles = 'Escolha ao menos uma função.'
    setErrs(e)
    if (Object.keys(e).length) return
    const r = await addStaff({ name: form.name.trim(), email: form.email.trim().toLowerCase(), sector: form.sector.trim(), roleLabel: profilesLabel(roles), profiles: roles, password: form.password })
    if (!r.ok) return toast.error('Não foi possível cadastrar', r.error)
    toast.success('Usuário cadastrado', `${r.staff.name} recebeu: ${profilesLabel(roles)}.`)
    setCreating(false)
    setForm({ name: '', email: '', sector: '', password: '' })
  }

  return (
    <>
      <PageHeader
        eyebrow="Administração"
        title="Usuários e funções"
        description="Cadastre pessoas e defina uma ou mais funções para cada uma. Quem acumula funções enxerga a soma do que cada função permite."
        actions={<Button leftIcon={<Plus className="size-5" />} onClick={() => setCreating(true)}>Novo usuário</Button>}
      />

      <div className="mb-4 max-w-xl">
        <TextInput label="Buscar usuário" type="search" icon={<Search className="size-5" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, e-mail ou setor" />
      </div>

      {list.length === 0 ? (
        <EmptyState title="Nenhum usuário encontrado" description="Tente outro nome, e-mail ou setor." />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((s) => (
            <li key={s.id} className="min-w-0">
              <Card className="lift flex h-full flex-col gap-4">
                <div className="flex items-center gap-3">
                  <Avatar name={s.name} size="lg" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold text-ink">{s.name}{s.id === user?.id && <span className="ml-2 text-xs font-bold text-primary">(você)</span>}</p>
                    <p className="truncate text-sm text-ink-2">{s.roleLabel} · {s.sector}</p>
                    <p className="truncate text-sm text-ink-3">{s.email}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {s.profiles.map((p) => <Badge key={p} tone={p === 'admin' ? 'orange' : 'petrol'}>{PROFILE_LABEL[p]}</Badge>)}
                  {s.profiles.length > 1 && <Badge tone="teal">{s.profiles.length} funções</Badge>}
                </div>
                <Button variant="secondary" size="sm" className="mt-auto" leftIcon={<UserCog className="size-5" />} onClick={() => setEdit(s)}>Gerenciar funções</Button>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!edit} onClose={() => setEdit(null)} variant="drawer" title="Gerenciar funções" description={edit?.name}>
        {edit && (
          <RoleEditor
            key={edit.id}
            initial={edit.profiles}
            lockAdmin={edit.id === user?.id}
            saveLabel="Salvar funções"
            onCancel={() => setEdit(null)}
            onSave={async (r) => {
              const res = await setStaffProfiles(edit.id, r)
              if (!res.ok) return toast.error('Não foi possível salvar', res.error)
              toast.success('Funções atualizadas', `${edit.name}: ${profilesLabel(r)}.`)
              setEdit(null)
            }}
          />
        )}
      </Sheet>

      <Sheet open={creating} onClose={() => setCreating(false)} variant="drawer" title="Novo usuário" description="Informe os dados e as funções iniciais.">
        <RoleEditor
          initial={[]}
          saveLabel="Cadastrar usuário"
          onCancel={() => setCreating(false)}
          onSave={submitNew}
          extra={
            <div className="space-y-4">
              <TextInput label="Nome completo" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errs.name} />
              <TextInput label="E-mail institucional" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errs.email} />
              <TextInput label="Setor" required value={form.sector} onChange={(e) => setForm({ ...form, sector: e.target.value })} error={errs.sector} />
              <TextInput label="Senha inicial" type="password" required autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} error={errs.password} hint="A pessoa pode trocá-la depois em Meu perfil." />
              {errs.roles && <Alert tone="danger" title="Funções">{errs.roles}</Alert>}
            </div>
          }
        />
      </Sheet>
    </>
  )
}
