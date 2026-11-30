import { useEffect, useRef, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { ArrowLeft, ChevronLeft, ChevronRight, Check, ChevronRight as Sep } from 'lucide-react'
import { cx } from '@/lib/format'
import { Button } from './button'

export interface TabItem {
  id: string
  label: string
  icon?: ReactNode
  count?: number
  to?: string
  end?: boolean
}

/**
 * Abas horizontais roláveis. Com `to` viram links (rotas); sem `to`, botões com `onChange`.
 * A aba ativa é rolada para o centro no celular.
 */
export function Tabs({ items, active, onChange, label, variant = 'underline', className }: { items: TabItem[]; active?: string; onChange?: (id: string) => void; label: string; variant?: 'underline' | 'pills'; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>('[aria-current="page"], [aria-selected="true"]')
    el?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' })
  }, [active, items.length])

  const base = 'relative inline-flex min-h-[var(--tap)] shrink-0 items-center gap-2 whitespace-nowrap px-4 font-semibold transition-colors'
  const cls = (on: boolean) =>
    variant === 'pills'
      ? cx(base, 'rounded-full border-[1.5px]', on ? 'border-transparent bg-[image:var(--grad-primary)] text-primary-ink shadow-2' : 'border-line bg-surface text-ink hover:border-primary/50 hover:bg-primary-soft')
      : cx(base, 'rounded-full', on ? 'bg-[image:var(--grad-primary)] bg-primary text-primary-ink shadow-2' : 'text-ink-2 hover:bg-primary-soft hover:text-primary')
  const inner = (i: TabItem) => (
    <>
      {i.icon && <span className="[&>svg]:size-5" aria-hidden>{i.icon}</span>}
      {i.label}
      {i.count !== undefined && <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs font-bold tabular-nums">{i.count}</span>}
    </>
  )
  return (
    <nav aria-label={label} className={className}>
      <div ref={ref} className={cx('flex gap-2 py-1.5', variant === 'pills' ? 'flex-wrap' : 'no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0')}>
        {items.map((i) =>
          i.to ? (
            <NavLink key={i.id} to={i.to} end={i.end} className={({ isActive }) => cls(isActive)}>
              {inner(i)}
            </NavLink>
          ) : (
            <button key={i.id} type="button" aria-selected={active === i.id} aria-current={active === i.id ? 'page' : undefined} onClick={() => onChange?.(i.id)} className={cls(active === i.id)}>
              {inner(i)}
            </button>
          ),
        )}
      </div>
    </nav>
  )
}

/** Alternância compacta entre 2-4 opções (período, tipo de gráfico). */
export function SegmentedControl<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cx('inline-flex max-w-full flex-wrap gap-1 rounded-[var(--r-md)] bg-surface-3 p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx('min-h-[calc(var(--tap)-10px)] min-w-0 flex-1 basis-24 rounded-[var(--r-sm)] px-3 py-1.5 text-center text-sm font-bold leading-tight transition', value === o.value ? 'bg-surface text-primary shadow-2' : 'text-ink-2 hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export interface Crumb {
  label: string
  to?: string
}
/** Breadcrumbs no desktop; no celular vira um link "Voltar" para o nível acima. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  const parent = [...items].reverse().find((c) => c.to)
  return (
    <>
      <nav aria-label="Você está em" className="hidden md:block">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm">
          {items.map((c, i) => (
            <li key={i} className="flex items-center gap-1.5">
              {i > 0 && <Sep className="size-4 text-ink-3" aria-hidden />}
              {c.to && i < items.length - 1 ? (
                <Link to={c.to} className="rounded font-medium text-ink-2 underline-offset-4 hover:text-primary hover:underline">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className="font-semibold text-ink">
                  {c.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      {parent && (
        <Link to={parent.to!} className="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 pr-3 text-sm font-semibold text-primary hover:bg-primary-soft md:hidden">
          <ArrowLeft className="size-5" aria-hidden /> {parent.label}
        </Link>
      )}
    </>
  )
}

export function PageHeader({ title, description, eyebrow, breadcrumbs, actions, children }: { title: string; description?: ReactNode; eyebrow?: ReactNode; breadcrumbs?: Crumb[]; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5 sm:mb-7">
      {breadcrumbs && <div className="mb-2"><Breadcrumbs items={breadcrumbs} /></div>}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && <div className="mb-2 inline-flex items-center rounded-full bg-primary-soft px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-primary">{eyebrow}</div>}
          <h1 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-base text-ink-2">{description}</p>}
        </div>
        {actions && <div className="flex min-w-0 max-w-full flex-wrap sm:shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  )
}

/** Indicador de etapas para formulários longos. */
export function Stepper({ steps, current, onStepClick }: { steps: string[]; current: number; onStepClick?: (i: number) => void }) {
  return (
    <nav aria-label="Etapas do formulário" className="mb-6">
      <p className="mb-2 text-sm font-bold text-ink-2 lg:hidden">
        Etapa {current + 1} de {steps.length} · <span className="text-ink">{steps[current]}</span>
      </p>
      <div className="flex gap-1.5 lg:hidden" aria-hidden>
        {steps.map((_, i) => (
          <span key={i} className={cx('h-1.5 flex-1 rounded-full', i <= current ? 'bg-primary' : 'bg-surface-3')} />
        ))}
      </div>
      <ol className="hidden items-center lg:flex">
        {steps.map((s, i) => {
          const done = i < current
          const on = i === current
          return (
            <li key={s} className="flex flex-1 items-center last:flex-none">
              <button type="button" disabled={!onStepClick || i > current} onClick={() => onStepClick?.(i)} aria-current={on ? 'step' : undefined} className="group flex min-h-11 items-center gap-2.5 rounded-full pr-3 text-left disabled:cursor-default">
                <span className={cx('flex size-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold', done ? 'border-ok-ink bg-ok-ink text-white' : on ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong bg-surface text-ink-3')}>
                  {done ? <Check className="size-5" aria-label="Concluída" /> : i + 1}
                </span>
                <span className={cx('text-sm font-semibold', on ? 'text-ink' : 'text-ink-3')}>{s}</span>
              </button>
              {i < steps.length - 1 && <span className={cx('mx-1 h-0.5 flex-1', done ? 'bg-ok-ink' : 'bg-line')} aria-hidden />}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

export function Pagination({ page, pageCount, onChange, total, pageSize }: { page: number; pageCount: number; onChange: (p: number) => void; total?: number; pageSize?: number }) {
  if (pageCount <= 1) return null
  return (
    <nav aria-label="Paginação" className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <p className="text-sm text-ink-2" aria-live="polite">
        Página <strong>{page}</strong> de {pageCount}
        {total !== undefined && pageSize ? ` · ${total} resultados` : ''}
      </p>
      <div className="flex shrink-0 flex-nowrap items-center gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)} leftIcon={<ChevronLeft className="size-5" aria-hidden />}>
          Anterior
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= pageCount} onClick={() => onChange(page + 1)} rightIcon={<ChevronRight className="size-5" aria-hidden />}>
          Próxima
        </Button>
      </div>
    </nav>
  )
}
