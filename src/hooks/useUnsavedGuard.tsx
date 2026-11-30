import { useEffect, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { ConfirmDialog } from '@/components/ui/overlay'

/**
 * Avisa antes de sair de um formulário com dados preenchidos.
 *   const guard = useUnsavedGuard(dirty && !saved)
 *   return <>{guard} ...form... </>
 * Ao salvar com sucesso, marque `saved` ANTES de navegar para não disparar o aviso.
 */
export function useUnsavedGuard(when: boolean): ReactNode {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => when && currentLocation.pathname !== nextLocation.pathname)
  useEffect(() => {
    if (!when) return
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault()
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [when])
  return (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      tone="warn"
      title="Sair sem salvar?"
      description="Você preencheu informações que ainda não foram salvas. Se sair agora, elas serão perdidas."
      confirmLabel="Sair sem salvar"
      cancelLabel="Continuar preenchendo"
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    />
  )
}
