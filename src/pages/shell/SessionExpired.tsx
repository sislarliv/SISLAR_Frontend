import { TimerOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import StatusScreen from './StatusScreen'

export default function SessionExpired() {
  return (
    <StatusScreen icon={<TimerOff />} tone="bg-warn-soft text-warn-ink" title="Sua sessão expirou" actions={<Button to="/login" size="lg">Entrar novamente</Button>}>
      <p>Por segurança, o SISLAR encerra o acesso depois de um tempo sem uso. Seus dados salvos continuam guardados.</p>
      <p className="text-sm">Informações digitadas e não salvas podem ter sido perdidas.</p>
    </StatusScreen>
  )
}
