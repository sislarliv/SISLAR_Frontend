import { useState } from 'react'
import { Link } from 'react-router'
import { api } from '@/lib/api'
import type { NamedApiRecord } from '@/lib/types'
import { Form, field, instantField, textField } from '@/components/ui/api-form'
import { useCan } from '@/state/session'
import { useApiQuery } from '@/hooks/useApiQuery'
import { clinicalCategories, duration, typeField } from './shared'
import { workerField } from '@/pages/equipe/shared'
import { personField } from '@/pages/idosos/fields'

export default function AgendamentoForm() {
  const [saved, setSaved] = useState<string>()
  const [resident, setResident] = useState('')
  const [typeId, setTypeId] = useState('')
  const can = useCan()
  const types = useApiQuery<NamedApiRecord[]>('/tipos-atendimento', { ativo: true }, true)
  const category = types.data?.find((type) => type.id === typeId)?.categoria
  return <>
    <Form title="Dados do agendamento" path="/agendamentos" fields={[
      personField, typeField, workerField(), instantField('inicio', 'Início no fuso da instituição', true), duration,
      field('local', 'Local', { required: clinicalCategories.includes(String(category)) }), textField('observacoes', 'Observações'),
      ...(resident && category === 'fisioterapia' && can('fisioterapia.visualizar')
        ? [field('planoFisioterapiaId', 'Plano ativo do idoso', { source: `/idosos/${resident}/planos-fisioterapia`, query: { situacao: 'ativo' } })] : []),
    ]} onFieldChange={(name, value) => {
      if (name === 'idosoId') setResident(value)
      if (name === 'tipoId') setTypeId(value)
    }} preview={(body) => api('/api/agendamentos/verificar-conflitos', { method: 'POST', body })}
      onSaved={(result) => setSaved(result.id)} />
    {saved && <Link className="mt-2 inline-block text-primary underline" to={`/agenda/${saved}`}>Abrir agendamento salvo</Link>}
  </>
}
