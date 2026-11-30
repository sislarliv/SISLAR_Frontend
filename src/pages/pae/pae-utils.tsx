import { useMemo, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { AlertTriangle, CheckCircle2, CircleDashed, FileEdit, Lock, PlayCircle, RefreshCw, Clock3, Archive, BadgeCheck } from 'lucide-react'
import type { Pae, PaeAction, PaeActionStatus, PaeStatus, PaeTemplate, PaeTemplateStatus } from '@/lib/types'
import { PATIENTS } from '@/data/patients'
import { STAFF, staffName } from '@/data/staff'
import { diffDays } from '@/lib/format'
import { Badge, type Tone } from '@/components/ui/display'
import { Button } from '@/components/ui/button'
import { SearchSelect } from '@/components/ui/form'
import { Sheet } from '@/components/ui/overlay'
import { useCollection } from '@/state/store'

export const delay = (ms = 800) => new Promise<void>((r) => setTimeout(r, ms))

/** Status efetivo da ação: "atrasada" é derivada quando o prazo passou e a ação não foi concluída. */
export function effStatus(a: PaeAction): PaeActionStatus {
  if (a.status === 'concluida') return 'concluida'
  return diffDays(a.dueDate) < 0 ? 'atrasada' : a.status === 'atrasada' ? 'pendente' : a.status
}

export function paeProgress(p: Pick<Pae, 'actions'>) {
  const total = p.actions.length
  const done = p.actions.filter((a) => a.status === 'concluida').length
  return { total, done, pct: total ? Math.round((done / total) * 100) : 0 }
}
export const lateActions = (p: Pick<Pae, 'actions' | 'status'>) => (p.status === 'ativo' || p.status === 'em_revisao' ? p.actions.filter((a) => effStatus(a) === 'atrasada') : [])
export function nextAction(p: Pick<Pae, 'actions'>): PaeAction | undefined {
  return p.actions.filter((a) => a.status !== 'concluida').sort((a, b) => +new Date(a.dueDate) - +new Date(b.dueDate))[0]
}
export const staffNames = (ids: string[]) => (ids.length ? ids.map(staffName).join(', ') : 'Sem responsável definido')
export const patientById = (id: string) => PATIENTS.find((p) => p.id === id)

export const PAE_STATUS_LABEL: Record<PaeStatus, string> = { rascunho: 'Rascunho', ativo: 'Ativo', em_revisao: 'Em revisão', encerrado: 'Encerrado' }
const PAE_STATUS: Record<PaeStatus, { tone: Tone; icon: ReactNode }> = {
  rascunho: { tone: 'neutral', icon: <FileEdit /> },
  ativo: { tone: 'ok', icon: <PlayCircle /> },
  em_revisao: { tone: 'warn', icon: <RefreshCw /> },
  encerrado: { tone: 'petrol', icon: <Lock /> },
}
export function PaeStatusBadge({ status }: { status: PaeStatus }) {
  return (
    <Badge tone={PAE_STATUS[status].tone} icon={PAE_STATUS[status].icon}>
      {PAE_STATUS_LABEL[status]}
    </Badge>
  )
}

export const ACTION_STATUS_LABEL: Record<PaeActionStatus, string> = { pendente: 'Pendente', andamento: 'Em andamento', concluida: 'Concluída', atrasada: 'Atrasada' }
const ACTION_STATUS: Record<PaeActionStatus, { tone: Tone; icon: ReactNode }> = {
  pendente: { tone: 'neutral', icon: <CircleDashed /> },
  andamento: { tone: 'teal', icon: <Clock3 /> },
  concluida: { tone: 'ok', icon: <CheckCircle2 /> },
  atrasada: { tone: 'danger', icon: <AlertTriangle /> },
}
export function ActionStatusBadge({ status }: { status: PaeActionStatus }) {
  return (
    <Badge tone={ACTION_STATUS[status].tone} icon={ACTION_STATUS[status].icon}>
      {ACTION_STATUS_LABEL[status]}
    </Badge>
  )
}

export const TEMPLATE_STATUS_LABEL: Record<PaeTemplateStatus, string> = { vigente: 'Vigente', rascunho: 'Rascunho', arquivado: 'Arquivado' }
const TEMPLATE_STATUS: Record<PaeTemplateStatus, { tone: Tone; icon: ReactNode }> = {
  vigente: { tone: 'ok', icon: <BadgeCheck /> },
  rascunho: { tone: 'neutral', icon: <FileEdit /> },
  arquivado: { tone: 'petrol', icon: <Archive /> },
}
export function TemplateStatusBadge({ status }: { status: PaeTemplateStatus }) {
  return (
    <Badge tone={TEMPLATE_STATUS[status].tone} icon={TEMPLATE_STATUS[status].icon}>
      {TEMPLATE_STATUS_LABEL[status]}
    </Badge>
  )
}

export const FIELD_TYPE_LABEL = { texto: 'Texto curto', texto_longo: 'Texto longo', selecao: 'Seleção', data: 'Data', numero: 'Número', sim_nao: 'Sim ou não' } as const

export const staffOptions = STAFF.filter((s) => s.profile !== 'admin' && s.profile !== 'recepcao' && s.profile !== 'estoque').map((s) => ({ value: s.id, label: s.name, description: s.roleLabel }))

/** Escolha de idoso (e modelo, quando não informado) antes de abrir o formulário de criação. */
export function StartPaeSheet({ open, onClose, templateId }: { open: boolean; onClose: () => void; templateId?: string }) {
  const nav = useNavigate()
  const [templates] = useCollection('paeTemplates')
  const [patientId, setPatientId] = useState('')
  const [tpl, setTpl] = useState(templateId ?? '')
  const [err, setErr] = useState<{ p?: string; t?: string }>({})
  const vigentes = useMemo(() => templates.filter((t) => t.status === 'vigente'), [templates])
  const patientOptions = useMemo(() => PATIENTS.map((p) => ({ value: p.id, label: p.name, description: `Ala ${p.wing} · Quarto ${p.room}` })), [])
  const go = () => {
    const e = { p: patientId ? undefined : 'Escolha o idoso que terá o PAE.', t: tpl ? undefined : 'Escolha um modelo vigente.' }
    setErr(e)
    if (e.p || e.t) return
    onClose()
    nav(`/prontuarios/${patientId}/pae/novo?modelo=${tpl}`)
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Criar PAE"
      description="Escolha o idoso e o modelo. Na próxima etapa você preenche os dados do plano."
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={go}>Continuar</Button>
        </div>
      }
    >
      <div className="space-y-4 pb-24">
        <SearchSelect label="Idoso" required options={patientOptions} value={patientId} onChange={setPatientId} placeholder="Selecione o idoso" searchPlaceholder="Buscar pelo nome" error={err.p} />
        {templateId ? (
          <p className="rounded-[var(--r-md)] bg-surface-2 p-3 text-sm text-ink-2">
            Modelo escolhido: <strong className="text-ink">{templates.find((t) => t.id === templateId)?.name}</strong>
          </p>
        ) : (
          <SearchSelect label="Modelo" required options={vigentes.map((t) => ({ value: t.id, label: t.name, description: `Versão ${t.version} · ${t.actions.length} ações` }))} value={tpl} onChange={setTpl} placeholder="Selecione o modelo" error={err.t} hint="Apenas modelos vigentes aparecem aqui." />
        )}
      </div>
    </Sheet>
  )
}

export function templateName(templates: PaeTemplate[], id: string) {
  return templates.find((t) => t.id === id)?.name ?? 'Modelo removido'
}

export function PaeMeta({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink-2">{children}</p>
}
