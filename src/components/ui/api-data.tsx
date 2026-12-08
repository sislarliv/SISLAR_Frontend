import { useState, type ReactNode } from 'react'
import { ApiError, errorMessage, type Query } from '@/lib/api'
import type { ApiRecord } from '@/lib/types'
import { displayInstant, INSTITUTION_ZONE } from '@/lib/institution-time'
import { Button } from './button'
import { useApiQuery } from '@/hooks/useApiQuery'

const names: Record<string, string> = {
  idoso: 'Idoso', codigo: 'Código', observacoes: 'Observações', inicio: 'Início', fim: 'Fim',
  duracaoMin: 'Duração (min)', frequenciaSemanal: 'Frequência semanal', vinculo: 'Vínculo',
  nao_realizado: 'Não realizado', nao_realizada: 'Não realizada', em_andamento: 'Em andamento',
  concluida: 'Concluída', farmacia: 'Farmácia', cuidado_pessoal: 'Cuidado pessoal',
  consulta_medica: 'Consulta médica', consulta_odontologica: 'Consulta odontológica',
  aguardando_permissao: 'Aguardando permissão', fora_da_escala: 'Fora da escala',
  publicada: 'Publicada', odontologica: 'Odontológica', medica: 'Médica',
  historico: 'Histórico', publicacao: 'Publicação', conteudo: 'Conteúdo', situacao: 'Situação',
}

export function label(value: string) {
  const spaced = value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ')
  return names[value] || spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

const hiddenKeys = /^(id|.*Id|.*Ref|.*Restritos)$/

export function Value({ value, zone = INSTITUTION_ZONE }: { value: unknown; zone?: string }) {
  if (value == null || value === '') return <>—</>
  if (typeof value === 'boolean') return <>{value ? 'Sim' : 'Não'}</>
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value))) return <>{displayInstant(value, zone)}</>
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return <>{value.split('-').reverse().join('/')}</>
    return <>{names[value] || value}</>
  }
  if (typeof value === 'number') return <>{value}</>
  if (Array.isArray(value)) return value.length ? <ul className="space-y-2">{value.map((entry, index) => <li key={(entry as ApiRecord | null)?.id ?? index} className="rounded border border-line p-2"><Value value={entry} zone={zone} /></li>)}</ul> : <>—</>
  return <dl className="grid gap-2 sm:grid-cols-2">{Object.entries(value as ApiRecord).filter(([key, entry]) => !hiddenKeys.test(key) && entry != null).map(([key, entry]) => <div className="min-w-0 break-words" key={key}><dt className="text-xs font-semibold text-ink-3">{label(key)}</dt><dd className="whitespace-pre-wrap"><Value value={entry} zone={zone} /></dd></div>)}</dl>
}

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div role={error ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${error ? 'border-red-300 bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-950'}`}>{children}</div>
}

export type FieldError = { path: string; message: string }

export function validationErrors(error: unknown): FieldError[] {
  if (!(error instanceof ApiError)) return []
  if (Array.isArray(error.details)) return error.details
  const batch = error.details as { sessao?: number; campos?: FieldError[] } | null
  if (!Array.isArray(batch?.campos)) return []
  return batch.campos.map((entry) => ({ ...entry, path: `sessoes.${batch.sessao}.${entry.path}` }))
}

export function Failure({ error }: { error: unknown }) {
  const details = error instanceof ApiError ? error.details : null
  const conflicts = (details as { conflitos?: unknown } | null)?.conflitos
  const errors = validationErrors(error)
  return <Notice error>{errorMessage(error)}{conflicts != null && <div className="mt-2"><strong>Conflitos</strong><Value value={conflicts} /></div>}{errors.length > 0 && <ul>{errors.map((detail, index) => <li key={index}>{detail.path ? `${label(detail.path.split('.').pop() ?? '')} · ` : ''}{detail.message}</li>)}</ul>}</Notice>
}

export function QueryResult<T>({ result, children, missing }: { result: ReturnType<typeof useApiQuery<T>>; children: (data: T) => ReactNode; missing?: ReactNode }) {
  if (result.error) {
    if (missing && result.error instanceof ApiError && result.error.status === 404) return <>{missing}</>
    return <div className="space-y-2"><Failure error={result.error} /><Button variant="secondary" onClick={result.retry}>Tentar novamente</Button></div>
  }
  if (result.pending) return <p role="status">Carregando…</p>
  return result.data === undefined ? null : <>{children(result.data)}</>
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="min-w-0 space-y-3 rounded-xl border border-line bg-surface p-4 sm:p-5"><h2 className="text-lg font-bold">{title}</h2>{children}</section>
}

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return <div className="min-w-0 space-y-4"><h1 className="text-2xl font-bold">{title}</h1>{children}</div>
}

export type CollectionData<T> = { data: T[]; meta?: { page: number; limit: number; total: number; pages: number }; periodo?: { fuso?: string }; resumo?: unknown } & ApiRecord

export function Collection<T extends ApiRecord>({ path, query = {}, paged = true, render, empty = 'Nenhum registro encontrado.' }: {
  path: string; query?: Query; paged?: boolean; render: (entry: T, zone: string) => ReactNode; empty?: string
}) {
  const key = JSON.stringify([path, query])
  const [paging, setPaging] = useState({ key, page: 1 })
  const page = paging.key === key ? paging.page : 1
  const result = useApiQuery<CollectionData<T>>(path, paged ? { ...query, page } : query)
  return <QueryResult result={result}>{({ data, meta, periodo, resumo }) => {
    const zone = periodo?.fuso || INSTITUTION_ZONE
    return <div className="space-y-3">
      {resumo != null && <Value value={resumo} zone={zone} />}
      {data.length ? <ul className="space-y-2">{data.map((entry, index) => <li key={entry.id ?? index} className="rounded-lg border border-line bg-surface p-3">{render(entry, zone)}</li>)}</ul> : <p className="rounded-lg border border-line p-4 text-sm">{empty}</p>}
      {meta && (meta.pages > 1 || page > 1) && <nav aria-label="Páginas" className="flex items-center gap-3"><Button variant="secondary" disabled={page <= 1} onClick={() => setPaging({ key, page: page - 1 })}>Anterior</Button><span>Página {page} de {Math.max(1, meta.pages)}</span><Button variant="secondary" disabled={page >= meta.pages} onClick={() => setPaging({ key, page: page + 1 })}>Próxima</Button></nav>}
    </div>
  }}</QueryResult>
}
