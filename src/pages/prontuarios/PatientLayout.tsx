import { useState } from 'react'
import { Outlet, useLocation } from 'react-router'
import { AlertTriangle, ClipboardList, Download, HeartPulse, MoreHorizontal, NotebookPen, Paperclip, Phone, ShieldAlert, Users, UserRoundSearch, Info } from 'lucide-react'
import type { Patient, PatientAlert } from '@/lib/types'
import type { Permission } from '@/lib/permissions'
import { DENIED_REASON } from '@/lib/permissions'
import { ageFrom, formatDate } from '@/lib/format'
import { useCan } from '@/state/session'
import { usePatientRecords } from '@/state/store'
import { Avatar, Badge, Breadcrumbs, Button, Card, Disclosure, EmptyState, ReadOnlyNotice, Sheet, Tabs, useToast, type TabItem } from '@/components/ui'
import { PatientLine, PatientStatusBadge, PatientTagBadges, roomLabel, useParamPatient } from '@/components/domain/patient'

interface QuickAction {
  label: string
  to: string
  perm: Permission
  icon: React.ReactNode
}
const ACTIONS: QuickAction[] = [
  { label: 'Registrar evolução', to: 'evolucao/nova', perm: 'evolucao.create', icon: <NotebookPen className="size-5" /> },
  { label: 'Registrar pressão/glicemia', to: 'sinais-vitais?novo=1', perm: 'vitais.create', icon: <HeartPulse className="size-5" /> },
  { label: 'Adicionar ocorrência', to: 'ocorrencias?nova=1', perm: 'ocorrencia.create', icon: <AlertTriangle className="size-5" /> },
  { label: 'Anexar documento', to: 'documentos?anexar=1', perm: 'documento.upload', icon: <Paperclip className="size-5" /> },
  { label: 'Criar PAE', to: 'pae/novo', perm: 'pae.create', icon: <ClipboardList className="size-5" /> },
]

function alertTone(a: PatientAlert) {
  return a.kind === 'alergia' ? ('danger' as const) : a.kind === 'mobilidade' || a.kind === 'alimentacao' ? ('warn' as const) : ('neutral' as const)
}

function Contacts({ patient }: { patient: Patient }) {
  return (
    <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {patient.contacts.map((c) => (
        <li key={c.name} className="flex items-center justify-between gap-3 rounded-[var(--r-md)] bg-surface-2 p-3">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
              {c.name}
              {c.primary && <Badge tone="petrol">Contato principal</Badge>}
            </p>
            <p className="text-sm text-ink-3">{c.relation}</p>
          </div>
          <a href={`tel:${c.phone.replace(/\D/g, '')}`} className="inline-flex min-h-[var(--tap)] shrink-0 items-center gap-2 rounded-[var(--r-md)] px-3 font-semibold text-primary hover:bg-primary-soft" aria-label={`Ligar para ${c.name}, ${c.phone}`}>
            <Phone className="size-5" aria-hidden /> <span className="tabular-nums">{c.phone}</span>
          </a>
        </li>
      ))}
    </ul>
  )
}

export default function PatientLayout() {
  const patient = useParamPatient()
  const { pathname } = useLocation()
  const can = useCan()
  const toast = useToast()
  const records = usePatientRecords(patient?.id)
  const [more, setMore] = useState(false)

  if (!patient) {
    return (
      <div>
        <Breadcrumbs items={[{ label: 'Prontuários', to: '/prontuarios' }, { label: 'Morador não encontrado' }]} />
        <div className="mt-6">
          <EmptyState icon={<UserRoundSearch />} title="Não encontramos este morador" description="O endereço pode estar incorreto ou o cadastro não está disponível. Volte à lista de prontuários e busque pelo nome." action={<Button to="/prontuarios">Ver prontuários</Button>} />
        </div>
      </div>
    )
  }

  const base = `/prontuarios/${patient.id}`
  const isForm = /\/(nova|corrigir)\/?$/.test(pathname) || pathname.includes('/pae/novo')
  const openOcc = records.occurrences.filter((o) => o.status !== 'encerrada').length
  const activePae = records.paes.filter((p) => p.status === 'ativo' || p.status === 'em_revisao').length

  const tabs: (TabItem & { perm: Permission })[] = [
    { id: 'resumo', label: 'Resumo', to: base, end: true, perm: 'prontuario.view' },
    { id: 'dados', label: 'Dados assistenciais', to: `${base}/dados`, perm: 'prontuario.view' },
    { id: 'evolucao', label: 'Linha evolutiva', to: `${base}/evolucao`, perm: 'evolucao.view' },
    { id: 'vitais', label: 'Sinais vitais', to: `${base}/sinais-vitais`, perm: 'vitais.view' },
    { id: 'docs', label: 'Documentos', to: `${base}/documentos`, perm: 'documento.view' },
    { id: 'atend', label: 'Atendimentos', to: `${base}/atendimentos`, perm: 'prontuario.view' },
    { id: 'occ', label: 'Ocorrências', to: `${base}/ocorrencias`, perm: 'ocorrencia.view', count: openOcc || undefined },
    { id: 'planos', label: 'Planos de cuidado', to: `${base}/planos`, perm: 'plano.view' },
    { id: 'pae', label: 'PAE', to: `${base}/pae`, perm: 'pae.view', count: activePae || undefined },
    { id: 'pop', label: 'POP aplicáveis', to: `${base}/pop`, perm: 'pop.view' },
  ]
  const visibleTabs = tabs.filter((t) => can(t.perm)).map(({ perm, ...t }) => (void perm, t))

  const canAny = ACTIONS.some((a) => can(a.perm))
  const primary = ACTIONS.find((a) => can(a.perm)) ?? ACTIONS[0]
  const exportFicha = () => toast.info('Exportação simulada', 'Nesta demonstração a ficha não é gerada. Na versão final, o arquivo seguirá as regras de proteção de dados da instituição.')

  const actionButton = (a: QuickAction, variant: 'primary' | 'secondary', block?: boolean) => (
    <Button key={a.label} to={`${base}/${a.to}`} variant={variant} size="md" block={block} leftIcon={a.icon} lockedReason={can(a.perm) ? undefined : DENIED_REASON}>
      {a.label}
    </Button>
  )

  if (isForm) {
    return (
      <div>
        <div className="mb-3">
          <Breadcrumbs items={[{ label: 'Prontuários', to: '/prontuarios' }, { label: patient.name, to: base }, { label: 'Novo registro' }]} />
        </div>
        {pathname.includes('/pae/novo') && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <PatientLine patient={patient} />
            <PatientStatusBadge status={patient.status} />
          </div>
        )}
        <Outlet />
      </div>
    )
  }

  const critical = patient.alerts

  return (
    <div>
      <div className="mb-3">
        <Breadcrumbs items={[{ label: 'Prontuários', to: '/prontuarios' }, { label: patient.name }]} />
      </div>

      <Card pad={false} className="mb-4 overflow-hidden">
        <div aria-hidden className="relative h-16 bg-[image:var(--grad-hero)] bg-petrol-800 sm:h-20"><div className="absolute -right-8 -top-10 size-40 rounded-full border-[22px] border-white/10" /></div>
        <div className="p-5 sm:p-7">
        <div className="flex items-start gap-3 sm:gap-4">
          <div className="shrink-0 self-start sm:hidden"><Avatar name={patient.name} size="lg" /></div>
          <div className="hidden shrink-0 self-start sm:block"><Avatar name={patient.name} size="xl" /></div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display text-xl font-extrabold leading-tight text-ink sm:text-3xl">{patient.name}</h1>
                <p className="mt-1 text-base text-ink-2">
                  Tratamento: <strong>{patient.treatment}</strong> · {ageFrom(patient.birthDate)} anos · <span className="whitespace-nowrap">{patient.code}</span>
                </p>
                <p className="text-base text-ink-2">{roomLabel(patient)}</p>
                <p className="hidden text-sm text-ink-3 sm:block">Acolhido(a) em {formatDate(patient.admissionDate)} · dados demonstrativos</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <PatientStatusBadge status={patient.status} />
              <PatientTagBadges tags={patient.tags} />
            </div>
            {critical.length > 0 && (
              <div className="mt-3">
                <p className="mb-1.5 text-sm font-bold text-ink-2">Alertas assistenciais</p>
                <div className="flex flex-wrap gap-2">
                  {critical.map((a) => (
                    <Badge key={a.id} tone={alertTone(a)} icon={a.kind === 'alergia' ? <ShieldAlert /> : <Info />} className={a.kind === 'alergia' ? 'ring-2 ring-danger/50' : undefined}>
                      {a.label}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 border-t border-line pt-3 sm:mt-4 sm:pt-4">
          <div className="md:hidden">
            <Disclosure title="Contatos importantes" icon={<Users />} summary={`${patient.contacts[0].name} · ${patient.contacts[0].relation}`}>
              <Contacts patient={patient} />
            </Disclosure>
          </div>
          <div className="hidden md:block">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-ink-2">
              <Users className="size-4" aria-hidden /> Contatos importantes
            </p>
            <Contacts patient={patient} />
          </div>
        </div>

        <div className="mt-4 border-t border-line pt-4">
          {!canAny ? (
            <ReadOnlyNotice>Seu perfil pode apenas consultar este prontuário. Ações de registro estão indisponíveis.</ReadOnlyNotice>
          ) : (
            <>
              <div className="hidden flex-wrap gap-2 md:flex">
                {actionButton(primary, 'primary')}
                {ACTIONS.filter((a) => a !== primary).map((a) => actionButton(a, 'secondary'))}
                {can('ficha.export') && (
                  <Button variant="ghost" leftIcon={<Download className="size-5" />} onClick={exportFicha}>
                    Exportar ficha
                  </Button>
                )}
              </div>
              <div className="flex min-w-0 gap-2 md:hidden">
                {actionButton(primary, 'primary', true)}
                <Button variant="secondary" leftIcon={<MoreHorizontal className="size-5" />} onClick={() => setMore(true)} className="shrink-0 px-3" aria-label="Mais ações">
                  <span className="sr-only">Mais ações</span>
                </Button>
              </div>
              <Sheet open={more} onClose={() => setMore(false)} title="Mais ações" description={`Para ${patient.treatment}`}>
                <div className="flex flex-col gap-2">
                  {ACTIONS.filter((a) => a !== primary).map((a) => actionButton(a, 'secondary', true))}
                  {can('ficha.export') && (
                    <Button
                      variant="ghost"
                      block
                      leftIcon={<Download className="size-5" />}
                      onClick={() => {
                        setMore(false)
                        exportFicha()
                      }}
                    >
                      Exportar ficha
                    </Button>
                  )}
                </div>
              </Sheet>
            </>
          )}
        </div>
        </div>
      </Card>

      <div className="mb-5">
        <Tabs label={`Áreas do prontuário de ${patient.treatment}`} items={visibleTabs} />
      </div>

      <Outlet />
    </div>
  )
}
