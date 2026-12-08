import { useState, useEffect } from 'react'
import { api, fetchAllPages, type Query } from '@/lib/api'
import { useApiQueryState } from '@/state/api-query'

export function useApiQuery<T>(path: string | null, query: Query = {}, all = false) {
  const { version } = useApiQueryState()
  const queryKey = JSON.stringify(query)
  const key = JSON.stringify([path, queryKey, all])
  const [result, setResult] = useState<{ key: string; data?: T; error?: unknown }>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    if (!path) return
    let current = true
    const params = JSON.parse(queryKey) as Query
    const request = all ? fetchAllPages(`/api${path}`, params).then((rows) => rows as T) : api<T>(`/api${path}`, { query: params })
    request.then(
      (data) => { if (current) setResult({ key, data }) },
      (error: unknown) => { if (current) setResult({ key, error }) },
    )
    return () => { current = false }
  }, [path, key, queryKey, all, version, attempt])
  const visible = path && result?.key === key ? result : undefined
  return { data: visible?.data, error: visible?.error, pending: !!path && !visible, retry: () => retry((value) => value + 1) }
}
