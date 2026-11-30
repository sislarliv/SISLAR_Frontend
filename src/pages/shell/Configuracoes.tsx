import { Link } from 'react-router'
import { Accessibility, ChevronRight, DatabaseZap, UserCog, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/display'
import { PageHeader } from '@/components/ui/nav'
import { NoPermission } from '@/components/ui/feedback'
import { useA11y } from '@/state/a11y'
import { useSession } from '@/state/session'
import type { Permission } from '@/lib/permissions'

const rowCls = 'flex h-full w-full items-start gap-4 text-left'
function Item({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] bg-primary-soft text-primary" aria-hidden><Icon className="size-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg font-bold text-ink">{title}</span>
        <span className="mt-0.5 block text-ink-2">{text}</span>
      </span>
      <ChevronRight className="mt-3 size-5 shrink-0 text-ink-3" aria-hidden />
    </>
  )
}

export default function Configuracoes() {
  const { can } = useSession()
  const { openPanel } = useA11y()
  const links: { perm: Permission; to: string; icon: LucideIcon; title: string; text: string }[] = [
    { perm: 'dados.import', to: '/configuracoes/importacao', icon: DatabaseZap, title: 'Importação de dados', text: 'Carregue planilhas CSV para cadastrar estoque inicial ou leituras de temperatura em lote.' },
    { perm: 'usuarios.manage', to: '/usuarios', icon: UserCog, title: 'Usuários e funções', text: 'Cadastre pessoas e defina o que cada função pode acessar.' },
  ]
  const allowed = links.filter((l) => can(l.perm))
  if (!allowed.length) return <NoPermission what="as configurações" />
  return (
    <>
      <PageHeader title="Configurações" description="Ajustes e ferramentas de administração do SISLAR." />
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {allowed.map((l) => (
          <li key={l.to}>
            <Card className="lift h-full" pad>
              <Link to={l.to} className={rowCls}><Item icon={l.icon} title={l.title} text={l.text} /></Link>
            </Card>
          </li>
        ))}
        <li>
          <Card className="lift h-full" pad>
            <button type="button" onClick={() => openPanel('a11y')} className={rowCls}><Item icon={Accessibility} title="Acessibilidade" text="Tamanho do texto, contraste e outras preferências de leitura." /></button>
          </Card>
        </li>
      </ul>
    </>
  )
}
