import { Link } from 'react-router'
import type { NamedApiRecord } from '@/lib/types'
import { Form } from '@/components/ui/api-form'
import { Collection, Page, Panel } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { name } from './shared'

export default function Especialidades() {
  const can = useCan()
  return <Page title="Especialidades">
    {can('equipe.administrar') && <Panel title="Nova especialidade"><Form title="Cadastrar especialidade" path="/especialidades" fields={[name]} /></Panel>}
    <Collection<NamedApiRecord> path="/especialidades" render={(row) => <div className="space-y-2">
      <Link className="text-primary underline" to={`/equipe/especialidades/${row.id}`}>{row.nome} · {row.ativo ? 'Ativa' : 'Inativa'}</Link>
    </div>} />
  </Page>
}
