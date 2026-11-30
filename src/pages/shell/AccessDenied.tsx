import { ShieldX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import StatusScreen from './StatusScreen'

export default function AccessDenied() {
  return (
    <StatusScreen icon={<ShieldX />} tone="bg-danger-soft text-danger-ink" title="Acesso negado" actions={<><Button to="/" size="lg">Ir para o início</Button><Button to="/login" variant="secondary" size="lg">Entrar com outro perfil</Button></>}>
      <p>Você não tem permissão para acessar esta área. Cada perfil acessa apenas as áreas ligadas à sua função.</p>
      <p className="text-sm">Se acredita que deveria ter acesso, fale com a administração do Lar.</p>
    </StatusScreen>
  )
}
