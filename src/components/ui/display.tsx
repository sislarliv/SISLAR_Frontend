import { useId, useState, type HTMLAttributes, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cx, initials } from '@/lib/format'

export type Tone = 'neutral' | 'petrol' | 'teal' | 'ok' | 'warn' | 'orange' | 'danger'

export const TONE: Record<Tone, { soft: string; ink: string; solid: string }> = {
  neutral: { soft: 'bg-surface-2', ink: 'text-ink-2', solid: 'bg-ink-2' },
  petrol: { soft: 'bg-primary-soft', ink: 'text-primary', solid: 'bg-primary' },
  teal: { soft: 'bg-teal-soft', ink: 'text-teal-ink', solid: 'bg-teal' },
  ok: { soft: 'bg-ok-soft', ink: 'text-ok-ink', solid: 'bg-ok' },
  warn: { soft: 'bg-warn-soft', ink: 'text-warn-ink', solid: 'bg-warn' },
  orange: { soft: 'bg-orange-soft', ink: 'text-orange-ink', solid: 'bg-orange' },
  danger: { soft: 'bg-danger-soft', ink: 'text-danger-ink', solid: 'bg-danger' },
}

/** Etiqueta de status: sempre texto (+ ícone opcional). Nunca depende só da cor. */
export function Badge({ tone = 'neutral', icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span data-badge className={cx('inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 leading-tight text-xs font-bold', TONE[tone].soft, TONE[tone].ink, className)}>
      {icon && <span className="[&>svg]:size-3.5" aria-hidden>{icon}</span>}
      {children}
    </span>
  )
}

/** Marca clara de dado demonstrativo */
export function DemoTag({ className }: { className?: string }) {
  return (
    <span data-badge className={cx('inline-flex items-center rounded-md border border-dashed border-line-strong px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-ink-3', className)}>
      Demonstração
    </span>
  )
}

const AVATAR_COLORS = ['bg-gradient-to-br from-[#2f78e0] to-[#0f3f8a] text-white', 'bg-gradient-to-br from-[#0ea5a0] to-[#0a5f6b] text-white', 'bg-gradient-to-br from-[#e8742a] to-[#a8420a] text-white', 'bg-gradient-to-br from-[#6d5ce0] to-[#3b2fa8] text-white', 'bg-gradient-to-br from-[#1e9e55] to-[#0f6b3a] text-white']
const AV_SIZE = { sm: 'size-9 text-xs', md: 'size-11 text-sm', lg: 'size-16 text-xl', xl: 'size-24 text-3xl' }
export function Avatar({ name, size = 'md', className }: { name: string; size?: keyof typeof AV_SIZE; className?: string }) {
  const hash = [...name].reduce((a, c) => a + c.charCodeAt(0), 0)
  return (
    <span aria-hidden className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-display font-extrabold ring-2 ring-surface shadow-1', AV_SIZE[size], AVATAR_COLORS[hash % AVATAR_COLORS.length], className)}>
      {initials(name)}
    </span>
  )
}

export function Card({ children, className, pad = true, as: Tag = 'section', ...rest }: HTMLAttributes<HTMLElement> & { pad?: boolean | 'lg'; as?: 'section' | 'div' | 'article' | 'li' }) {
  return (
    <Tag data-surface className={cx('rounded-[var(--r-lg)] border border-line/80 bg-surface shadow-1', pad === true && 'p-4 sm:p-5', pad === 'lg' && 'p-5 sm:p-7', className)} {...rest}>
      {children}
    </Tag>
  )
}

export function SectionTitle({ title, description, action, icon, level = 2 }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode; level?: 2 | 3 }) {
  const H = level === 2 ? 'h2' : 'h3'
  return (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
      <div className="min-w-0 flex-1 basis-52">
        <H className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          {icon && <span className="flex size-8 items-center justify-center rounded-[10px] bg-primary-soft text-primary [&>svg]:size-[18px]" aria-hidden>{icon}</span>}
          {title}
        </H>
        {description && <p className="mt-0.5 text-sm text-ink-3">{description}</p>}
      </div>
      {action && <div className="max-w-full">{action}</div>}
    </div>
  )
}

export function KeyValue({ items, cols = 2 }: { items: { label: string; value: ReactNode }[]; cols?: 1 | 2 | 3 }) {
  return (
    <dl className={cx('grid grid-cols-1 gap-x-6 gap-y-3', cols === 1 ? 'grid-cols-1' : cols === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3')}>
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-sm font-semibold text-ink-3">{i.label}</dt>
          <dd className="mt-0.5 break-words font-medium text-ink">{i.value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ProgressBar({ value, label, tone = 'teal' }: { value: number; label: string; tone?: Tone }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} className="h-2.5 w-full overflow-hidden rounded-full bg-surface-3">
      <div className={cx('h-full rounded-full transition-[width] duration-500', TONE[tone].solid)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

/** Bloco expansível (acordeão). Use vários em sequência para formar um Accordion. */
export function Disclosure({ title, summary, defaultOpen = false, icon, badge, children, className }: { title: ReactNode; summary?: ReactNode; defaultOpen?: boolean; icon?: ReactNode; badge?: ReactNode; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  return (
    <div data-surface className={cx('overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface', className)}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="flex min-h-[var(--tap)] w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
        {icon && <span className="flex size-8 items-center justify-center rounded-[10px] bg-primary-soft text-primary [&>svg]:size-[18px]" aria-hidden>{icon}</span>}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{title}</span>
          {summary && <span className="mt-0.5 block text-sm text-ink-3">{summary}</span>}
        </span>
        {badge}
        <ChevronDown className={cx('size-5 shrink-0 text-ink-2 transition-transform', open && 'rotate-180')} aria-hidden />
        <span className="sr-only">{open ? 'Recolher' : 'Expandir'}</span>
      </button>
      {open && (
        <div id={id} className="border-t border-line px-4 py-4 anim-in">
          {children}
        </div>
      )}
    </div>
  )
}

/** Dica complementar. Nunca coloque informação essencial só aqui. */
export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="group/tt relative inline-flex">
      {children}
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 hidden w-max max-w-56 -translate-x-1/2 rounded-md bg-petrol-950 px-2.5 py-1.5 text-center text-xs font-medium text-white shadow-2 group-hover/tt:block group-focus-within/tt:block">
        {label}
      </span>
    </span>
  )
}

const STAT_TILE: Record<Tone, string> = {
  neutral: 'bg-gradient-to-br from-[#5a6f8c] to-[#2f4260] text-white',
  petrol: 'bg-gradient-to-br from-[#2f78e0] to-[#0f3f8a] text-white',
  teal: 'bg-gradient-to-br from-[#14b8b2] to-[#0a6b72] text-white',
  ok: 'bg-gradient-to-br from-[#2bb868] to-[#0f7a42] text-white',
  warn: 'bg-gradient-to-br from-[#ffc83d] to-[#e59a00] text-[#3d2800]',
  orange: 'bg-gradient-to-br from-[#f58a3c] to-[#c4560f] text-white',
  danger: 'bg-gradient-to-br from-[#e5594a] to-[#a62a1e] text-white',
}
export function Stat({ label, value, hint, icon, tone = 'petrol' }: { label: string; value: ReactNode; hint?: string; icon?: ReactNode; tone?: Tone }) {
  return (
    <div data-surface className="lift relative flex h-full w-full flex-col gap-3 overflow-hidden rounded-[var(--r-lg)] border border-line/80 bg-surface p-4 shadow-1">
      <span aria-hidden className={cx('pointer-events-none absolute -right-6 -top-6 size-24 rounded-full opacity-[0.09]', TONE[tone].solid)} />
      {icon && <span className={cx('flex size-11 shrink-0 items-center justify-center rounded-[14px] shadow-2 [&>svg]:size-6', STAT_TILE[tone])} aria-hidden>{icon}</span>}
      <div className="min-w-0">
        <p className="font-display text-4xl font-extrabold leading-none tracking-tight text-ink tabular-nums">{value}</p>
        <p className="mt-1.5 text-sm font-bold text-ink">{label}</p>
        {hint && <p className="mt-0.5 text-sm text-ink-3">{hint}</p>}
      </div>
    </div>
  )
}
