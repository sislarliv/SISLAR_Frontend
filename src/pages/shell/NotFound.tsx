import { Compass } from 'lucide-react'
import { Button } from '@/components/ui/button'
import StatusScreen from './StatusScreen'

export default function NotFound() {
  return (
    <StatusScreen icon={<Compass />} tone="bg-primary-soft text-primary" title="Página não encontrada" actions={<Button to="/" size="lg">Ir para o início</Button>}>
      <p>O endereço que você abriu não existe ou foi movido. Use o menu para continuar.</p>
    </StatusScreen>
  )
}
