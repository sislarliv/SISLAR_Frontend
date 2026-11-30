import { useParams } from 'react-router'
import { Hammer } from 'lucide-react'
import { getModule } from '@/data/modules'
import { useSession } from '@/state/session'
import { Alert, EmptyState, NoPermission } from '@/components/ui/feedback'
import { Badge } from '@/components/ui/display'
import { PageHeader } from '@/components/ui/nav'
import { Button } from '@/components/ui/button'

export default function ModulePlaceholder() {
  const { moduleId } = useParams()
  const { can } = useSession()
  const mod = getModule(moduleId)
  if (!mod) return <EmptyState title="Módulo não encontrado" description="Esse módulo não existe no SISLAR." action={<Button to="/">Ir para o início</Button>} />
  if (!can(`modulo.${mod.id}`)) return <NoPermission what={`o módulo ${mod.label}`} />
  return (
    <>
      <PageHeader title={mod.label} eyebrow={`${mod.epic} · ${mod.group}`} description={mod.description} actions={<Badge tone="warn" icon={<Hammer />}>Em desenvolvimento</Badge>} />
      <Alert tone="info" title="Este módulo pertence a outro grupo de trabalho">
        A estrutura de navegação já existe para o SISLAR parecer um produto único, mas as telas deste módulo ainda serão construídas e integradas pelo grupo responsável.
      </Alert>
      <div className="mt-6">
        <EmptyState icon={<Hammer />} title="Módulo em desenvolvimento" description="Quando estiver pronto, ele aparecerá aqui com o mesmo padrão visual e as mesmas regras de acesso do restante do sistema." action={<Button to="/" variant="secondary">Voltar ao início</Button>} />
      </div>
    </>
  )
}
