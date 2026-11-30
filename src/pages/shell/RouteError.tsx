import { TriangleAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'
import StatusScreen from './StatusScreen'

/** Tela exibida quando uma página falha ao renderizar, no lugar de uma tela em branco. */
export default function RouteError() {
  return (
    <StatusScreen
      icon={<TriangleAlert />}
      tone="bg-warn-soft text-warn-ink"
      title="Algo não saiu como esperado"
      actions={
        <>
          <Button onClick={() => window.location.reload()}>Recarregar a página</Button>
          <Button variant="secondary" onClick={() => window.location.assign('/')}>Ir para o início</Button>
        </>
      }
    >
      <p>Esta tela encontrou um problema e foi interrompida. Nenhum dado foi apagado.</p>
      <p>Se o problema continuar, avise a coordenação.</p>
    </StatusScreen>
  )
}
