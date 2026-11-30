import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'
import { AlertTriangle, CheckCircle2, Info, X, ShieldAlert } from 'lucide-react'
import { cx } from '@/lib/format'
import { Button } from './button'
import { IconButton } from './button'
import { useState } from 'react'

type Variant = 'dialog' | 'drawer' | 'drawer-left'
const FOCUSABLE = 'a[href],button:not([disabled]),textarea,input:not([type=hidden]),select,[tabindex]:not([tabindex="-1"])'

/**
 * Camada sobreposta acessível (foco preso, ESC, rolagem bloqueada).
 *  - dialog: bottom sheet no celular, janela central no desktop
 *  - drawer: painel lateral direito (tela cheia no celular pequeno)
 *  - drawer-left: menu lateral
 */
export function Sheet({
  open, onClose, title, description, variant = 'dialog', size = 'md', children, footer, hideClose, headerExtra, dark,
}: { open: boolean; onClose: () => void; title: string; description?: string; variant?: Variant; size?: 'sm' | 'md' | 'lg' | 'xl'; children: ReactNode; footer?: ReactNode; hideClose?: boolean; headerExtra?: ReactNode; dark?: boolean }) {
  const panel = useRef<HTMLDivElement>(null)
  const prev = useRef<Element | null>(null)

  useEffect(() => {
    if (!open) return
    prev.current = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const t = setTimeout(() => {
      const first = panel.current?.querySelector<HTMLElement>('[data-autofocus]') ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE)
      first?.focus()
    }, 30)
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
      if (e.key === 'Tab' && panel.current) {
        const f = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null)
        if (!f.length) return
        const a = f[0]
        const z = f[f.length - 1]
        if (e.shiftKey && document.activeElement === a) (e.preventDefault(), z.focus())
        else if (!e.shiftKey && document.activeElement === z) (e.preventDefault(), a.focus())
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      clearTimeout(t)
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', key)
      ;(prev.current as HTMLElement | null)?.focus?.()
    }
  }, [open, onClose])

  if (!open) return null
  const width = { sm: 'md:max-w-md', md: 'md:max-w-xl', lg: 'md:max-w-3xl', xl: 'md:max-w-5xl' }[size]
  const drawerWidth = { sm: 'sm:max-w-sm', md: 'sm:max-w-md', lg: 'sm:max-w-xl', xl: 'sm:max-w-3xl' }[size]
  const pos =
    variant === 'dialog'
      ? cx('inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[var(--r-xl)] md:inset-auto md:left-1/2 md:top-1/2 md:w-full md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[var(--r-xl)] md:max-h-[88dvh]', width)
      : variant === 'drawer'
        ? cx('inset-y-0 right-0 w-full', drawerWidth)
        : cx('inset-y-0 left-0 w-[88%] max-w-sm')
  const anim = variant === 'dialog' ? 'max-md:[animation:sislar-sheet-bottom_.28s_ease-out] md:anim-in' : variant === 'drawer' ? '[animation:sislar-sheet-right_.28s_ease-out]' : '[animation:sislar-sheet-left_.28s_ease-out]'

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-petrol-950/55 [animation:sislar-fade_.2s_ease-out]" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx('absolute flex flex-col overflow-hidden shadow-3', dark ? 'on-dark bg-petrol-900 text-white' : 'bg-surface text-ink', pos, anim)}
        data-surface
      >
        <div className={cx('flex items-start justify-between gap-3 border-b px-5 py-4', dark ? 'border-white/15' : 'border-line')}>
          <div className="min-w-0">
            <h2 className={cx('font-display text-xl font-extrabold', dark ? 'text-white' : 'text-ink')}>{title}</h2>
            {description && <p className={cx('mt-1 text-sm', dark ? 'text-white/80' : 'text-ink-2')}>{description}</p>}
            {headerExtra}
          </div>
          {!hideClose && (
            <IconButton label="Fechar" onClick={onClose} tone={dark ? 'dark' : 'default'} className="-mr-2 -mt-1">
              <X className="size-6" aria-hidden />
            </IconButton>
          )}
        </div>
        <div className="relative min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className={cx('border-t px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] [&>div.flex]:flex-wrap [&>div.flex>*]:min-w-0 [&>div.flex>*]:basis-36', dark ? 'border-white/15' : 'border-line bg-surface-2')}>{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

const CONFIRM_ICON = {
  info: { Icon: Info, cls: 'bg-primary-soft text-primary' },
  warn: { Icon: AlertTriangle, cls: 'bg-warn-soft text-warn-ink' },
  danger: { Icon: ShieldAlert, cls: 'bg-danger-soft text-danger-ink' },
  ok: { Icon: CheckCircle2, cls: 'bg-ok-soft text-ok-ink' },
}
/** Confirmação padrão para ações importantes ou destrutivas. */
export function ConfirmDialog({
  open, onConfirm, onCancel, title, description, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', tone = 'info', loading, children, confirmDisabled,
}: { open: boolean; onConfirm: () => void; onCancel: () => void; title: string; description?: ReactNode; confirmLabel?: string; cancelLabel?: string; tone?: keyof typeof CONFIRM_ICON; loading?: boolean; children?: ReactNode; confirmDisabled?: boolean }) {
  const { Icon, cls } = CONFIRM_ICON[tone]
  return (
    <Sheet
      open={open}
      onClose={onCancel}
      title={title}
      size="sm"
      hideClose
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel} disabled={loading} data-autofocus>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex gap-4">
        <span className={cx('flex size-12 shrink-0 items-center justify-center rounded-full', cls)} aria-hidden>
          <Icon className="size-6" />
        </span>
        <div className="min-w-0 space-y-3">
          {description && <div className="text-base text-ink-2">{description}</div>}
          {children}
        </div>
      </div>
    </Sheet>
  )
}

export interface MenuItem {
  label: string
  icon?: ReactNode
  to?: string
  onSelect?: () => void
  danger?: boolean
}
export function Dropdown({ trigger, items, align = 'right', header }: { trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; items: MenuItem[]; align?: 'left' | 'right'; header?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', h)
    document.addEventListener('keydown', k)
    return () => {
      document.removeEventListener('mousedown', h)
      document.removeEventListener('keydown', k)
    }
  }, [open])
  const itemCls = (danger?: boolean) => cx('flex min-h-12 w-full items-center gap-3 rounded-[var(--r-sm)] px-3 text-left font-medium hover:bg-surface-2', danger ? 'text-danger-ink' : 'text-ink')
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div role="menu" className={cx('absolute top-full z-40 mt-2 w-72 rounded-[var(--r-md)] border border-line bg-surface p-1.5 text-ink shadow-2 anim-in', align === 'right' ? 'right-0' : 'left-0')} data-surface>
          {header}
          {items.map((i) =>
            i.to ? (
              <Link key={i.label} to={i.to} role="menuitem" onClick={() => setOpen(false)} className={itemCls(i.danger)}>
                {i.icon}
                {i.label}
              </Link>
            ) : (
              <button
                key={i.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false)
                  i.onSelect?.()
                }}
                className={itemCls(i.danger)}
              >
                {i.icon}
                {i.label}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  )
}
