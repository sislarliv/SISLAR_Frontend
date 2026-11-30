import { useMemo, useState } from 'react'
import { AlertTriangle, Bed, Eye, FilterX, Pencil, Plus, Search, UsersRound } from 'lucide-react'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  DemoTag,
  EmptyState,
  ErrorState,
  NoPermission,
  PageHeader,
  SelectInput,
  SkeletonList,
  TextInput,
} from '@/components/ui'
import { ELDER_REGISTRATION_LABEL, ELDER_SITUATION_LABEL, type ElderRegistrationStatus, type ElderSituation } from '@/data/elders'
import { useLoadState } from '@/hooks/useLoadState'
import { ageFrom } from '@/lib/format'
import { useSession } from '@/state/session'
import { useCollection } from '@/state/store'
import { ElderSituationBadge, IdososTabs, RegistrationBadge } from './shared'

const norm = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')

export default function IdososLista() {
  const { can } = useSession()
  const [elders] = useCollection('elders')
  const [rooms] = useCollection('rooms')
  const { status, retry } = useLoadState('idosos:listagem')
  const [search, setSearch] = useState('')
  const [room, setRoom] = useState('')
  const [situation, setSituation] = useState('')
  const [registration, setRegistration] = useState('')
  const [accommodation, setAccommodation] = useState('')

  const filtered = useMemo(() => {
    const term = norm(search.trim())
    return elders
      .filter((elder) => {
        if (term && !norm(`${elder.name} ${elder.socialName ?? ''} ${elder.code}`).includes(term)) return false
        if (room && elder.roomId !== room) return false
        if (situation && elder.situation !== situation) return false
        if (registration && elder.registrationStatus !== registration) return false
        if (accommodation === 'ocupada' && (!elder.roomId || !elder.bedId)) return false
        if (accommodation === 'sem_acomodacao' && elder.roomId && elder.bedId) return false
        return true
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  }, [elders, search, room, situation, registration, accommodation])

  if (!can('modulo.idosos')) return <NoPermission what="o Cadastro de idosos" />

  const roomLabel = (roomId?: string, bedId?: string) => {
    const currentRoom = rooms.find((item) => item.id === roomId)
    const bed = currentRoom?.beds.find((item) => item.id === bedId)
    return currentRoom && bed ? `${currentRoom.wing} · Quarto ${currentRoom.code} · Leito ${bed.label}` : 'Sem acomodação atribuída'
  }
  const hasFilters = !!search || !!room || !!situation || !!registration || !!accommodation
  const clear = () => {
    setSearch('')
    setRoom('')
    setSituation('')
    setRegistration('')
    setAccommodation('')
  }

  return (
    <>
      <PageHeader
        title="Cadastro de idosos"
        description="Cadastre, consulte e gerencie as informações dos idosos da instituição."
        actions={can('idoso.manage') ? <Button to="/modulos/idosos/novo" leftIcon={<Plus className="size-5" />}>Novo idoso</Button> : undefined}
      />
      <IdososTabs />
      <Alert tone="info" title="Demonstração" className="mb-5">
        As alterações permanecem somente durante esta sessão. Os cadastros iniciais foram derivados dos dados demonstrativos já existentes. <DemoTag className="ml-1" />
      </Alert>

      {status === 'loading' ? (
        <SkeletonList count={6} />
      ) : status === 'error' ? (
        <ErrorState title="Não foi possível carregar os idosos" onRetry={retry} />
      ) : elders.length === 0 ? (
        <EmptyState
          icon={<UsersRound />}
          title="Nenhum idoso cadastrado"
          description="Os cadastros aparecerão aqui depois de incluídos."
          action={can('idoso.manage') ? <Button to="/modulos/idosos/novo">Cadastrar primeiro idoso</Button> : undefined}
        />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <TextInput label="Buscar idoso" type="search" value={search} onChange={(event) => setSearch(event.target.value)} icon={<Search className="size-5" />} placeholder="Nome completo ou identificador" className="sm:col-span-2 xl:col-span-1" />
            <SelectInput label="Quarto" value={room} onChange={(event) => setRoom(event.target.value)} options={[{ value: '', label: 'Todos' }, ...rooms.map((item) => ({ value: item.id, label: `${item.wing} · ${item.code}` }))]} />
            <SelectInput label="Situação atual" value={situation} onChange={(event) => setSituation(event.target.value)} options={[{ value: '', label: 'Todas' }, ...(Object.keys(ELDER_SITUATION_LABEL) as ElderSituation[]).map((value) => ({ value, label: ELDER_SITUATION_LABEL[value] }))]} />
            <SelectInput label="Situação cadastral" value={registration} onChange={(event) => setRegistration(event.target.value)} options={[{ value: '', label: 'Todas' }, ...(Object.keys(ELDER_REGISTRATION_LABEL) as ElderRegistrationStatus[]).map((value) => ({ value, label: ELDER_REGISTRATION_LABEL[value] }))]} />
            <SelectInput label="Acomodação" value={accommodation} onChange={(event) => setAccommodation(event.target.value)} options={[{ value: '', label: 'Todas' }, { value: 'ocupada', label: 'Acomodação atribuída' }, { value: 'sem_acomodacao', label: 'Sem acomodação' }]} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink-2">{filtered.length} idoso(s) encontrado(s)</p>
            {hasFilters && <Button variant="ghost" size="sm" onClick={clear} leftIcon={<FilterX className="size-4" />}>Limpar filtros</Button>}
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={<Search />} title="Nenhum resultado encontrado" description="Confira a pesquisa ou altere os filtros." action={<Button variant="secondary" onClick={clear}>Limpar filtros</Button>} />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((elder) => {
                const activeSignals = elder.signals.filter((signal) => signal.status === 'ativa')
                return (
                  <li key={elder.id} className="min-w-0">
                    <Card className="lift flex h-full flex-col gap-4">
                      <div className="flex items-center gap-3">
                        {elder.photoUrl ? (
                          <img src={elder.photoUrl} alt="" className="size-16 shrink-0 rounded-full object-cover ring-2 ring-surface shadow-1" />
                        ) : (
                          <Avatar name={elder.socialName || elder.name} size="lg" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-display text-lg font-bold text-ink">{elder.socialName || elder.name}</p>
                          {elder.socialName && <p className="truncate text-sm text-ink-2">Nome civil: {elder.name}</p>}
                          <p className="text-sm text-ink-2">{ageFrom(elder.birthDate)} anos · {elder.code}</p>
                          <p className="flex items-center gap-1 text-sm text-ink-3"><Bed className="size-4" aria-hidden />{roomLabel(elder.roomId, elder.bedId)}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <ElderSituationBadge situation={elder.situation} />
                        <RegistrationBadge status={elder.registrationStatus} />
                        {activeSignals.length > 0 && can('idoso.signal.view') && (
                          <Badge tone={activeSignals.some((signal) => signal.priority === 'alta') ? 'danger' : 'warn'} icon={<AlertTriangle />}>
                            {activeSignals.length} sinalização(ões)
                          </Badge>
                        )}
                      </div>
                      <div className={`mt-auto grid gap-2 border-t border-line pt-4 ${can('idoso.manage') ? 'grid-cols-2' : 'grid-cols-1'}`}>
                        <Button to={`/modulos/idosos/${elder.id}`} variant="secondary" size="sm" leftIcon={<Eye className="size-4" />}>Detalhes</Button>
                        {can('idoso.manage') && <Button to={`/modulos/idosos/${elder.id}/editar`} variant="soft" size="sm" leftIcon={<Pencil className="size-4" />}>Editar</Button>}
                      </div>
                    </Card>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </>
  )
}
