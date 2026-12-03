import { Check, LogOut, X } from 'lucide-react'
import { useSession } from '@/state/session'
import { useA11y } from '@/state/a11y'
import { PERMISSION_GROUPS, PROFILE_LABEL } from '@/lib/permissions'
import { Avatar, Badge, Card, KeyValue, SectionTitle } from '@/components/ui/display'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/nav'

export default function Profile() {
  const { user, can, logout } = useSession()
  const { openPanel } = useA11y()
  if (!user) return null
  return (
    <>
      <PageHeader title="Meu perfil" description="Seus dados e o que o seu perfil pode fazer." />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="flex items-center gap-4">
            <Avatar name={user.name} size="lg" />
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold text-ink">{user.name}</h2>
              <p className="text-ink-2">{user.roleLabel}</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">{user.profiles.map((p) => <Badge key={p} tone="petrol">{PROFILE_LABEL[p]}</Badge>)}</div>
            </div>
          </div>
          <div className="mt-5">
            <KeyValue items={[{ label: 'Setor', value: user.sector }, { label: 'E-mail', value: user.email }, { label: 'Registro profissional', value: user.council ?? 'Não se aplica' }]} />
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => openPanel('a11y')}>Acessibilidade</Button>
            <Button variant="danger" leftIcon={<LogOut className="size-5" />} onClick={() => logout('manual')}>Sair do SISLAR</Button>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle title="O que este perfil pode fazer" description="Permissões do seu usuário, conforme a API. As rotas, os menus e os botões do sistema seguem esta lista." />
          <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
            {PERMISSION_GROUPS.map((g) => (
              <section key={g.title} aria-label={g.title}>
                <h3 className="mb-2 font-display font-bold text-ink">{g.title}</h3>
                <ul className="space-y-1.5">
                  {g.items.map((i) => {
                    const ok = can(i.perm)
                    return (
                      <li key={i.perm} className="flex items-start gap-2.5 text-base">
                        {ok ? <Check className="mt-0.5 size-5 shrink-0 text-ok-ink" aria-hidden /> : <X className="mt-0.5 size-5 shrink-0 text-ink-3" aria-hidden />}
                        <span className={ok ? 'text-ink' : 'text-ink-3'}>
                          {i.label}
                          <span className="sr-only">{ok ? ': permitido' : ': não permitido'}</span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        </Card>

      </div>
    </>
  )
}
