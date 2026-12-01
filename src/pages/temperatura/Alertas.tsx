import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { AlertTriangle, CheckCheck, Eye, ShieldCheck } from 'lucide-react'
import { Alert, Badge, Button, Card, EmptyState, ErrorState, NoPermission, SelectInput, Sheet, SkeletonList, Textarea, useToast } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useSupplyLoad } from '@/state/store'
import { fmtC } from '@/lib/supply'
import { staffName } from '@/data/staff'
import { formatDateTime } from '@/lib/format'
import type { TempAlert } from '@/lib/supply-types'

export function AlertStatusBadge({ status }: { status: TempAlert['status'] }) {
  if (status === 'aberto') return <Badge tone="danger" icon={<AlertTriangle />}>Aberto</Badge>
  if (status === 'reconhecido') return <Badge tone="warn" icon={<Eye />}>Reconhecido</Badge>
  return <Badge tone="ok" icon={<ShieldCheck />}>Resolvido</Badge>
}

export default function Alertas() {
  const { status, retry } = useSupplyLoad('temperatura')
  const [alerts] = useCollection('tempAlerts')
  const [equipment] = useCollection('equipment')
  const can = useCan()
  const { user } = useSession()
  const { ackAlert, resolveAlert } = useSupply()
  const toast = useToast()
  const [fStatus, setFStatus] = useState('')
  const [fEq, setFEq] = useState('')
  const [target, setTarget] = useState<TempAlert | null>(null)
  const [action, setAction] = useState('')
  const [err, setErr] = useState('')

  const list = useMemo(
    () => alerts.filter((a) => (!fStatus || a.status === fStatus) && (!fEq || a.equipmentId === fEq)).sort((a, b) => +new Date(b.at) - +new Date(a.at)),
    [alerts, fStatus, fEq],
  )

  if (!can('modulo.temperatura')) return <NoPermission what="os alertas de temperatura" />
  if (status === 'loading') return <SkeletonList count={3} lines={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  const allowed = can('temperatura.alertas')
  const lock = allowed ? undefined : 'Exige a permissão de tratar alertas'
  const eqName = (id: string) => equipment.find((e) => e.id === id)?.name ?? 'Equipamento'
  const byId = user?.id ?? ''

  const ack = async (a: TempAlert) => {
    const r = await ackAlert(a.id, byId)
    if (r.ok) toast.success('Alerta reconhecido', 'O reconhecimento ficou registrado no histórico.')
    else toast.error('Não foi possível reconhecer', r.error)
  }
  const resolve = async () => {
    if (!target) return
    const r = await resolveAlert(target.id, byId, action)
    if (!r.ok) return setErr(r.error)
    toast.success('Alerta resolvido', 'A ação corretiva foi registrada.')
    setTarget(null)
  }

  return (
    <div className="space-y-5">
      <Alert tone="info" title="Como funciona">
        Um alerta abre quando uma leitura sai da faixa configurada. Reconheça para indicar que alguém está cuidando e resolva descrevendo a ação corretiva realizada. O histórico não pode ser apagado nem editado. Este painel não recomenda condutas clínicas: siga os procedimentos operacionais da instituição.
      </Alert>
      {!allowed && <Alert tone="info" title="Somente consulta">Seu perfil pode ver os alertas, mas não reconhecer nem resolver.</Alert>}

      <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <SelectInput label="Situação" value={fStatus} onChange={(e) => setFStatus(e.target.value)} options={[{ value: '', label: 'Todas' }, { value: 'aberto', label: 'Abertos' }, { value: 'reconhecido', label: 'Reconhecidos' }, { value: 'resolvido', label: 'Resolvidos' }]} />
        <SelectInput label="Equipamento" value={fEq} onChange={(e) => setFEq(e.target.value)} options={[{ value: '', label: 'Todos' }, ...equipment.map((e) => ({ value: e.id, label: e.name }))]} />
      </div>

      {list.length === 0 ? (
        <EmptyState icon={<ShieldCheck />} title="Nenhum alerta encontrado" description={alerts.length === 0 ? "Nenhuma leitura saiu da faixa até agora." : "Ajuste os filtros para ver outros alertas."} />
      ) : (
        <ul className="space-y-3">
          {list.map((a) => (
            <li key={a.id} className="min-w-0">
              <Card className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/temperatura/equipamentos/${a.equipmentId}`} className="font-display text-lg font-bold text-ink underline-offset-4 hover:text-primary hover:underline">{eqName(a.equipmentId)}</Link>
                    <p className="text-sm text-ink-2">Leitura de {fmtC(a.valueC)} em {formatDateTime(a.at)}. Faixa permitida: {fmtC(a.minC)} a {fmtC(a.maxC)}.</p>
                  </div>
                  <AlertStatusBadge status={a.status} />
                </div>
                {(a.ackAt || a.resolvedAt) && (
                  <ul className="space-y-1 text-sm text-ink-2">
                    {a.ackAt && <li>Reconhecido por <strong className="text-ink">{a.ackById ? staffName(a.ackById) : 'profissional não identificado'}</strong> em {formatDateTime(a.ackAt)}.</li>}
                    {a.resolvedAt && <li>Resolvido por <strong className="text-ink">{a.resolvedById ? staffName(a.resolvedById) : 'profissional não identificado'}</strong> em {formatDateTime(a.resolvedAt)}.</li>}
                  </ul>
                )}
                {a.action && <p className="rounded-[var(--r-md)] bg-surface-2 p-3 text-sm text-ink"><strong>Ação corretiva:</strong> {a.action}</p>}
                {a.status !== 'resolvido' && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    {a.status === 'aberto' && <Button size="sm" variant="secondary" leftIcon={<Eye className="size-5" />} onClick={() => ack(a)} lockedReason={lock}>Reconhecer</Button>}
                    <Button size="sm" leftIcon={<CheckCheck className="size-5" />} onClick={() => { setTarget(a); setAction(''); setErr('') }} lockedReason={lock}>Resolver com ação corretiva</Button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={!!target} onClose={() => setTarget(null)} variant="drawer" title="Resolver alerta" description={target ? `${eqName(target.equipmentId)}: ${fmtC(target.valueC)} em ${formatDateTime(target.at)}` : undefined}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); resolve() }}>
          <Textarea label="Ação corretiva realizada" required rows={4} value={action} onChange={(e) => { setAction(e.target.value); setErr('') }} counter={{ value: action.trim().length, max: 500 }} maxLength={500} hint="Descreva o que foi feito (mín. 15 caracteres). Fica registrado e não pode ser alterado." error={err} data-autofocus />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setTarget(null)}>Cancelar</Button>
            <Button type="submit">Registrar resolução</Button>
          </div>
        </form>
      </Sheet>
    </div>
  )
}
