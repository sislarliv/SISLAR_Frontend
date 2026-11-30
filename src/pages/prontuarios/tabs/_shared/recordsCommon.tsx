import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useDemo } from '@/state/demo'

/**
 * Fluxo de salvamento simulado (~800ms). Com "Simular falha" ativa, o salvamento falha
 * e NENHUM dado é alterado (apply não é chamado).
 */
export function useSaveFlow() {
  const { forceError, slow } = useDemo()
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const run = useCallback(
    (apply: () => void, onDone?: () => void) => {
      setFailed(false)
      setSaving(true)
      timer.current = setTimeout(
        () => {
          setSaving(false)
          if (forceError) {
            setFailed(true)
            return
          }
          apply()
          onDone?.()
        },
        slow ? 2400 : 800,
      )
    },
    [forceError, slow],
  )
  const reset = useCallback(() => setFailed(false), [])
  return { saving, failed, run, reset }
}

/** Abre automaticamente quando `?param=1` está na URL; ao fechar, limpa o parâmetro. */
export function useFlagParam(name: string): [boolean, () => void, () => void] {
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState(() => params.has(name))
  useEffect(() => {
    if (params.has(name)) setOpen(true)
  }, [params, name])
  const close = useCallback(() => {
    setOpen(false)
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        n.delete(name)
        return n
      },
      { replace: true },
    )
  }, [name, setParams])
  const show = useCallback(() => setOpen(true), [])
  return [open, close, show]
}
