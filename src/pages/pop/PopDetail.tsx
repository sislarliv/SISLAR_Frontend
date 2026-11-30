import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { CalendarClock, CheckCheck, Eye, FilePlus2, ListTree, Pencil, Printer, Send, FileText, History } from 'lucide-react'
import {
  Alert, Badge, Breadcrumbs, Button, Card, ConfirmDialog, EmptyState, ErrorState, KeyValue, SectionTitle, Sheet, SkeletonList, Tabs, TextInput, Textarea, Timeline, TimelineItem, useToast,
} from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { DENIED_REASON } from '@/lib/permissions'
import { cx, dateInputOffset, formatDate, formatDateTime } from '@/lib/format'
import { staffName } from '@/data/staff'
import { isConsultable, popValidity } from '@/data/pop'
import type { Pop, PopSection, PopVersion } from '@/lib/types'
import { daysLeft, PopStatusBadge, PopValidityBadge } from './shared'

const isSteps = (s: PopSection) => /passo|rotina/i.test(s.title)

function SectionBody({ s, index }: { s: PopSection; index: number }) {
  return (
    <section id={`sec-${s.id}`} aria-labelledby={`h-${s.id}`} className="scroll-mt-24">
      <h3 id={`h-${s.id}`} className="font-display text-xl font-bold text-ink sm:text-2xl">
        <span className="mr-2 text-ink-3">{index + 1}.</span>
        {s.title}
      </h3>
      {isSteps(s) ? (
        <ol className="mt-4 space-y-4">
          {s.items.map((it, i) => (
            <li key={i} className="flex gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-ink" aria-hidden>{i + 1}</span>
              <p className="min-w-0 pt-1.5 text-lg leading-relaxed text-ink"><span className="sr-only">Passo {i + 1}: </span>{it}</p>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="mt-4 space-y-3">
          {s.items.map((it, i) => (
            <li key={i} className="flex gap-3">
              <CheckCheck className="mt-1 size-5 shrink-0 text-teal-ink" aria-hidden />
              <p className="min-w-0 text-lg leading-relaxed text-ink">{it}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Toc({ sections, active, onPick }: { sections: PopSection[]; active: string; onPick: (id: string) => void }) {
  return (
    <nav aria-label="Sumário do procedimento">
      <ul className="space-y-1">
        <li>
          <button type="button" onClick={() => onPick('finalidade')} className={cx('min-h-[var(--tap)] w-full rounded-[var(--r-sm)] px-3 text-left font-semibold', active === 'finalidade' ? 'bg-primary-soft text-primary' : 'text-ink-2 hover:bg-surface-2')} aria-current={active === 'finalidade' ? 'location' : undefined}>
            Finalidade
          </button>
        </li>
        {sections.map((s, i) => (
          <li key={s.id}>
            <button type="button" onClick={() => onPick(`sec-${s.id}`)} className={cx('min-h-[var(--tap)] w-full rounded-[var(--r-sm)] px-3 text-left font-semibold', active === `sec-${s.id}` ? 'bg-primary-soft text-primary' : 'text-ink-2 hover:bg-surface-2')} aria-current={active === `sec-${s.id}` ? 'location' : undefined}>
              {i + 1}. {s.title}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default function PopDetail() {
  const { popId } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const can = useCan()
  const { user } = useSession()
  const canManage = can('pop.manage')
  const [pops, setPops] = useCollection('pops')
  const { status, retry } = useLoadState(`pop:${popId}`)
  const found = pops.find((p) => p.id === popId)
  const pop = found && (canManage || isConsultable(found)) ? found : undefined

  const [tab, setTab] = useState('procedimento')
  const [tocOpen, setTocOpen] = useState(false)
  const [active, setActive] = useState('finalidade')
  const [dlg, setDlg] = useState<null | 'nova' | 'revisao' | 'revisado'>(null)
  const [newUntil, setNewUntil] = useState(dateInputOffset(365))
  const [note, setNote] = useState('Revisão periódica sem alterações no conteúdo.')
  const [viewing, setViewing] = useState<PopVersion | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (tab !== 'procedimento' || !pop) return
    const ids = ['finalidade', ...pop.sections.map((s) => `sec-${s.id}`)]
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[]
    if (!els.length) return
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (vis[0]) setActive(vis[0].target.id)
      },
      { rootMargin: '-90px 0px -60% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [tab, pop, status])

  const go = (id: string) => {
    setTocOpen(false)
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    setActive(id)
  }

  if (status === 'loading') return <SkeletonList count={4} lines={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />
  if (!pop) {
    return <EmptyState icon={<FileText />} title="POP não encontrado" description="O procedimento pode ter sido removido ou o endereço está incorreto." action={<Button to="/pop">Voltar para a lista de POPs</Button>} />
  }

  const validity = popValidity(pop)
  const n = daysLeft(pop)
  const lock = canManage ? undefined : DENIED_REASON

  const snapshot = (summary: string): PopVersion => ({ version: pop.version, at: new Date().toISOString(), byId: user?.id ?? pop.responsibleId, summary, validUntil: pop.validUntil, sections: pop.sections })
  const update = (fn: (p: Pop) => Pop) => setPops((list) => list.map((p) => (p.id === pop.id ? fn(p) : p)))

  const confirm = () => {
    if (dlg === 'nova') {
      setDlg(null)
      nav(`/pop/${pop.id}/editar?versao=nova`)
      return
    }
    setBusy(true)
    setTimeout(() => {
      if (dlg === 'revisao') {
        update((p) => ({ ...p, status: 'em_revisao' }))
        toast.success('POP enviado para revisão', `${pop.code} está marcado como "Em revisão".`)
      } else {
        update((p) => ({
          ...p,
          status: 'vigente',
          version: p.version + 1,
          validFrom: new Date().toISOString(),
          validUntil: new Date(`${newUntil}T12:00:00`).toISOString(),
          versions: [...p.versions, snapshot(note.trim() || 'Revisão periódica.')],
        }))
        toast.success('POP marcado como revisado', `Nova validade: ${formatDate(newUntil)}.`)
      }
      setBusy(false)
      setDlg(null)
    }, 800)
  }

  const reviewValid = dlg !== 'revisado' || (!!newUntil && new Date(newUntil) > new Date() && note.trim().length >= 5)
  const history = [...pop.versions].sort((a, b) => b.version - a.version)
  const relatedHref = (label: string) => (label === 'Prontuário' ? '/prontuarios' : null)

  return (
    <div className="space-y-5">
      <Breadcrumbs items={[{ label: 'Início', to: '/' }, { label: 'POP', to: '/pop' }, { label: pop.code }]} />

      <header className="space-y-4 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1 sm:p-6" data-surface>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-bold text-primary">{pop.code}</span>
          <Badge tone="petrol">Versão {pop.version}</Badge>
          <PopValidityBadge pop={pop} />
          <PopStatusBadge status={pop.status} />
        </div>
        <h1 className="font-display text-2xl font-bold leading-tight text-ink sm:text-3xl">{pop.title}</h1>
        <KeyValue
          cols={3}
          items={[
            { label: 'Categoria', value: pop.category },
            { label: 'Responsável', value: staffName(pop.responsibleId) },
            { label: 'Vigência', value: `${formatDate(pop.validFrom)} até ${formatDate(pop.validUntil)}` },
          ]}
        />
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button to={`/pop/${pop.id}/editar`} leftIcon={<Pencil className="size-5" />} lockedReason={lock}>Editar POP</Button>
          <Button variant="secondary" leftIcon={<FilePlus2 className="size-5" />} onClick={() => setDlg('nova')} lockedReason={lock}>Nova versão</Button>
          {pop.status === 'em_revisao' ? (
            <Button variant="success" leftIcon={<CheckCheck className="size-5" />} onClick={() => setDlg('revisado')} lockedReason={lock}>Marcar como revisado</Button>
          ) : (
            <>
              <Button variant="secondary" leftIcon={<Send className="size-5" />} onClick={() => setDlg('revisao')} lockedReason={lock}>Enviar para revisão</Button>
              {validity !== 'rascunho' && <Button variant="soft" leftIcon={<CheckCheck className="size-5" />} onClick={() => setDlg('revisado')} lockedReason={lock}>Marcar como revisado</Button>}
            </>
          )}
          <Button variant="ghost" leftIcon={<Printer className="size-5" />} onClick={() => window.print()}>Imprimir / Salvar PDF</Button>
        </div>
      </header>

      {validity === 'vencido' && (
        <Alert tone="danger" title={`Este POP venceu em ${formatDate(pop.validUntil)}`}>
          Consulte a coordenação antes de aplicar este procedimento. A revisão precisa ser registrada para que ele volte a ser vigente.
        </Alert>
      )}
      {validity === 'vencendo' && (
        <Alert tone="warn" title={n <= 0 ? 'Este POP vence hoje' : `Este POP vence em ${n} ${n === 1 ? 'dia' : 'dias'} (${formatDate(pop.validUntil)})`}>
          Ainda pode ser consultado. Solicite a revisão para mantê-lo vigente.
        </Alert>
      )}
      {validity === 'rascunho' && <Alert tone="info" title="POP em rascunho">Este procedimento ainda não foi publicado e não deve ser usado como referência oficial.</Alert>}
      {pop.status === 'em_revisao' && <Alert tone="info" title="POP em revisão">O conteúdo está sendo revisado. Confirme com a coordenação se houve mudanças antes de aplicar.</Alert>}

      <Tabs
        label="Seções do POP"
        active={tab}
        onChange={setTab}
        items={[
          { id: 'procedimento', label: 'Procedimento', icon: <FileText /> },
          { id: 'versoes', label: 'Versões', icon: <History />, count: pop.versions.length + 1 },
          { id: 'relacao', label: 'Relação com módulos', icon: <ListTree />, count: pop.related.length },
        ]}
      />

      {tab === 'procedimento' && (
        <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8">
          <aside className="hidden lg:block">
            <div className="sticky top-24 rounded-[var(--r-lg)] border border-line bg-surface p-3 shadow-1 print:hidden" data-surface>
              <p className="px-3 pb-2 text-sm font-bold text-ink-3">Sumário</p>
              <Toc sections={pop.sections} active={active} onPick={go} />
            </div>
          </aside>
          <div className="min-w-0 space-y-8">
            <div className="lg:hidden print:hidden">
              <Button variant="secondary" block leftIcon={<ListTree className="size-5" />} onClick={() => setTocOpen(true)}>Sumário</Button>
            </div>
            <section id="finalidade" className="scroll-mt-24 rounded-[var(--r-lg)] border-2 border-teal/40 bg-teal-soft p-5">
              <h2 className="font-display text-xl font-bold text-teal-ink">Finalidade</h2>
              <p className="mt-2 text-lg leading-relaxed text-ink">{pop.purpose}</p>
            </section>
            {pop.sections.map((s, i) => (
              <SectionBody key={s.id} s={s} index={i} />
            ))}
          </div>
          <Sheet open={tocOpen} onClose={() => setTocOpen(false)} title="Sumário" description="Escolha a seção para ir direto até ela.">
            <Toc sections={pop.sections} active={active} onPick={go} />
          </Sheet>
        </div>
      )}

      {tab === 'versoes' && (
        <Card>
          <SectionTitle title="Histórico de versões" description="Cada versão anterior pode ser consultada, somente para leitura." icon={<History />} />
          <Timeline className="mt-4">
            <TimelineItem
              icon={<CalendarClock />}
              tone="ok"
              time={formatDate(pop.validFrom)}
              title={`Versão ${pop.version}`}
              badges={<Badge tone="ok">Versão atual</Badge>}
              meta={`Responsável: ${staffName(pop.responsibleId)}`}
              summary="Conteúdo exibido na aba Procedimento."
              last={history.length === 0}
            />
            {history.map((v, i) => (
              <TimelineItem
                key={v.version}
                icon={<History />}
                tone="neutral"
                time={formatDate(v.at)}
                title={`Versão ${v.version}`}
                meta={`Por ${staffName(v.byId)} · validade até ${formatDate(v.validUntil)}`}
                summary={v.summary}
                last={i === history.length - 1}
              >
                <Button size="sm" variant="secondary" leftIcon={<Eye className="size-4" />} onClick={() => setViewing(v)}>Ver esta versão</Button>
              </TimelineItem>
            ))}
          </Timeline>
          {history.length === 0 && <p className="mt-3 text-ink-2">Esta é a primeira versão do procedimento. Não há versões anteriores.</p>}
        </Card>
      )}

      {tab === 'relacao' && (
        <Card>
          <SectionTitle title="Relação com módulos e processos" description="Onde este procedimento se aplica no dia a dia da instituição." icon={<ListTree />} />
          {pop.related.length === 0 ? (
            <p className="mt-3 text-ink-2">Nenhuma relação cadastrada. Use "Editar POP" para associar módulos.</p>
          ) : (
            <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {pop.related.map((r) => {
                const href = relatedHref(r.label)
                const inner = (
                  <>
                    <span className="font-semibold text-ink">{r.label}</span>
                    <Badge tone={r.kind === 'modulo' ? 'petrol' : 'teal'}>{r.kind === 'modulo' ? 'Módulo' : 'Processo'}</Badge>
                  </>
                )
                return (
                  <li key={`${r.kind}-${r.label}`}>
                    {href ? (
                      <Link to={href} className="flex min-h-[var(--tap)] items-center justify-between gap-3 rounded-[var(--r-md)] border border-line bg-surface-2 p-3 hover:border-line-strong">{inner}</Link>
                    ) : (
                      <div className="flex min-h-[var(--tap)] items-center justify-between gap-3 rounded-[var(--r-md)] border border-line bg-surface-2 p-3">{inner}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <p className="mt-4 text-sm text-ink-2">Os vínculos diretos com cada módulo serão ativados quando os módulos correspondentes estiverem disponíveis.</p>
        </Card>
      )}

      <Sheet
        open={!!viewing}
        onClose={() => setViewing(null)}
        title={viewing ? `${pop.code} — versão ${viewing.version}` : ''}
        description={viewing ? `${formatDateTime(viewing.at)} · ${staffName(viewing.byId)}` : undefined}
        size="lg"
      >
        {viewing && (
          <div className="space-y-6">
            <Alert tone="warn" title="Versão anterior — somente leitura">Este conteúdo é um registro histórico e não substitui a versão atual.</Alert>
            <p className="text-ink-2"><strong>Resumo da alteração:</strong> {viewing.summary}</p>
            {viewing.sections.map((s, i) => (
              <div key={s.id}>
                <h3 className="font-display text-lg font-bold text-ink">{i + 1}. {s.title}</h3>
                <ul className="mt-2 list-disc space-y-2 pl-5 text-ink">
                  {s.items.map((it, j) => <li key={j}>{it}</li>)}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Sheet>

      <ConfirmDialog
        open={dlg !== null}
        tone="info"
        loading={busy}
        confirmDisabled={!reviewValid}
        title={dlg === 'nova' ? 'Criar nova versão?' : dlg === 'revisao' ? 'Enviar para revisão?' : 'Marcar como revisado?'}
        description={
          dlg === 'nova'
            ? `Você vai editar uma cópia do conteúdo atual. A versão ${pop.version} será mantida no histórico e a nova será a versão ${pop.version + 1}.`
            : dlg === 'revisao'
              ? 'O POP ficará com a situação "Em revisão" até ser marcado como revisado.'
              : 'O POP voltará a ser vigente, com nova validade, e o registro ficará no histórico de versões.'
        }
        confirmLabel={dlg === 'nova' ? 'Criar nova versão' : dlg === 'revisao' ? 'Enviar para revisão' : 'Marcar como revisado'}
        onCancel={() => !busy && setDlg(null)}
        onConfirm={confirm}
      >
        {dlg === 'revisado' && (
          <div className="mt-3 space-y-3">
            <TextInput label="Nova validade" required type="date" min={dateInputOffset(1)} value={newUntil} onChange={(e) => setNewUntil(e.target.value)} error={newUntil && new Date(newUntil) <= new Date() ? 'Escolha uma data futura.' : undefined} />
            <Textarea label="Observação da revisão" required rows={3} value={note} onChange={(e) => setNote(e.target.value)} error={note.trim().length < 5 ? 'Descreva brevemente a revisão.' : undefined} />
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}
