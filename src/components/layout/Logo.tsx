import { useId } from 'react'
import { cx } from '@/lib/format'

export function LogoMark({ className }: { className?: string }) {
  const gid = useId()
  return (
    <svg viewBox="0 0 40 40" className={cx('size-10', className)} aria-hidden>
      <defs><linearGradient id={gid} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a9bff" /><stop offset="1" stopColor="#1553b0" /></linearGradient></defs>
      <rect width="40" height="40" rx="12" fill={`url(#${gid})`} />
      <path d="M8 19.5 20 9l12 10.5" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 18.5V30h16V18.5" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M20 27.2c-3.2-2-4.6-3.6-4.6-5.3 0-1.4 1-2.4 2.3-2.4.9 0 1.7.5 2.3 1.4.6-.9 1.4-1.4 2.3-1.4 1.3 0 2.3 1 2.3 2.4 0 1.7-1.4 3.3-4.6 5.3Z" fill="#ffffff" />
    </svg>
  )
}

export function Brand({ compact, onDark }: { compact?: boolean; onDark?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <LogoMark />
      {!compact && (
        <span className="leading-tight">
          <span className={cx('block font-display text-xl font-extrabold tracking-tight', onDark ? 'text-white' : 'text-ink')}>SISLAR</span>
          <span className={cx('block text-xs font-semibold', onDark ? 'text-white/75' : 'text-ink-2')}>Lar do Irmão Velho</span>
        </span>
      )}
    </span>
  )
}
