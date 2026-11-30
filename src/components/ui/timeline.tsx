import { useId, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { cx } from '@/lib/format'
import { TONE, type Tone } from './display'

/** Linha do tempo vertical. Use <TimelineDay> para separar por data e <TimelineItem> para cada registro. */
export function Timeline({ children, className }: { children: ReactNode; className?: string }) {
  return <ol className={cx('relative', className)}>{children}</ol>
}

export function TimelineDay({ label, count }: { label: string; count?: number }) {
  return (
    <li className="sticky top-[calc(var(--header-h,64px))] z-10 -mx-1 mb-3 mt-6 first:mt-0">
      <h3 className="inline-flex items-center gap-2 rounded-full bg-canvas px-1 py-1 font-display text-base font-extrabold text-ink">
        <span className="rounded-full bg-primary px-3 py-1 text-sm text-primary-ink">{label}</span>
        {count !== undefined && <span className="text-sm font-semibold text-ink-3">{count} {count === 1 ? 'registro' : 'registros'}</span>}
      </h3>
    </li>
  )
}

/**
 * Registro da timeline. Com `children`, vira expansível: o resumo aparece primeiro,
 * o conteúdo completo só ao tocar ("entender primeiro, aprofundar depois").
 */
export function TimelineItem({ icon, tone = 'petrol', time, title, meta, badges, summary, children, defaultOpen = false, last }: { icon: ReactNode; tone?: Tone; time: string; title: ReactNode; meta?: ReactNode; badges?: ReactNode; summary?: ReactNode; children?: ReactNode; defaultOpen?: boolean; last?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const id = useId()
  const expandable = !!children
  const head = (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-sm font-bold tabular-nums text-ink">{time}</span>
        {badges}
      </div>
      <p className="mt-1 font-display text-base font-bold text-ink">{title}</p>
      {meta && <p className="text-sm text-ink-3">{meta}</p>}
      {summary && !open && <p className="mt-1.5 line-clamp-2 text-base text-ink-2">{summary}</p>}
    </>
  )
  return (
    <li className="relative flex gap-3 pb-4 sm:gap-4">
      {!last && <span className="absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 bg-line" aria-hidden />}
      <span className={cx('relative z-[1] mt-1 flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-surface [&>svg]:size-5', TONE[tone].soft, TONE[tone].ink)} aria-hidden>
        {icon}
      </span>
      <div data-surface className="min-w-0 flex-1 rounded-[var(--r-lg)] border border-line bg-surface shadow-1">
        {expandable ? (
          <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)} className="flex min-h-[var(--tap)] w-full items-start gap-2 p-4 text-left hover:bg-surface-2/60">
            <span className="min-w-0 flex-1">{head}</span>
            <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-primary">
              <span className="hidden sm:inline">{open ? 'Recolher' : 'Ver mais'}</span>
              <ChevronDown className={cx('size-5 transition-transform', open && 'rotate-180')} aria-hidden />
              <span className="sr-only sm:hidden">{open ? 'Recolher' : 'Ver mais'}</span>
            </span>
          </button>
        ) : (
          <div className="p-4">{head}</div>
        )}
        {expandable && open && (
          <div id={id} className="border-t border-line p-4 anim-in">
            {children}
          </div>
        )}
      </div>
    </li>
  )
}
