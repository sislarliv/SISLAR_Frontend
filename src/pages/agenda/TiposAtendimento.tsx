import { Link } from 'react-router'
import type { NamedApiRecord } from '@/lib/types'
import { Form } from '@/components/ui/api-form'
import { Collection, Notice, Page, Panel } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { typeFields, typeBody } from './tipos-atendimento'

export default function TiposAtendimento() {
  const can = useCan()
  if (!can('agenda.administrar')) return <Notice error>Seu perfil não pode administrar tipos de atendimento.</Notice>
  return <Page title="Tipos de atendimento">
    <Panel title="Novo tipo"><Form title="Configuração do tipo" path="/tipos-atendimento" fields={typeFields} transform={typeBody} initial={{ duracaoPadraoMin: 30, toleranciaRealizacaoMin: 60, exigeMotivoCancelamento: true, exigeMotivoReagendamento: true }} /></Panel>
    <Collection<NamedApiRecord> path="/tipos-atendimento" render={(item) => <Link className="text-primary underline" to={`/agenda/tipos/${item.id}`}>{item.nome} · {item.ativo ? 'Ativo' : 'Inativo'}</Link>} />
  </Page>
}
