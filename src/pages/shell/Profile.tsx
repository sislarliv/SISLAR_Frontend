import { useNavigate } from 'react-router'
import { Check, LogOut, TimerOff, X } from 'lucide-react'
import { useSession } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useA11y } from '@/state/a11y'
import { PERMISSION_GROUPS, PROFILE_LABEL, profilesLabel } from '@/lib/permissions'
import { Avatar, Badge, Card, DemoTag, KeyValue, SectionTitle } from '@/components/ui/display'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/form'
import { Alert, useToast } from '@/components/ui/feedback'
import { PageHeader } from '@/components/ui/nav'
import { cx } from '@/lib/format'

export default function Profile() {
  const { user, staff, can, switchProfile, logout } = useSession()
  const { forceError, setForceError, slow, setSlow } = useDemo()
  const { openPanel } = useA11y()
  const toast = useToast()
  const nav = useNavigate()
  if (!user) return null
  return (
    <>
      <PageHeader title="Meu perfil" description="Seus dados, o que o seu perfil pode fazer e os controles da demonstração." />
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

        <Card>
          <SectionTitle title="Perfis de demonstração" description="Troque de perfil para validar menus, rotas e ações." action={<DemoTag />} />
          <ul className="mt-3 grid grid-cols-1 gap-2">
            {staff.filter((s) => s.demo).map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={s.id === user.id}
                  onClick={() => {
                    switchProfile(s.id)
                    toast.info(`Perfil alterado: ${profilesLabel(s.profiles)}`)
                    nav('/')
                  }}
                  className={cx('flex min-h-[var(--tap)] w-full items-center gap-3 rounded-[var(--r-md)] border px-3 py-2 text-left', s.id === user.id ? 'border-primary bg-primary-soft' : 'border-line hover:border-line-strong')}
                >
                  <Avatar name={s.name} size="sm" />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block font-bold text-ink">{profilesLabel(s.profiles)}</span>
                    <span className="block truncate text-sm text-ink-2">{s.name}</span>
                  </span>
                  {s.id === user.id && <Badge tone="petrol" icon={<Check />}>Atual</Badge>}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-3">Estes perfis são fictícios. As regras definitivas de acesso ainda serão configuradas pela instituição.</p>
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle title="O que este perfil pode fazer" description="Matriz de permissões simulada. As rotas, os menus e os botões do sistema seguem esta lista." />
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

        <Card className="lg:col-span-2">
          <SectionTitle title="Controles da demonstração" description="Para validar estados que, em produção, dependem do servidor." action={<DemoTag />} />
          <div className="mt-3 grid grid-cols-1 gap-x-8 divide-y divide-line md:grid-cols-2 md:divide-y-0">
            <Switch checked={forceError} onChange={setForceError} label="Simular falha de carregamento" description="As telas passam a mostrar o estado de erro com “Tentar novamente” e os salvamentos falham." />
            <Switch checked={slow} onChange={setSlow} label="Simular conexão lenta" description="Alonga o tempo dos carregamentos para ver os esqueletos de tela." />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" leftIcon={<TimerOff className="size-5" />} onClick={() => logout('expirada')}>Simular sessão expirada</Button>
            <Button variant="secondary" to="/acesso-negado">Ver tela de acesso negado</Button>
          </div>
          <Alert tone="info" title="Os dados não são gravados" className="mt-4">Os registros criados nesta demonstração ficam apenas na memória do navegador e voltam ao estado inicial ao recarregar a página.</Alert>
        </Card>
      </div>
    </>
  )
}
