import { useId } from 'react'
import { cx } from '@/lib/format'

type BrandSize = 'sm' | 'md' | 'lg'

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

export function Brand({ compact, onDark, size = 'md' }: { compact?: boolean; onDark?: boolean; size?: BrandSize }) {
  if (compact) return <LogoMark />

  return (
    <img
      src={`${import.meta.env.BASE_URL}logo-sislar.png`}
      alt="SISLAR — Sistema de Gestão da Instituição de Longa Permanência de Idosos"
      className={cx(
        'shrink-0 rounded-[var(--r-lg)] bg-white object-contain p-1 ring-1 ring-black/5',
        size === 'sm' ? 'size-14' : size === 'lg' ? 'size-24' : 'size-20',
        onDark && 'shadow-2',
      )}
    />
  )
}
