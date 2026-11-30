import { useMemo, useState } from 'react'
import { CalendarDays, Plus, Search, SearchX, Stethoscope } from 'lucide-react'
import { Button, DataTable, SegmentedControl, EmptyState, ErrorState, PageHeader, SelectInput, SkeletonList, TextInput, type Column } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { BOND_LABEL, SPECIALTIES, availabilityText, placeOfSpecialty, type Bond, type MedPro } from '@/data/medicina'
import { norm } from '@/pages/agenda/shared'
import { useSession } from '@/state/session'
import { ActiveBadge, BondBadge, useMed } from './shared'

export const useCanManage = () => {
  const { user } = useSession()
  return !!user && (user.profiles.includes('gestor') || user.profiles.includes('admin'))
}

export default function MedLista() {
  const { pros } = useMed()
  const manage = useCanManage()
  const { status, retry } = useLoadState('med:pros')
  const [q, setQ] = useState('')
  const [area, setArea] = useState<'medico' | 'odonto'>('medico')
  const [sp, setSp] = useState('')
  const [bond, setBond] = useState('')
  const [st, setSt] = useState('')

  const areaPros = useMemo(() => pros.filter((p) => placeOfSpecialty(p.specialty) === area), [pros, area])
  const rows = useMemo(
    () => areaPros.filter((p) => (!q || norm(p.name).includes(norm(q))) && (!sp || p.specialty === sp) && (!bond || p.bond === bond) && (!st || (st === 'ativo') === p.active)),
    [areaPros, q, sp, bond, st],
  )
  const clear = () => { setQ(''); setSp(''); setBond(''); setSt('') }
  const newBtn = <Button to="/medicina/profissionais/novo" leftIcon={<Plus className="size-5" />} lockedReason={manage ? undefined : 'Somente o gestor cadastra profissionais'}>Novo profissional</Button>

  const columns: Column<MedPro>[] = [
    { key: 'n', header: 'Nome', cell: (p) => <span className="font-semibold text-ink">{p.name}</span> },
    { key: 's', header: 'Especialidade', cell: (p) => <span className="text-ink-2">{p.specialty}</span> },
    { key: 'b', header: 'Vínculo', cell: (p) => <BondBadge bond={p.bond} /> },
    { key: 'st', header: 'Status', cell: (p) => <ActiveBadge active={p.active} /> },
    { key: 'd', header: 'Disponibilidade', cell: (p) => <span className="text-ink-2">{availabilityText(p.availability)}</span> },
  ]

  return (
    <>
      <PageHeader title="Profissionais" description={area === 'medico' ? 'Equipe médica, contratada, voluntária ou externa.' : 'Equipe odontológica, contratada, voluntária ou externa.'} breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Medicina e odontologia' }]} actions={<><Button to="/medicina/escala" variant="secondary" leftIcon={<CalendarDays className="size-5" />}>Ver escala</Button>{newBtn}</>} />
      {status === 'loading' ? (
        <SkeletonList count={4} />
      ) : status === 'error' ? (
        <ErrorState onRetry={retry} />
      ) : pros.length === 0 ? (
        <EmptyState icon={<Stethoscope />} title="Nenhum profissional cadastrado" description="Cadastre o primeiro profissional para montar a escala." action={newBtn} />
      ) : (
        <>
          <SegmentedControl<'medico' | 'odonto'> label="Área" value={area} onChange={(v) => { setArea(v); setSp('') }} className="mb-4" options={[{ value: 'medico', label: `Médicos (${pros.filter((p) => placeOfSpecialty(p.specialty) === 'medico').length})` }, { value: 'odonto', label: `Odontologia (${pros.filter((p) => placeOfSpecialty(p.specialty) === 'odonto').length})` }]} />
          <section data-surface aria-label="Filtros" className="mb-4 rounded-[var(--r-lg)] border border-line bg-surface p-4 shadow-1">
            <div className="filters grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <TextInput label="Buscar" icon={<Search className="size-5" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome do profissional" />
              <SelectInput label="Especialidade" value={sp} onChange={(e) => setSp(e.target.value)} placeholder="Todas" options={SPECIALTIES.filter((s) => s.place === area).map((s) => ({ value: s.label, label: s.label }))} />
              <SelectInput label="Vínculo" value={bond} onChange={(e) => setBond(e.target.value)} placeholder="Todos" options={(Object.keys(BOND_LABEL) as Bond[]).map((b) => ({ value: b, label: BOND_LABEL[b] }))} />
              <SelectInput label="Status" value={st} onChange={(e) => setSt(e.target.value)} placeholder="Todos" options={[{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }]} />
            </div>
          </section>
          {rows.length === 0 ? (
            <EmptyState icon={<SearchX />} title="Nenhum profissional encontrado" description="Nenhum profissional corresponde aos filtros." action={<Button variant="secondary" onClick={clear}>Limpar filtros</Button>} />
          ) : (
            <DataTable
              caption={area === 'medico' ? 'Médicos' : 'Profissionais de odontologia'}
              columns={columns}
              rows={rows}
              rowKey={(p) => p.id}
              href={(p) => `/medicina/profissionais/${p.id}`}
              renderCard={(p) => (
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2"><span className="font-bold text-ink">{p.name}</span><ActiveBadge active={p.active} /></div>
                  <p className="text-ink-2">{p.specialty}</p>
                  <BondBadge bond={p.bond} />
                  <p className="text-sm text-ink-3">{availabilityText(p.availability)}</p>
                </div>
              )}
            />
          )}
        </>
      )}
    </>
  )
}
