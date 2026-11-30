import { AlertTriangle, CheckCircle2, Clock, FileEdit, RefreshCw } from 'lucide-react'
import { Badge } from '@/components/ui'
import { diffDays } from '@/lib/format'
import { popValidity } from '@/data/pop'
import type { Pop } from '@/lib/types'

export type Validity = ReturnType<typeof popValidity>

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export const POP_CATEGORIES = ['Enfermagem', 'Segurança do morador', 'Alimentação', 'Higiene e limpeza', 'Emergência', 'Farmácia', 'Administrativo', 'Fisioterapia', 'Odontologia']

export const POP_MODULES = ['Prontuário', 'Evolução de enfermagem', 'Sinais vitais', 'Ocorrências', 'Documentos', 'PAE', 'Farmácia e medicação', 'Estoque', 'Agenda', 'Emergências', 'Visitas']

export const daysLeft = (p: Pick<Pop, 'validUntil'>) => diffDays(p.validUntil)

export function PopValidityBadge({ pop }: { pop: Pick<Pop, 'validUntil' | 'status'> }) {
  const v = popValidity(pop)
  const n = daysLeft(pop)
  if (v === 'vigente') return <Badge tone="ok" icon={<CheckCircle2 />}>Vigente</Badge>
  if (v === 'vencendo') return <Badge tone="warn" icon={<Clock />}>{n === 0 ? 'Vence hoje' : n === 1 ? 'Vence em 1 dia' : `Vence em ${n} dias`}</Badge>
  if (v === 'vencido') return <Badge tone="danger" icon={<AlertTriangle />}>Vencido</Badge>
  return <Badge tone="neutral" icon={<FileEdit />}>Rascunho</Badge>
}

export function PopStatusBadge({ status }: { status: Pop['status'] }) {
  if (status === 'em_revisao') return <Badge tone="orange" icon={<RefreshCw />}>Em revisão</Badge>
  return null
}

export const STATUS_LABEL: Record<Pop['status'], string> = { rascunho: 'Rascunho', vigente: 'Vigente', em_revisao: 'Em revisão' }
