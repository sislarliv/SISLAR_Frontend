import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, CloudOff, Info, Loader2, Lock, OctagonAlert, X, Inbox } from 'lucide-react'
import { cx } from '@/lib/format'
import { Button } from './button'
import { useSession } from '@/state/session'
import { profilesLabel } from '@/lib/permissions'

type AlertTone = 'info' | 'ok' | 'warn' | 'danger' | 'teal'
const ALERT = {
  info: { Icon: Info, box: 'bg-primary-soft border-primary/30', ink: 'text-primary', word: 'Informação' },
  teal: { Icon: Info, box: 'bg-teal-soft border-teal/40', ink: 'text-teal-ink', word: 'Informação' },
  ok: { Icon: CheckCircle2, box: 'bg-ok-soft border-ok/40', ink: 'text-ok-ink', word: 'Tudo certo' },
  warn: { Icon: AlertTriangle, box: 'bg-warn-soft border-warn/50', ink: 'text-warn-ink', word: 'Atenção' },
  danger: { Icon: OctagonAlert, box: 'bg-danger-soft border-danger/40', ink: 'text-danger-ink', word: 'Problema' },
}
export function Alert({ tone = 'info', title, children, action, className }: { tone?: AlertTone; title?: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  const { Icon, box, ink, word } = ALERT[tone]
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} data-surface className={cx('flex gap-3 rounded-[var(--r-md)] border p-4', box, className)}>
      <Icon className={cx('mt-0.5 size-6 shrink-0', ink)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className={cx('font-bold', ink)}>
          <span className="sr-only">{word}: </span>
          {title}
        </p>
        {children && <div className="mt-0.5 text-base text-ink">{children}</div>}
        {action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  )
}

export function EmptyState({ icon, title, description, action, compact }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={cx('flex flex-col items-center rounded-[var(--r-lg)] border-2 border-dashed border-line text-center', compact ? 'p-6' : 'p-8 sm:p-12')}>
      <span className="flex size-14 items-center justify-center rounded-full bg-teal-soft text-teal-ink [&>svg]:size-7" aria-hidden>
        {icon ?? <Inbox />}
      </span>
      <h3 className="mt-4 font-display text-lg font-bold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-base text-ink-2">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ title = 'Não foi possível carregar', description = 'Algo impediu o carregamento desta informação. Seus dados não foram alterados. Tente novamente em instantes.', onRetry }: { title?: string; description?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-[var(--r-lg)] border border-danger/40 bg-danger-soft p-8 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-surface text-danger-ink" aria-hidden>
        <CloudOff className="size-7" />
      </span>
      <h3 className="mt-4 font-display text-lg font-bold text-danger-ink">{title}</h3>
      <p className="mt-1 max-w-md text-base text-ink">{description}</p>
      {onRetry && (
        <Button className="mt-5" variant="secondary" onClick={onRetry}>
          Tentar novamente
        </Button>
      )}
      <p className="mt-4 text-xs text-ink-3">Para sair deste estado na demonstração, desative “Simular falha de carregamento” em Perfil → Demonstração.</p>
    </div>
  )
}

export function Spinner({ label = 'Carregando' }: { label?: string }) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-ink-2">
      <Loader2 className="size-5 animate-spin" aria-hidden /> {label}…
    </span>
  )
}

export const Skeleton = ({ className }: { className?: string }) => <div aria-hidden className={cx('skeleton', className)} />
export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-[var(--r-lg)] border border-line bg-surface p-4" role="status" aria-label="Carregando">
      <div className="flex items-center gap-3">
        <Skeleton className="size-11 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3 w-1/3" />
        </div>
      </div>
      <div className="mt-4 space-y-2">
        {Array.from({ length: lines }).map((_, i) => (
          <Skeleton key={i} className={cx('h-3', i === lines - 1 ? 'w-1/2' : 'w-full')} />
        ))}
      </div>
    </div>
  )
}
export function SkeletonList({ count = 4, lines = 2 }: { count?: number; lines?: number }) {
  return (
    <div className="space-y-3" role="status" aria-label="Carregando conteúdo">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} lines={lines} />
      ))}
      <span className="sr-only">Carregando…</span>
    </div>
  )
}

/** Tela de "sem permissão" para rotas/seções protegidas pelo perfil. */
export function NoPermission({ what = 'esta área', compact }: { what?: string; compact?: boolean }) {
  const { user } = useSession()
  return (
    <div className={cx('mx-auto flex max-w-lg flex-col items-center text-center', compact ? 'py-8' : 'py-14')} role="alert">
      <span className="flex size-16 items-center justify-center rounded-full bg-warn-soft text-warn-ink" aria-hidden>
        <Lock className="size-8" />
      </span>
      <h2 className="mt-5 font-display text-2xl font-extrabold text-ink">Acesso não autorizado</h2>
      <p className="mt-2 text-base text-ink-2">
        O seu perfil{user ? <strong> ({profilesLabel(user.profiles)})</strong> : ''} não tem permissão para acessar {what}. Isso protege as informações dos moradores: cada pessoa vê apenas o que sua função precisa.
      </p>
      <p className="mt-2 text-sm text-ink-3">Se você acredita que deveria ter acesso, fale com a administração. As regras definitivas ainda serão configuradas pela instituição.</p>
      <Button to="/" className="mt-6" variant="secondary">
        Voltar ao início
      </Button>
    </div>
  )
}

/** Aviso discreto quando o perfil só pode consultar. */
export function ReadOnlyNotice({ children }: { children?: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-[var(--r-md)] bg-surface-2 px-3.5 py-2.5 text-sm text-ink-2">
      <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children ?? 'Seu perfil pode apenas consultar estas informações. Ações de registro estão indisponíveis.'}</span>
    </p>
  )
}

/* ---------------- Toasts ---------------- */
interface Toast {
  id: number
  tone: 'ok' | 'danger' | 'info' | 'warn'
  title: string
  text?: string
}
interface ToastApi {
  success: (title: string, text?: string) => void
  error: (title: string, text?: string) => void
  info: (title: string, text?: string) => void
  warn: (title: string, text?: string) => void
}
const ToastCtx = createContext<ToastApi | null>(null)
export const useToast = () => {
  const c = useContext(ToastCtx)
  if (!c) throw new Error('ToastProvider ausente')
  return c
}
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([])
  const push = useCallback((tone: Toast['tone'], title: string, text?: string) => {
    const id = Date.now() + Math.random()
    setList((l) => [...l, { id, tone, title, text }])
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), tone === 'danger' ? 9000 : 5500)
  }, [])
  const api: ToastApi = {
    success: (t, x) => push('ok', t, x),
    error: (t, x) => push('danger', t, x),
    info: (t, x) => push('info', t, x),
    warn: (t, x) => push('warn', t, x),
  }
  const icon = { ok: CheckCircle2, danger: OctagonAlert, info: Info, warn: AlertTriangle }
  const color = { ok: 'text-ok-ink', danger: 'text-danger-ink', info: 'text-primary', warn: 'text-warn-ink' }
  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:px-6" aria-live="polite" aria-atomic="false">
        {list.map((t) => {
          const Icon = icon[t.tone]
          return (
            <div key={t.id} role={t.tone === 'danger' ? 'alert' : 'status'} data-surface className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-[var(--r-md)] border border-line-strong bg-surface p-4 shadow-3 anim-in">
              <Icon className={cx('mt-0.5 size-6 shrink-0', color[t.tone])} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-ink">{t.title}</p>
                {t.text && <p className="text-sm text-ink-2">{t.text}</p>}
              </div>
              <button type="button" aria-label="Fechar aviso" onClick={() => setList((l) => l.filter((x) => x.id !== t.id))} className="-m-2 flex size-11 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2">
                <X className="size-5" aria-hidden />
              </button>
            </div>
          )
        })}
      </div>
    </ToastCtx.Provider>
  )
}
