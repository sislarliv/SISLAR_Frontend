import type { ReactNode } from 'react'
import { Link, Outlet, useParams } from 'react-router'
import { ArrowLeft, Bed, Hospital, Eye, HeartPulse, ShieldCheck, Droplet, Activity, Clock, Sparkles } from 'lucide-react'
import type { Patient, PatientStatus, PatientTag } from '@/lib/types'
import { getPatient, STATUS_LABEL } from '@/data/patients'
import { ageFrom, cx } from '@/lib/format'
import { Avatar, Badge, type Tone } from '@/components/ui/display'
import { NoPermission } from '@/components/ui/feedback'
import { useSession } from '@/state/session'
import type { Permission } from '@/lib/permissions'

export const useParamPatient = (): Patient | undefined => getPatient(useParams().patientId)

const STATUS_TONE: Record<PatientStatus, { tone: Tone; icon: ReactNode }> = {
  estavel: { tone: 'ok', icon: <ShieldCheck /> },
  observacao: { tone: 'warn', icon: <Eye /> },
  cuidado_especial: { tone: 'orange', icon: <HeartPulse /> },
  hospital: { tone: 'danger', icon: <Hospital /> },
}
export function PatientStatusBadge({ status }: { status: PatientStatus }) {
  const s = STATUS_TONE[status]
  return (
    <Badge tone={s.tone} icon={s.icon}>
      {STATUS_LABEL[status]}
    </Badge>
  )
}

const TAGS: Record<PatientTag, { label: string; tone: Tone; icon: ReactNode }> = {
  diabetes: { label: 'Acompanha glicemia', tone: 'teal', icon: <Droplet /> },
  hipertensao: { label: 'Acompanha pressão', tone: 'teal', icon: <Activity /> },
  sem_registro_recente: { label: 'Sem registro recente', tone: 'warn', icon: <Clock /> },
  novo_morador: { label: 'Novo morador', tone: 'petrol', icon: <Sparkles /> },
}
export function PatientTagBadges({ tags }: { tags: PatientTag[] }) {
  return (
    <>
      {tags.map((t) => (
        <Badge key={t} tone={TAGS[t].tone} icon={TAGS[t].icon}>
          {TAGS[t].label}
        </Badge>
      ))}
    </>
  )
}

export const roomLabel = (p: Patient) => `${p.wing} · Quarto ${p.room} · Leito ${p.bed}`

/** Linha compacta: avatar, nome, idade e localização. */
export function PatientLine({ patient, size = 'md', className }: { patient: Patient; size?: 'sm' | 'md' | 'lg'; className?: string }) {
  return (
    <div className={cx('flex min-w-0 items-center gap-3', className)}>
      <Avatar name={patient.name} size={size} />
      <div className="min-w-0">
        <p className="truncate font-display font-bold text-ink">{patient.name}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
          <span>{ageFrom(patient.birthDate)} anos</span>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1">
            <Bed className="size-4" aria-hidden /> {patient.wing} {patient.room}/{patient.bed}
          </span>
        </p>
      </div>
    </div>
  )
}

/** Faixa de contexto para telas de formulário: mantém claro de quem é o registro. */
export function PatientContextBar({ patient, backTo, backLabel = 'Voltar ao prontuário' }: { patient: Patient; backTo?: string; backLabel?: string }) {
  return (
    <div data-surface className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-lg)] border border-line bg-surface p-3 shadow-1">
      <PatientLine patient={patient} />
      <div className="flex items-center gap-2">
        <PatientStatusBadge status={patient.status} />
        <Link to={backTo ?? `/prontuarios/${patient.id}`} className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-[var(--r-md)] px-3 font-semibold text-primary hover:bg-primary-soft">
          <ArrowLeft className="size-5" aria-hidden /> {backLabel}
        </Link>
      </div>
    </div>
  )
}

/** Mostra os filhos somente se o perfil tiver a permissão. */
export function Can({ perm, children, fallback = null }: { perm: Permission; children: ReactNode; fallback?: ReactNode }) {
  const { can } = useSession()
  return <>{can(perm) ? children : fallback}</>
}

/** Guarda de rota: renderiza <Outlet/> (ou children) somente com a permissão. */
export function RequirePermission({ perm, what, children }: { perm: Permission; what?: string; children?: ReactNode }) {
  const { can } = useSession()
  if (!can(perm)) return <NoPermission what={what} />
  return <>{children ?? <Outlet />}</>
}
