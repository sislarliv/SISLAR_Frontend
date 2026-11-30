import { useMemo } from 'react'
import { Link } from 'react-router'
import { ArrowRight, BookOpenCheck } from 'lucide-react'
import { Alert, Badge, Card, EmptyState, ErrorState, NoPermission, SectionTitle, SkeletonList } from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'
import { useCollection } from '@/state/store'
import { useCan } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { isConsultable, popValidity } from '@/data/pop'
import { norm, PopStatusBadge, PopValidityBadge } from '@/pages/pop/shared'
import type { Pop } from '@/lib/types'

const BASE_CATEGORIES = ['enfermagem', 'seguranca do morador', 'alimentacao', 'higiene e limpeza']
const MODULE_HINTS = ['prontuario', 'evolucao', 'sinais vitais']

function reason(p: Pop, tags: string[]): string | null {
  const text = norm(`${p.title} ${p.category}`)
  if (tags.includes('diabetes') && text.includes('glicemia')) return 'Indicado para moradores com diabetes'
  if (tags.includes('hipertensao') && (text.includes('pressao') || text.includes('arterial'))) return 'Indicado para moradores com hipertensão'
  if (BASE_CATEGORIES.includes(norm(p.category))) return `Categoria: ${p.category}`
  const rel = p.related.find((r) => MODULE_HINTS.some((h) => norm(r.label).includes(h)))
  if (rel) return `Relacionado a ${rel.label}`
  return null
}

export default function PatientPop() {
  const patient = useParamPatient()
  const can = useCan()
  const [pops] = useCollection('pops')
  const { status, retry } = useLoadState(`patient-pop:${patient?.id}`)

  const items = useMemo(() => {
    const tags = patient?.tags ?? []
    return pops
      .filter((p) => (can('pop.manage') ? p.status !== 'rascunho' : isConsultable(p)))
      .map((p) => ({ p, why: reason(p, tags) }))
      .filter((x): x is { p: Pop; why: string } => !!x.why)
      .sort((a, b) => a.p.title.localeCompare(b.p.title, 'pt-BR'))
  }, [pops, patient])

  if (!can('pop.view')) return <NoPermission what="os POPs" />
  if (!patient) return null
  const vencidos = items.filter((x) => popValidity(x.p) === 'vencido')

  return (
    <div className="space-y-4">
      <SectionTitle title="POP aplicáveis" description="Consulta rápida aos procedimentos relevantes para o cuidado deste morador." icon={<BookOpenCheck />} />
      <p className="text-sm text-ink-2">POPs aplicáveis são sugeridos pela categoria e pelos módulos relacionados; a definição final é institucional.</p>

      {status === 'loading' && <SkeletonList count={3} />}
      {status === 'error' && <ErrorState onRetry={retry} />}
      {status === 'ready' && items.length === 0 && (
        <EmptyState icon={<BookOpenCheck />} title="Nenhum POP sugerido" description="Não há procedimentos relacionados ao cuidado deste morador no momento. Consulte a lista completa de POPs." action={<Link to="/pop" className="font-semibold text-primary underline">Abrir lista de POPs</Link>} />
      )}
      {status === 'ready' && items.length > 0 && (
        <>
          {vencidos.length > 0 && (
            <Alert tone="danger" title={vencidos.length === 1 ? '1 POP relevante está vencido' : `${vencidos.length} POPs relevantes estão vencidos`}>
              Consulte com a coordenação antes de aplicar: {vencidos.map((x) => x.p.code).join(', ')}.
            </Alert>
          )}
          <h3 className="font-display text-lg font-bold text-ink">Consulta rápida</h3>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {items.map(({ p, why }) => (
              <li key={p.id}>
                <Card as="div" className="flex h-full flex-col gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-primary">{p.code}</span>
                    <PopValidityBadge pop={p} />
                    <PopStatusBadge status={p.status} />
                  </div>
                  <p className="text-lg font-bold leading-snug text-ink">{p.title}</p>
                  <p className="line-clamp-2 text-ink-2">{p.purpose}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Badge tone="teal">{why}</Badge>
                    <Link to={`/pop/${p.id}`} className="inline-flex min-h-[var(--tap)] items-center gap-1.5 font-semibold text-primary hover:underline">
                      Abrir procedimento <ArrowRight className="size-4" aria-hidden />
                    </Link>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
