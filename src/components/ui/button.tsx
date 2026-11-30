import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Loader2, Lock } from 'lucide-react'
import { cx } from '@/lib/format'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'soft' | 'danger' | 'success'
export type ButtonSize = 'sm' | 'md' | 'lg'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-[image:var(--grad-primary)] bg-primary text-primary-ink hover:brightness-110 shadow-[0_8px_18px_-8px_rgb(21_83_176/0.7)] border-2 border-transparent',
  secondary: 'bg-surface text-ink border-2 border-line hover:border-primary/50 hover:bg-primary-soft shadow-1',
  ghost: 'bg-transparent text-primary hover:bg-primary-soft border-2 border-transparent',
  soft: 'bg-primary-soft text-primary hover:brightness-95 border-2 border-transparent',
  danger: 'bg-danger text-white hover:bg-danger-ink shadow-1 border-2 border-transparent',
  success: 'bg-ok-ink text-white hover:brightness-110 shadow-1 border-2 border-transparent',
}
const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-[calc(var(--tap)-8px)] px-4 text-sm',
  md: 'min-h-[var(--tap)] px-5 text-base',
  lg: 'min-h-[calc(var(--tap)+8px)] px-6 text-base',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  leftIcon?: ReactNode
  rightIcon?: ReactNode
  block?: boolean
  /** Renderiza como link interno */
  to?: string
  /** Quando preenchido, o botão fica desativado e explica o motivo (permissão) */
  lockedReason?: string
}

export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md', block?: boolean) =>
  cx(
    'inline-flex min-w-0 max-w-full items-center justify-center gap-2 rounded-[var(--r-md)] font-bold leading-tight text-center select-none transition-[background,transform,filter,box-shadow,border-color] duration-200 hover:-translate-y-px active:translate-y-0 active:scale-[0.98] disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100',
    VARIANT[variant],
    SIZE[size],
    block && 'w-full',
  )

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, leftIcon, rightIcon, block, to, lockedReason, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  const cls = cx(buttonClass(variant, size, block), className)
  const isDisabled = disabled || loading || !!lockedReason
  if (to && !isDisabled) {
    return (
      <Link to={to} className={cls}>
        {leftIcon}
        {children}
        {rightIcon}
      </Link>
    )
  }
  return (
    <button ref={ref} type={type} className={cls} disabled={isDisabled} aria-busy={loading || undefined} title={lockedReason} {...rest}>
      {loading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : lockedReason ? <Lock className="size-4" aria-hidden /> : leftIcon}
      {children}
      {!loading && rightIcon}
      {lockedReason && <span className="sr-only"> — {lockedReason}</span>}
    </button>
  )
})

export function IconButton({ label, children, className, tone = 'default', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; tone?: 'default' | 'dark' }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={cx(
        'relative inline-flex size-[max(44px,var(--tap))] shrink-0 items-center justify-center rounded-full transition active:scale-95',
        tone === 'dark' ? 'text-white hover:bg-white/15' : 'text-ink hover:bg-surface-3',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
