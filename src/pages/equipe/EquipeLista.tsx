import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import type { Query } from '@/lib/api'
import type { NamedApiRecord } from '@/lib/types'
import { Form, Filters, field, selectField } from '@/components/ui/api-form'
import { Collection, Notice, Page, Panel, Value } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { specialtyField, workerKinds, workerStatus, workerFields } from './shared'

export default function EquipeLista({ kind }: { kind?: string }) {
  const can = useCan()
  const [query, setQuery] = useState<Query>({})
  const [saved, setSaved] = useState<string>()
  if (!can('equipe.visualizar')) return can('tarefas.visualizar') ? <Navigate to="/equipe/tarefas/minhas" replace /> : <Notice error>Seu perfil não pode consultar a equipe.</Notice>
  return <Page title="Colaboradores">
    {can('equipe.criar') && <Panel title="Novo colaborador"><Form title="Dados do colaborador" path="/colaboradores" fields={workerFields} initial={{ vinculo: kind ?? 'funcionario' }} onSaved={(row) => setSaved(row.id)} />
      {saved && <Link className="text-primary underline" to={`/equipe/colaboradores/${saved}`}>Abrir colaborador salvo</Link>}</Panel>}
    <Filters fields={[field('q', 'Nome, cargo ou setor'), selectField('vinculo', 'Vínculo', workerKinds), selectField('status', 'Situação', workerStatus), specialtyField(false)]} initial={{ vinculo: kind }} onChange={setQuery} />
    <Collection<NamedApiRecord> path="/colaboradores" query={{ vinculo: kind, ...query }} render={(row) => <Link className="text-primary underline" to={`/equipe/colaboradores/${row.id}`}>{row.nome} · <Value value={row.vinculo} /> · <Value value={row.status} /></Link>} />
  </Page>
}
