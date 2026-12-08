import { useState, useRef, type FormEvent } from 'react'
import { api, type Query } from '@/lib/api'
import type { ApiRecord } from '@/lib/types'
import { institutionInstant, INSTITUTION_ZONE } from '@/lib/institution-time'
import { Button } from './button'
import type { Permission } from '@/lib/permissions'
import { useSession } from '@/state/session'
import { useApiQueryState } from '@/state/api-query'
import { useApiQuery } from '@/hooks/useApiQuery'
import { Failure, label, Notice, Value, validationErrors, type FieldError } from './api-data'

export type Method = 'POST' | 'PUT' | 'PATCH'

export type Field = {
  name: string
  label: string
  type?: 'text' | 'email' | 'number' | 'date' | 'time' | 'datetime-local' | 'textarea' | 'checkbox'
  required?: boolean
  nullable?: boolean
  options?: readonly (readonly [string, string])[]
  source?: string
  searchable?: boolean
  permissions?: Permission[]
  query?: Query
  optionLabel?: (row: ApiRecord) => string
  min?: number
  max?: number
  fields?: Field[]
}

export const options = (...values: string[]) => values.map((value) => [value, label(value)] as const)

export const field = (name: string, title: string, extra: Omit<Field, 'name' | 'label'> = {}): Field => ({ name, label: title, ...extra })

export const dateField = (name: string, title: string, required = false) => field(name, title, { type: 'date', required })

export const instantField = (name: string, title: string, required = false) => field(name, title, { type: 'datetime-local', required })

export const textField = (name: string, title: string, required = false) => field(name, title, { type: 'textarea', required })

export const numberField = (name: string, title: string, min: number, max: number, required = false) => field(name, title, { type: 'number', min, max, required })

export const selectField = (name: string, title: string, values: Field['options'], required = false) => field(name, title, { options: values, required })

export const checkField = (name: string, title: string) => field(name, title, { type: 'checkbox' })

function Input({ spec, initial, error }: { spec: Field; initial?: unknown; error?: string }) {
  const { can } = useSession()
  const allowedSource = !spec.permissions || spec.permissions.some(can)
  const [search, setSearch] = useState('')
  const [submittedSearch, setSubmittedSearch] = useState('')
  const source = useApiQuery<ApiRecord[]>(allowedSource ? spec.source ?? null : null, { ...spec.query, q: submittedSearch }, true)
  const choice = spec.options ?? source.data?.map((row) => [String(row.id ?? row.key), spec.optionLabel?.(row) ?? String(row.nome ?? row.name ?? row.titulo ?? row.objetivo ?? row.id)] as const)
  const selected = typeof initial === 'string' || typeof initial === 'number' ? String(initial) : ''
  const className = 'min-w-0 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm'
  const control = { name: spec.name, required: spec.required, 'aria-invalid': !!error, className }
  const isSelect = !!spec.options || !!spec.source
  return <div className={spec.type === 'textarea' ? 'sm:col-span-2' : ''}>
    {spec.searchable && allowedSource && <div className="mb-2 flex items-end gap-2"><label className="flex-1 text-xs">Buscar idoso<input className={className} value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); setSubmittedSearch(search.trim()) } }} /></label><Button type="button" variant="secondary" onClick={() => setSubmittedSearch(search.trim())}>Buscar</Button></div>}
    <label className="block space-y-1 text-sm font-semibold">
      <span>{spec.label}</span>
      {isSelect ? <select {...control} defaultValue={selected} key={source.data ? 'ready' : 'initial'} disabled={!allowedSource || source.pending || !!source.error}>
        <option value="">{source.pending ? 'Carregando…' : 'Selecione'}</option>
        {selected && !choice?.some(([id]) => id === selected) && <option value={selected}>Seleção atual</option>}
        {choice?.map(([value, caption]) => <option key={value} value={value}>{caption}</option>)}
      </select> : spec.type === 'checkbox' ? <input type="checkbox" name={spec.name} defaultChecked={initial === true} className="ml-2" />
        : spec.type === 'textarea' ? <textarea {...control} rows={3} defaultValue={selected} />
          : <input {...control} type={spec.type ?? 'text'} min={spec.min} max={spec.max} defaultValue={selected} />}
    </label>
    {!allowedSource && <p role="alert" className="text-sm">Seu perfil não pode consultar residentes.</p>}
    {source.error != null && <Failure error={source.error} />}
    {error && <p className="text-sm text-red-800">{error}</p>}
  </div>
}

function RepeatFields({ spec, initial, errors }: { spec: Field; initial: unknown; errors: FieldError[] }) {
  const [rows, setRows] = useState(() => (Array.isArray(initial) ? initial : []).map((entry, index) => ({ entry: entry as ApiRecord, index })))
  const next = useRef(rows.length)
  return <div className="space-y-2 sm:col-span-2">
    <h4 className="font-semibold">{spec.label}</h4>
    {rows.map(({ entry, index }, position) => <div key={index} className="grid gap-2 rounded-lg border border-line p-3 sm:grid-cols-2">
      <input type="hidden" name={`${spec.name}[]`} value={index} />
      {spec.fields?.map((child) => <Input key={child.name} spec={{ ...child, name: `${spec.name}.${index}.${child.name}` }} initial={entry[child.name]}
        error={errors.find((item) => item.path === `${spec.name}.${position}.${child.name}`)?.message} />)}
      <div><Button type="button" variant="secondary" aria-label={`Remover linha ${position + 1}`} onClick={() => setRows(rows.filter((row) => row.index !== index))}>Remover</Button></div>
    </div>)}
    <Button type="button" variant="secondary" onClick={() => setRows([...rows, { entry: {}, index: next.current++ }])}>Adicionar linha</Button>
  </div>
}

function payload(form: FormData, fields: Field[], zone: string, prefix = '') {
  const body: ApiRecord = {}
  for (const spec of fields) {
    const name = prefix + spec.name
    const value = String(form.get(name) ?? '').trim()
    if (spec.fields) body[spec.name] = form.getAll(`${name}[]`).map((index) => payload(form, spec.fields!, zone, `${name}.${index}.`))
    else if (spec.type === 'checkbox') body[spec.name] = form.has(name)
    else if (!value) {
      if (spec.required) throw new Error(`Preencha o campo ${spec.label}.`)
      if (spec.nullable) body[spec.name] = null
    } else if (spec.type === 'number') body[spec.name] = Number(value)
    else if (spec.type === 'datetime-local') body[spec.name] = institutionInstant(value, zone)
    else body[spec.name] = value
  }
  return body
}

export function Form({ title, fields = [], initial = {}, path, method = 'POST', zone = INSTITUTION_ZONE, transform, preview, onSaved, onFieldChange, submit = 'Salvar' }: {
  title: string; fields?: Field[]; initial?: ApiRecord; path: string; method?: Method; zone?: string
  transform?: (body: ApiRecord) => ApiRecord; preview?: (body: ApiRecord) => Promise<{ temConflito?: boolean; conflitos?: unknown; avisos?: unknown }>
  onSaved?: (result: ApiRecord) => void; onFieldChange?: (name: string, value: string) => void; submit?: string
}) {
  const { reload } = useApiQueryState()
  const busy = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>()
  const [result, setResult] = useState<ApiRecord>()
  const [checked, setChecked] = useState(false)
  const details = validationErrors(error)
  const warnings = Array.isArray(result?.avisos) ? result.avisos : Array.isArray(result?.sessoes) ? result.sessoes.flatMap((session) => session.avisos ?? []) : []
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy.current) return
    busy.current = true
    setPending(true)
    setError(undefined)
    setResult(undefined)
    setChecked(false)
    const form = event.currentTarget
    try {
      const values = payload(new FormData(form), fields, zone)
      const body = transform ? transform(values) : values
      if (preview && (event.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'preview') {
        setResult(await preview(body))
        setChecked(true)
      } else {
        const saved = await api<ApiRecord>(`/api${path}`, { method, body })
        setResult(saved ?? {})
        reload()
        onSaved?.(saved)
      }
    } catch (failure) {
      setError(failure)
    } finally {
      busy.current = false
      setPending(false)
    }
  }
  return <form onSubmit={send} onChange={(event) => {
    const control: EventTarget = event.target
    if (control instanceof HTMLSelectElement || control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) onFieldChange?.(control.name, control.value)
  }} className="space-y-3">
    <h3 className="font-semibold">{title}</h3>
    <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2">
      {fields.map((spec) => spec.fields ? <RepeatFields key={spec.name} spec={spec} initial={initial[spec.name]} errors={details} /> : <Input key={spec.name} spec={spec} initial={initial[spec.name]} error={details.find((detail) => detail.path.split('.')[0] === spec.name)?.message} />)}
      <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit">{pending ? 'Aguarde…' : submit}</Button>{preview && <Button type="submit" value="preview" variant="secondary">Verificar conflitos</Button>}</div>
    </fieldset>
    {error != null && <Failure error={error} />}
    {result && <Notice error={result.temConflito === true}>{checked ? result.temConflito ? 'Horário em conflito.' : 'Nenhum conflito encontrado.' : 'Operação concluída.'}
      {Array.isArray(result.conflitos) && result.conflitos.length > 0 && <Value value={result.conflitos} zone={zone} />}
      {warnings.length > 0 && <Value value={warnings} zone={zone} />}
      {result.publicacao != null && <Value value={result.publicacao} zone={zone} />}
    </Notice>}
  </form>
}

export function Filters({ fields, initial = {}, onChange, zone = INSTITUTION_ZONE }: { fields: Field[]; initial?: ApiRecord; onChange: (query: Query) => void; zone?: string }) {
  const [error, setError] = useState<unknown>()
  return <form className="grid gap-3 rounded-xl border border-line bg-surface p-4 sm:grid-cols-3" onSubmit={(event) => {
    event.preventDefault()
    try {
      onChange(payload(new FormData(event.currentTarget), fields, zone) as Query)
      setError(undefined)
    } catch (failure) {
      setError(failure)
    }
  }}>
    {fields.map((spec) => <Input key={spec.name} spec={spec} initial={initial[spec.name]} />)}
    <div className="self-end"><Button type="submit" variant="secondary">Aplicar filtros</Button></div>
    {error != null && <div className="sm:col-span-3"><Failure error={error} /></div>}
  </form>
}
