import { useCallback, useEffect, useState } from 'react'
import { useDemo } from '@/state/demo'

const loaded = new Set<string>()

/**
 * Simula o ciclo de uma chamada à API (carregando → pronto | erro) para que cada tela
 * exiba skeleton e estado de erro. Na integração real, troque por React Query/SWR.
 *
 *   const { status, retry } = useLoadState(`timeline:${patientId}`)
 *   if (status === 'loading') return <SkeletonList />
 *   if (status === 'error') return <ErrorState onRetry={retry} />
 *
 * Depois da primeira carga, a mesma chave abre instantaneamente (como cache).
 * Use `deps` extras (ex.: filtros) em `key` se quiser recarregar ao mudar.
 */
export function useLoadState(key: string, ms = 550): { status: 'loading' | 'ready' | 'error'; retry: () => void } {
  const { forceError, slow } = useDemo()
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(() => (loaded.has(key) && !forceError ? 'ready' : 'loading'))
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (loaded.has(key) && !forceError && nonce === 0) {
      setStatus('ready')
      return
    }
    setStatus('loading')
    const t = setTimeout(() => {
      if (forceError) setStatus('error')
      else {
        loaded.add(key)
        setStatus('ready')
      }
    }, slow ? ms * 4 : ms)
    return () => clearTimeout(t)
  }, [key, nonce, forceError, slow, ms])

  const retry = useCallback(() => {
    loaded.delete(key)
    setNonce((n) => n + 1)
  }, [key])
  return { status, retry }
}
