import { useState } from 'react'
import { Link } from 'react-router'
import { today } from '@/lib/institution-time'
import { Form } from '@/components/ui/api-form'
import { Notice, Page, Panel } from '@/components/ui/api-data'
import { useCan } from '@/state/session'
import { personField } from '@/pages/idosos/fields'
import { create, base, planFields } from './shared'

export default function FisioNovo() {
  const can = useCan()
  const [saved, setSaved] = useState<string>()
  if (!can(create)) return <Notice error>Seu perfil não pode criar planos de fisioterapia.</Notice>
  return <Page title="Novo plano de fisioterapia"><Panel title="Dados do plano">
    <Form title="Cadastrar plano" path={base} fields={[personField, ...planFields]} initial={{ dataInicio: today(), situacao: 'ativo', frequenciaSemanal: 2 }} onSaved={(row) => setSaved(row.id)} />
    {saved && <Link className="text-primary underline" to={`/fisioterapia/${saved}`}>Abrir plano salvo</Link>}
  </Panel></Page>
}
