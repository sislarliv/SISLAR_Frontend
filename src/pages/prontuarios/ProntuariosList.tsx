import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ChevronRight, FilePlus2, FilterX, Search, UsersRound } from 'lucide-react'
import type { Patient, PatientStatus } from '@/lib/types'
import { PATIENTS, WING_LIST } from '@/data/patients'
import { ageFrom, formatDate, plural, relativeTime } from '@/lib/format'
import { useCollection } from '@/state/store'
import { useLoadState } from '@/hooks/useLoadState'
import { Avatar, Badge, Button, DataTable, EmptyState, ErrorState, PageHeader, Pagination, SelectInput, SkeletonList, Tabs, TextInput, type Column } from '@/components/ui'
import { PatientStatusBadge, PatientTagBadges, roomLabel } from '@/components/domain/patient'

const PAGE_SIZE = 12

type Quick = 'todos' | 'observacao' | 'cuidado' | 'sem_registro' | 'glicemia' | 'pressao' | 'novos' | 'internacao'
type Sort = 'nome' | 'ala' | 'recente' | 'atencao'

const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const QUICK: { id: Quick; label: string; match: (p: Patient) => boolean }[] = [
  { id: 'todos', label: 'Todos', match: () => true },
  { id: 'observacao', label: 'Em observação', match: (p) => p.status === 'observacao' },
  { id: 'cuidado', label: 'Cuidado especial', match: (p) => p.status === 'cuidado_especial' },
  { id: 'sem_registro', label: 'Sem registro recente', match: (p) => p.tags.includes('sem_registro_recente') },
  { id: 'glicemia', label: 'Acompanha glicemia', match: (p) => p.tags.includes('diabetes') },
  { id: 'pressao', label: 'Acompanha pressão', match: (p) => p.tags.includes('hipertensao') },
  { id: 'novos', label: 'Novos moradores', match: (p) => p.tags.includes('novo_morador') },
  { id: 'internacao', label: 'Em internação', match: (p) => p.status === 'hospital' },
]

interface LastRecord {
  at: string
  label: string
}
const STATUS_RANK: Record<PatientStatus, number> = { hospital: 0, cuidado_especial: 1, observacao: 2, estavel: 3 }

/** "há 3 h" -> "Última evolução há 3 h"; datas absolutas ganham "em". */
function lastText(l: LastRecord | undefined) {
  if (!l) return 'Nenhum registro assistencial ainda'
  const r = relativeTime(l.at)
  return `Última ${l.label} ${/^\d/.test(r) ? `em ${r}` : r}`
}

export default function ProntuariosList() {
  const { status, retry } = useLoadState('prontuarios:list')
  const [evolutions] = useCollection('evolutions')
  const [vitals] = useCollection('vitals')
  const [occurrences] = useCollection('occurrences')

  const [q, setQ] = useState('')
  const [quick, setQuick] = useState<Quick>('todos')
  const [wing, setWing] = useState('')
  const [sort, setSort] = useState<Sort>('nome')
  const [page, setPage] = useState(1)

  const { last, openOcc } = useMemo(() => {
    const last = new Map<string, LastRecord>()
    const put = (pid: string, at: string, label: string) => {
      const cur = last.get(pid)
      if (!cur || +new Date(at) > +new Date(cur.at)) last.set(pid, { at, label })
    }
    evolutions.forEach((e) => e.status === 'finalizado' && put(e.patientId, e.at, 'evolução'))
    vitals.forEach((v) => put(v.patientId, v.at, v.kind === 'pa' ? 'aferição de pressão' : 'glicemia'))
    occurrences.forEach((o) => put(o.patientId, o.at, 'ocorrência'))
    const openOcc = new Map<string, number>()
    occurrences.forEach((o) => o.status !== 'encerrada' && openOcc.set(o.patientId, (openOcc.get(o.patientId) ?? 0) + 1))
    return { last, openOcc }
  }, [evolutions, vitals, occurrences])

  const counts = useMemo(() => Object.fromEntries(QUICK.map((c) => [c.id, PATIENTS.filter(c.match).length])) as Record<Quick, number>, [])

  const rows = useMemo(() => {
    const nq = norm(q.trim())
    const match = QUICK.find((c) => c.id === quick)!.match
    const list = PATIENTS.filter((p) => match(p) && (!wing || p.wing === wing) && (!nq || norm(`${p.name} ${p.treatment} ${p.code} ${p.room} ${p.wing} ${p.room}${p.bed}`).includes(nq)))
    const time = (p: Patient) => +new Date(last.get(p.id)?.at ?? 0)
    list.sort((a, b) => {
      if (sort === 'ala') return a.wing.localeCompare(b.wing, 'pt-BR') || a.room.localeCompare(b.room) || a.bed.localeCompare(b.bed)
      if (sort === 'recente') return time(b) - time(a)
      if (sort === 'atencao') return STATUS_RANK[a.status] - STATUS_RANK[b.status] || (openOcc.get(b.id) ?? 0) - (openOcc.get(a.id) ?? 0) || a.name.localeCompare(b.name, 'pt-BR')
      return a.name.localeCompare(b.name, 'pt-BR')
    })
    return list
  }, [q, quick, wing, sort, last, openOcc])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  useEffect(() => setPage(1), [q, quick, wing, sort])
  const current = Math.min(page, pageCount)
  const visible = rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
  const filtered = q.trim() !== '' || quick !== 'todos' || wing !== ''
  const clear = () => {
    setQ('')
    setQuick('todos')
    setWing('')
  }

  const meta = (p: Patient) => (
    <>
      <p className="text-sm text-ink-2">
        {ageFrom(p.birthDate)} anos · <span className="whitespace-nowrap">{p.code}</span>
      </p>
      <p className="text-sm text-ink-3">{roomLabel(p)}</p>
    </>
  )
  const occBadge = (p: Patient) => {
    const n = openOcc.get(p.id) ?? 0
    return n > 0 ? (
      <Badge tone="warn" icon={<AlertTriangle />}>
        {plural(n, 'ocorrência aberta', 'ocorrências abertas')}
      </Badge>
    ) : null
  }

  const columns: Column<Patient>[] = [
    {
      key: 'nome',
      header: 'Morador(a)',
      cell: (p) => (
        <div className="flex items-center gap-3">
          <Avatar name={p.name} />
          <div className="min-w-0">
            <p className="font-display font-bold text-ink">{p.name}</p>
            <p className="text-sm text-ink-3">
              {ageFrom(p.birthDate)} anos · {p.code}
            </p>
          </div>
        </div>
      ),
    },
    { key: 'local', header: 'Ala · quarto · leito', cell: (p) => (
        <div className="text-ink-2">
          <p className="font-medium">{p.wing}</p>
          <p className="whitespace-nowrap text-sm text-ink-3">Quarto {p.room} · Leito {p.bed}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Situação', cell: (p) => <PatientStatusBadge status={p.status} /> },
    {
      key: 'ultimo',
      header: 'Último registro',
      cell: (p) => (
        <div>
          <p className="text-sm text-ink-2">{lastText(last.get(p.id))}</p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {occBadge(p)}
            <PatientTagBadges tags={p.tags} />
          </div>
        </div>
      ),
    },
    { key: 'go', header: 'Abrir', className: 'w-16 text-right', cell: () => <ChevronRight className="ml-auto size-5 text-ink-3" aria-label="Abrir prontuário" /> },
  ]

  return (
    <div>
      <PageHeader title="Prontuários" description="Consulte e acompanhe os registros assistenciais dos moradores. Dados demonstrativos." breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Prontuários' }]} />

      {status === 'loading' && <SkeletonList count={5} lines={2} />}
      {status === 'error' && <ErrorState title="Não foi possível carregar os prontuários" onRetry={retry} />}

      {status === 'ready' && (
        <>
          <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_14rem_14rem]">
            <TextInput hideOptional label="Buscar morador" type="search" icon={<Search className="size-5" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, código (LIV-) ou quarto" hint="A busca ignora acentos e maiúsculas." />
            <div className="filters grid grid-cols-2 gap-3 md:contents">
            <SelectInput hideOptional label="Ala" value={wing} onChange={(e) => setWing(e.target.value)} placeholder="Todas as alas" options={WING_LIST.map((w) => ({ value: w, label: w }))} />
            <SelectInput
              hideOptional
              label="Ordenar"
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              options={[
                { value: 'nome', label: 'Nome (A-Z)' },
                { value: 'ala', label: 'Ala e quarto' },
                { value: 'recente', label: 'Registro mais recente' },
                { value: 'atencao', label: 'Situação (atenção primeiro)' },
              ]}
            />
            </div>
          </div>

          <Tabs
            variant="pills"
            label="Filtros rápidos"
            active={quick}
            onChange={(id) => setQuick(id as Quick)}
            items={QUICK.map((c) => ({ id: c.id, label: c.label, count: counts[c.id] }))}
            className="mb-4"
          />

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink-2" aria-live="polite">
              {plural(rows.length, 'morador encontrado', 'moradores encontrados')}
              {filtered && ` de ${PATIENTS.length}`}
            </p>
            {filtered && rows.length > 0 && (
              <Button variant="ghost" size="sm" leftIcon={<FilterX className="size-4" />} onClick={clear}>
                Limpar filtros
              </Button>
            )}
          </div>

          {PATIENTS.length === 0 ? (
            <EmptyState icon={<UsersRound />} title="Nenhum morador cadastrado" description="Quando houver moradores cadastrados, eles aparecerão aqui." action={<Button leftIcon={<FilePlus2 className="size-5" />} disabled>Cadastro pela administração</Button>} />
          ) : rows.length === 0 ? (
            <EmptyState icon={<Search />} title="Nenhum morador corresponde à busca" description="Confira a grafia do nome ou remova algum filtro para ver mais resultados." action={<Button variant="secondary" onClick={clear} leftIcon={<FilterX className="size-5" />}>Limpar filtros</Button>} />
          ) : (
            <>
              <DataTable
                caption="Lista de moradores"
                rows={visible}
                rowKey={(p) => p.id}
                href={(p) => `/prontuarios/${p.id}`}
                columns={columns}
                renderCard={(p) => (
                  <div className="flex gap-3">
                    <Avatar name={p.name} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-display text-lg font-bold leading-tight text-ink">{p.name}</p>
                        <ChevronRight className="mt-1 size-5 shrink-0 text-ink-3" aria-hidden />
                      </div>
                      {meta(p)}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <PatientStatusBadge status={p.status} />
                        {occBadge(p)}
                        <PatientTagBadges tags={p.tags} />
                      </div>
                      <p className="mt-2 text-sm font-medium text-ink-2">{lastText(last.get(p.id))}</p>
                      {p.tags.includes('novo_morador') && <p className="text-sm text-ink-3">Acolhido(a) em {formatDate(p.admissionDate)}</p>}
                    </div>
                  </div>
                )}
              />
              <Pagination page={current} pageCount={pageCount} onChange={setPage} total={rows.length} pageSize={PAGE_SIZE} />
            </>
          )}
        </>
      )}
    </div>
  )
}
