import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { Accessibility, ArrowRight, CircleCheck, ChevronRight, Eye, EyeOff, Hand, HeartHandshake, Lock, Mail, ShieldCheck, Users } from 'lucide-react'
import { useSession } from '@/state/session'
import { useA11y } from '@/state/a11y'
import { profilesLabel } from '@/lib/permissions'
import { Brand } from '@/components/layout/Logo'
import { Alert } from '@/components/ui/feedback'
import { Button } from '@/components/ui/button'
import { Sheet } from '@/components/ui/overlay'
import { Avatar, DemoTag } from '@/components/ui/display'

function LoginField({ label, icon, error, ok, trailing, ...rest }: { label: string; icon: ReactNode; error?: string; ok?: boolean; trailing?: ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-base font-bold text-ink">{label}</label>
      <div className={'group relative flex items-center rounded-[var(--r-lg)] border-2 bg-surface transition-all duration-200 focus-within:-translate-y-px focus-within:border-primary focus-within:shadow-[0_0_0_4px_rgb(37_99_235/0.18)] ' + (error ? 'border-danger' : ok ? 'border-success' : 'border-line-strong')}>
        <span className="pointer-events-none pl-4 text-ink-3 transition-colors group-focus-within:text-primary" aria-hidden>{icon}</span>
        <input id={id} aria-invalid={!!error} aria-describedby={error ? id + '-e' : undefined} {...rest} className="h-14 min-w-0 flex-1 rounded-[var(--r-lg)] bg-transparent px-3 text-lg font-medium text-ink outline-none placeholder:font-normal placeholder:text-ink-3 [@media(max-height:700px)]:h-12" />
        <span className="flex items-center pr-2">{trailing ?? (ok ? <CircleCheck className="mr-2 size-6 text-success" aria-label="Válido" /> : null)}</span>
      </div>
      {error && <p id={id + '-e'} role="alert" className="mt-1.5 text-sm font-semibold text-danger-ink">{error}</p>}
    </div>
  )
}

export default function Login() {
  const { user, staff, login, loginAs } = useSession()
  const { openPanel } = useA11y()
  const nav = useNavigate()
  const loc = useLocation()
  const from = (loc.state as { from?: string } | null)?.from ?? '/'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState<{ tone: 'danger' | 'warn'; title: string; text: string } | null>(null)

  if (user) return <Navigate to={from} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!email.trim()) next.email = 'Informe o seu e-mail.'
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Esse e-mail parece incompleto. Exemplo: nome@instituicao.com.br'
    if (!password) next.password = 'Informe a sua senha.'
    setErrors(next)
    setFormError(null)
    if (Object.keys(next).length) return
    setLoading(true)
    const r = await login(email, password)
    setLoading(false)
    if (r.ok) nav(from, { replace: true })
    else setFormError({ tone: r.reason === 'credenciais' ? 'danger' : 'warn', title: r.reason === 'credenciais' ? 'Não foi possível entrar' : r.reason === 'bloqueado' ? 'Acesso bloqueado' : 'Sem conexão com o servidor', text: r.message })
  }

  const demos = staff.filter((s) => s.demo)

  const pill = 'inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-bold text-ink hover:bg-surface-2'
  const pillDark = 'inline-flex size-11 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white hover:bg-white/20'

  return (
    <div className="flex h-dvh flex-col overflow-hidden lg:grid lg:min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:overflow-visible lg:h-auto">
      <aside className="on-dark relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-petrol-950 via-petrol-900 to-petrol-800 p-12 text-white lg:flex">
        <Brand onDark />
        <div className="max-w-md">
          <HeartHandshake className="size-12 text-sky-300" aria-hidden />
          <h2 className="mt-6 font-display text-4xl font-extrabold leading-tight text-white">Cuidado organizado, registro a registro.</h2>
          <p className="mt-4 text-lg text-white/85">Prontuário digital, evolução de enfermagem, planos de cuidado, PAE e POP em um só lugar, para que a equipe gaste menos tempo com papel e mais tempo com quem importa.</p>
          <ul className="mt-8 space-y-3 text-white/90">
            {['Cada pessoa acessa apenas o que o seu perfil permite', 'Registros fechados ficam protegidos e as correções são rastreáveis', 'Recursos de acessibilidade disponíveis desde a entrada'].map((t) => (
              <li key={t} className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-sky-300" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/70">Lar do Irmão Velho · Sistema interno</p>
        <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full border-[32px] border-white/5" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-20 size-72 rounded-full bg-sky-400/10 blur-2xl" aria-hidden />
      </aside>

      <main id="conteudo" tabIndex={-1} className="flex min-h-0 min-w-0 flex-1 flex-col outline-none">
        <header className="on-dark relative shrink-0 overflow-hidden bg-gradient-to-br from-petrol-950 via-petrol-900 to-petrol-800 px-5 pb-16 pt-[max(1.75rem,env(safe-area-inset-top))] text-white [@media(max-height:700px)]:pb-12 [@media(max-height:700px)]:pt-[max(1rem,env(safe-area-inset-top))] [@media(min-height:800px)]:pb-20 [@media(min-height:800px)]:pt-[max(2.5rem,env(safe-area-inset-top))] lg:hidden">
          <div className="relative flex items-center justify-between gap-3">
            <Brand onDark />
            <div className="flex gap-2">
              <button type="button" onClick={() => openPanel('a11y')} className={pillDark} aria-label="Acessibilidade"><Accessibility className="size-5" aria-hidden /></button>
              <button type="button" onClick={() => openPanel('libras')} className={pillDark} aria-label="Libras"><Hand className="size-5" aria-hidden /></button>
            </div>
          </div>
          <h1 className="relative mt-8 font-display text-3xl [@media(min-height:800px)]:mt-12 [@media(min-height:800px)]:text-4xl font-extrabold leading-tight text-white [@media(max-height:700px)]:mt-3 [@media(max-height:640px)]:text-xl">Olá, bem-vindo!</h1>
          <p className="relative mt-2 text-base text-white/85 [@media(min-height:800px)]:text-lg [@media(max-height:640px)]:hidden">Cuidado organizado, registro a registro.</p>
          <div className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full border-[22px] border-white/5" aria-hidden />
        </header>

        <div className="hidden justify-end gap-2 px-10 pt-5 lg:flex">
          <button type="button" onClick={() => openPanel('a11y')} className={pill}><Accessibility className="size-5" aria-hidden /> Acessibilidade</button>
          <button type="button" onClick={() => openPanel('libras')} className={pill}><Hand className="size-5" aria-hidden /> Libras</button>
        </div>

        <div className="no-scrollbar relative -mt-8 flex min-h-0 w-full max-w-md flex-1 flex-col self-center overflow-y-auto rounded-t-[28px] bg-canvas px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 shadow-[0_-10px_30px_-12px_rgb(7_27_61/0.35)] sm:rounded-[28px] sm:px-8 lg:mt-0 lg:flex-1 lg:justify-center lg:overflow-visible lg:rounded-none lg:bg-transparent lg:px-0 lg:py-8 lg:shadow-none">
          <h2 className="sr-only font-display text-3xl font-extrabold text-ink lg:not-sr-only">Entrar no SISLAR</h2>
          <p className="hidden text-base text-ink-2 lg:block">Use o e-mail institucional e a senha cadastrada pela administração.</p>

          <form onSubmit={submit} noValidate className="my-auto space-y-3 lg:mt-6 lg:space-y-4">
            {formError && <Alert tone={formError.tone} title={formError.title}>{formError.text}</Alert>}
            <LoginField label="E-mail" type="email" autoComplete="username" icon={<Mail className="size-6" />} placeholder="nome@instituicao.com.br" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} ok={/^\S+@\S+\.\S+$/.test(email.trim())} />
            <LoginField
              label="Senha"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              icon={<Lock className="size-6" />}
              placeholder="Digite a sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              error={errors.password}
              trailing={
                <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'} className="inline-flex size-11 items-center justify-center rounded-full text-ink-2 hover:bg-primary-soft hover:text-primary active:scale-90">
                  {show ? <EyeOff className="size-6" aria-hidden /> : <Eye className="size-6" aria-hidden />}
                </button>
              }
            />
            <div className="flex justify-end">
              <Link to="/recuperar-senha" className="inline-flex min-h-11 items-center text-base font-bold text-primary underline underline-offset-4">Esqueci a senha</Link>
            </div>
            <button type="submit" disabled={loading} className="group relative flex h-16 w-full items-center justify-center gap-3 overflow-hidden rounded-[var(--r-lg)] bg-gradient-to-r from-blue-500 via-blue-600 to-blue-800 font-display text-xl font-extrabold text-white shadow-[0_14px_28px_-8px_rgb(37_99_235/0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_34px_-8px_rgb(37_99_235/0.75)] active:translate-y-0 active:scale-[0.98] disabled:opacity-80 [@media(max-height:700px)]:h-14">
              {loading ? <span className="size-6 animate-spin rounded-full border-[3px] border-white/40 border-t-white" aria-hidden /> : null}
              <span>{loading ? 'Entrando…' : 'Entrar'}</span>
              {!loading && <ArrowRight className="size-6 transition-transform group-hover:translate-x-1" aria-hidden />}
            </button>
          </form>

          <div className="mt-auto pt-4 lg:mt-0 lg:pt-6">
            <button type="button" onClick={() => setDemoOpen(true)} className="flex min-h-[var(--tap)] w-full items-center gap-3 rounded-[var(--r-lg)] border border-dashed border-line-strong bg-surface px-4 py-2 text-left hover:border-primary hover:bg-primary-soft">
              <Users className="size-5 shrink-0 text-primary" aria-hidden />
              <span className="min-w-0 flex-1 whitespace-nowrap text-base font-bold text-ink">Perfis de demonstração</span>
              <span className="hidden shrink-0 min-[400px]:block"><DemoTag /></span>
              <ChevronRight className="size-5 shrink-0 text-ink-2" aria-hidden />
            </button>
          </div>
        </div>
      </main>

      <Sheet open={demoOpen} onClose={() => setDemoOpen(false)} title="Perfis de demonstração" description="Perfis fictícios para validar o que cada função enxerga. As regras definitivas de acesso ainda serão configuradas pela instituição." variant="drawer">
        <ul className="grid grid-cols-1 gap-2">
          {demos.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => (loginAs(s.id), nav(from, { replace: true }))} className="flex min-h-[var(--tap)] w-full items-center gap-3 rounded-[var(--r-md)] border border-line px-3 py-2 text-left hover:border-primary hover:bg-primary-soft">
                <Avatar name={s.name} size="sm" />
                <span className="min-w-0 leading-tight">
                  <span className="block text-sm font-bold text-ink">{profilesLabel(s.profiles)}</span>
                  <span className="block text-xs text-ink-2">{s.name}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-ink-3">Para testar erros no login: e-mail começando com “bloqueado” (acesso bloqueado) ou “rede” (falha de conexão); senha “errada” (credenciais inválidas).</p>
      </Sheet>
    </div>
  )
}
