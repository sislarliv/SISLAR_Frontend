import { forwardRef, useEffect, useId, useMemo, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AlertCircle, Check, ChevronDown, Minus, Plus, Search } from 'lucide-react'
import { cx } from '@/lib/format'

export interface FieldShellProps {
  label: string
  hint?: ReactNode
  error?: string
  success?: string
  required?: boolean
  /** Oculta a etiqueta "Opcional" (útil em filtros) */
  hideOptional?: boolean
  /** Contador de caracteres */
  counter?: { value: number; max: number }
  className?: string
}
interface ControlProps {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
  'aria-required'?: boolean
}

/** Estrutura padrão de campo: rótulo sempre visível, ajuda, erro com ícone e texto. */
export function Field({ label, hint, error, success, required, hideOptional, counter, className, children }: FieldShellProps & { children: (p: ControlProps) => ReactNode }) {
  const id = useId()
  const descId = `${id}-d`
  const hasDesc = !!(hint || error || success || counter)
  return (
    <div className={cx('flex flex-col gap-1.5 self-start w-full', className)}>
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={id} className="min-w-0 text-base font-semibold leading-snug text-ink">
          {label}
        </label>
        {(required || !hideOptional) && <span data-field-tag className={cx('shrink-0 text-xs font-semibold', required ? 'text-danger-ink' : 'text-ink-3')}>{required ? 'Obrigatório' : 'Opcional'}</span>}
      </div>
      {children({ id, 'aria-describedby': hasDesc ? descId : undefined, 'aria-invalid': error ? true : undefined, 'aria-required': required || undefined })}
      {hasDesc && (
        <div id={descId} data-field-desc className="flex items-start justify-between gap-3 text-sm">
          <div className="min-w-0 flex-1">
            {error ? (
              <p className="flex items-start gap-1.5 font-semibold text-danger-ink" role="alert">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
              </p>
            ) : success ? (
              <p className="flex items-start gap-1.5 font-semibold text-ok-ink">
                <Check className="mt-0.5 size-4 shrink-0" aria-hidden /> {success}
              </p>
            ) : (
              hint && <p className="text-ink-3">{hint}</p>
            )}
          </div>
          {counter && (
            <span className={cx('shrink-0 tabular-nums', counter.value > counter.max ? 'font-semibold text-danger-ink' : 'text-ink-3')}>
              {counter.value}/{counter.max}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

const controlBase =
  'w-full rounded-[var(--r-md)] border-[1.5px] bg-surface px-4 text-base text-ink placeholder:text-ink-3 transition-colors disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-ink-3 read-only:bg-surface-2 hover:border-ink-2 focus:border-focus'
const stateBorder = (error?: string, success?: string) => (error ? 'border-danger' : success ? 'border-ok' : 'border-line-strong')

type TextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> & FieldShellProps & { suffix?: string; icon?: ReactNode; endAdornment?: ReactNode }

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { label, hint, error, success, required, hideOptional, counter, className, suffix, icon, endAdornment, ...rest },
  ref,
) {
  return (
    <Field label={label} hint={hint} error={error} success={success} required={required} hideOptional={hideOptional} counter={counter} className={className}>
      {(p) => (
        <div className="relative">
          {icon && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-3">{icon}</span>}
          <input
            ref={ref}
            {...p}
            {...rest}
            required={required}
            className={cx(controlBase, 'min-h-[var(--tap)]', stateBorder(error, success), !!icon && 'pl-11', suffix && 'pr-16', !!endAdornment && (suffix ? 'pr-24' : 'pr-14'))}
          />
          {suffix && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-3">{suffix}</span>}
          {endAdornment && <span className="absolute right-1 top-1/2 -translate-y-1/2">{endAdornment}</span>}
        </div>
      )}
    </Field>
  )
})

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & FieldShellProps
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ label, hint, error, success, required, hideOptional, counter, className, rows = 5, ...rest }, ref) {
  return (
    <Field label={label} hint={hint} error={error} success={success} required={required} hideOptional={hideOptional} counter={counter} className={className}>
      {(p) => <textarea ref={ref} rows={rows} {...p} {...rest} required={required} className={cx(controlBase, 'min-h-32 resize-y py-3 leading-relaxed', stateBorder(error, success))} />}
    </Field>
  )
})

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & FieldShellProps & { options: { value: string; label: string }[]; placeholder?: string }
export const SelectInput = forwardRef<HTMLSelectElement, SelectProps>(function SelectInput({ label, hint, error, success, required, hideOptional, className, options, placeholder, ...rest }, ref) {
  return (
    <Field label={label} hint={hint} error={error} success={success} required={required} hideOptional={hideOptional} className={className}>
      {(p) => (
        <div className="relative">
          <select ref={ref} {...p} {...rest} required={required} className={cx(controlBase, 'min-h-[var(--tap)] appearance-none pr-11', stateBorder(error, success))}>
            {placeholder !== undefined && <option value="">{placeholder}</option>}
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-2" aria-hidden />
        </div>
      )}
    </Field>
  )
})

export interface SearchOption {
  value: string
  label: string
  description?: string
}
/** Lista suspensa com busca, para listas longas (idosos, profissionais). */
export function SearchSelect({
  label, hint, error, required, hideOptional, options, value, onChange, placeholder = 'Selecione', searchPlaceholder = 'Digite para buscar', emptyText = 'Nada encontrado com essa busca.', className,
}: FieldShellProps & { options: SearchOption[]; value: string; onChange: (v: string) => void; placeholder?: string; searchPlaceholder?: string; emptyText?: string }) {
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const wrap = useRef<HTMLDivElement>(null)
  const listId = useId()
  const selected = options.find((o) => o.value === value)
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const filtered = useMemo(() => options.filter((o) => norm(o.label + ' ' + (o.description ?? '')).includes(norm(q))), [options, q])

  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])
  useEffect(() => setActive(0), [q, open])

  const choose = (v: string) => {
    onChange(v)
    setOpen(false)
    setQ('')
  }
  return (
    <Field label={label} hint={hint} error={error} required={required} hideOptional={hideOptional} className={className}>
      {(p) => (
        <div ref={wrap} className="relative">
          <button
            type="button"
            id={p.id}
            aria-describedby={p['aria-describedby']}
            aria-invalid={p['aria-invalid']}
            aria-haspopup="listbox"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className={cx(controlBase, 'flex min-h-[var(--tap)] items-center justify-between gap-3 text-left', stateBorder(error))}
          >
            <span className={cx('min-w-0 truncate', !selected && 'text-ink-3')}>{selected ? selected.label : placeholder}</span>
            <ChevronDown className={cx('size-5 shrink-0 text-ink-2 transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
          {open && (
            <div className="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-[var(--r-md)] border border-line-strong bg-surface shadow-2 anim-in" data-surface>
              <div className="relative border-b border-line p-2">
                <Search className="pointer-events-none absolute left-5 top-1/2 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
                <input
                  autoFocus
                  role="combobox"
                  aria-expanded
                  aria-controls={listId}
                  aria-label={searchPlaceholder}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={searchPlaceholder}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') (e.preventDefault(), setActive((a) => Math.min(a + 1, filtered.length - 1)))
                    else if (e.key === 'ArrowUp') (e.preventDefault(), setActive((a) => Math.max(a - 1, 0)))
                    else if (e.key === 'Enter') (e.preventDefault(), filtered[active] && choose(filtered[active].value))
                    else if (e.key === 'Escape') setOpen(false)
                  }}
                  className="min-h-11 w-full rounded-[var(--r-sm)] bg-surface-2 pl-10 pr-3 text-base text-ink placeholder:text-ink-3"
                />
              </div>
              <ul id={listId} role="listbox" className="max-h-64 overflow-y-auto py-1">
                {filtered.length === 0 && <li className="px-4 py-3 text-sm text-ink-3">{emptyText}</li>}
                {filtered.map((o, i) => (
                  <li key={o.value} role="option" aria-selected={o.value === value}>
                    <button
                      type="button"
                      onClick={() => choose(o.value)}
                      onMouseEnter={() => setActive(i)}
                      className={cx('flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left', i === active && 'bg-primary-soft')}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-ink">{o.label}</span>
                        {o.description && <span className="block truncate text-sm text-ink-3">{o.description}</span>}
                      </span>
                      {o.value === value && <Check className="size-5 shrink-0 text-ok-ink" aria-label="Selecionado" />}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Field>
  )
}

export interface ChoiceOption {
  value: string
  label: string
  description?: string
  icon?: ReactNode
}
/** Opções em cartões grandes (rádio nativo por baixo, ótimo para toque). */
export function ChoiceGroup({
  label, hint, error, required, options, value, onChange, columns = 2, className,
}: Omit<FieldShellProps, 'counter' | 'success'> & { options: ChoiceOption[]; value: string; onChange: (v: string) => void; columns?: 1 | 2 | 3 }) {
  const name = useId()
  return (
    <fieldset className={cx('flex flex-col gap-1.5', className)} aria-invalid={error ? true : undefined}>
      <legend className="mb-1.5 flex w-full items-baseline justify-between gap-3">
        <span className="text-base font-semibold text-ink">{label}</span>
        <span className={cx('text-xs font-semibold', required ? 'text-danger-ink' : 'text-ink-3')}>{required ? 'Obrigatório' : 'Opcional'}</span>
      </legend>
      <div className={cx('grid grid-cols-1 gap-2', columns === 1 ? 'grid-cols-1' : columns === 2 ? 'grid-cols-1 min-[420px]:grid-cols-2' : 'grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3')}>
        {options.map((o) => {
          const on = o.value === value
          return (
            <label
              key={o.value}
              className={cx(
                'relative flex min-h-[var(--tap)] cursor-pointer items-start gap-3 rounded-[var(--r-md)] border-[1.5px] p-3.5 transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[length:var(--focus-width)] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-focus',
                on ? 'border-primary bg-primary-soft' : 'border-line-strong bg-surface hover:bg-surface-2',
              )}
            >
              <input type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} className="sr-only" />
              <span className={cx('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2', on ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong bg-surface')} aria-hidden>
                {on && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-semibold text-ink">
                  {o.icon}
                  {o.label}
                </span>
                {o.description && <span className="mt-0.5 block text-sm text-ink-3">{o.description}</span>}
              </span>
            </label>
          )
        })}
      </div>
      {hint && !error && <p className="text-sm text-ink-3">{hint}</p>}
      {error && (
        <p className="flex items-start gap-1.5 text-sm font-semibold text-danger-ink" role="alert">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      )}
    </fieldset>
  )
}

export function Switch({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="flex min-h-[var(--tap)] items-center justify-between gap-4">
      <div className="min-w-0">
        <label htmlFor={id} className="block font-semibold text-ink">
          {label}
        </label>
        {description && <p className="text-sm text-ink-3">{description}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx('relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border-2 transition-colors disabled:opacity-50', checked ? 'border-primary bg-primary' : 'border-line-strong bg-surface-3')}
      >
        <span className={cx('absolute flex size-6 items-center justify-center rounded-full bg-white shadow-1 transition-transform', checked ? 'translate-x-[26px]' : 'translate-x-0.5')}>
          {checked ? <Check className="size-4 text-primary" strokeWidth={3} aria-hidden /> : <Minus className="size-4 text-ink-3" aria-hidden />}
        </span>
        <span className="sr-only">{checked ? 'Ativado' : 'Desativado'}</span>
      </button>
    </div>
  )
}

export function Checkbox({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: string }) {
  return (
    <label className="relative flex min-h-[var(--tap)] cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span className={cx('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-[7px] border-2 peer-focus-visible:outline peer-focus-visible:outline-[length:var(--focus-width)] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus', checked ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong bg-surface')} aria-hidden>
        {checked && <Check className="size-4" strokeWidth={3} />}
      </span>
      <span className="min-w-0">
        <span className="block font-medium text-ink">{label}</span>
        {description && <span className="block text-sm text-ink-3">{description}</span>}
      </span>
    </label>
  )
}

/** Campo numérico grande para sinais vitais: teclado numérico + botões de ajuste. */
export function BigNumberInput({
  label, unit, value, onChange, min, max, step = 1, error, hint, required, placeholder = '0',
}: { label: string; unit: string; value: string; onChange: (v: string) => void; min?: number; max?: number; step?: number; error?: string; hint?: string; required?: boolean; placeholder?: string }) {
  const bump = (d: number) => {
    const n = Number(value || (min ?? 0)) + d
    onChange(String(Math.max(min ?? 0, Math.min(max ?? 999, n))))
  }
  return (
    <Field label={label} error={error} hint={hint} required={required}>
      {(p) => (
        <div className={cx('flex items-stretch overflow-hidden rounded-[var(--r-lg)] border-[1.5px] bg-surface focus-within:border-focus', error ? 'border-danger' : 'border-line-strong')}>
          <button type="button" aria-label={`Diminuir ${label}`} onClick={() => bump(-step)} className="flex w-16 items-center justify-center bg-surface-2 text-ink hover:bg-surface-3 active:bg-surface-3">
            <Minus className="size-6" aria-hidden />
          </button>
          <div className="flex min-w-0 flex-1 items-baseline justify-center gap-2 py-3">
            <input
              {...p}
              inputMode="numeric"
              pattern="[0-9]*"
              value={value}
              placeholder={placeholder}
              onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 3))}
              className="w-24 bg-transparent text-center font-display text-4xl font-bold tabular-nums text-ink placeholder:text-line-strong focus:outline-none"
            />
            <span className="text-base font-semibold text-ink-3">{unit}</span>
          </div>
          <button type="button" aria-label={`Aumentar ${label}`} onClick={() => bump(step)} className="flex w-16 items-center justify-center bg-surface-2 text-ink hover:bg-surface-3 active:bg-surface-3">
            <Plus className="size-6" aria-hidden />
          </button>
        </div>
      )}
    </Field>
  )
}
