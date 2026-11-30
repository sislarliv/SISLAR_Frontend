import { useMemo, useState } from 'react'
import { Bed, Building2, FilterX, UserRound } from 'lucide-react'
import { Badge, Button, Card, EmptyState, PageHeader, SelectInput, SectionTitle } from '@/components/ui'
import { useSession } from '@/state/session'
import { useCollection } from '@/state/store'
import { IdososTabs } from './shared'

type OccupancyFilter = 'ocupado' | 'disponivel' | 'indisponivel' | ''

export default function Ocupacao() {
  const { can } = useSession()
  const [elders] = useCollection('elders')
  const [rooms] = useCollection('rooms')
  const [roomFilter, setRoomFilter] = useState('')
  const [wing, setWing] = useState('')
  const [occupancy, setOccupancy] = useState<OccupancyFilter>('')
  const wings = [...new Set(rooms.map((room) => room.wing))]

  const visible = useMemo(() => rooms.filter((room) => {
    if (roomFilter && room.id !== roomFilter) return false
    if (wing && room.wing !== wing) return false
    if (!occupancy) return true
    return room.beds.some((bed) => {
      const occupied = elders.some((elder) => elder.bedId === bed.id)
      if (occupancy === 'ocupado') return occupied
      if (occupancy === 'indisponivel') return !occupied && bed.availability === 'indisponivel'
      return !occupied && bed.availability === 'disponivel'
    })
  }), [rooms, elders, roomFilter, wing, occupancy])

  return (
    <>
      <PageHeader
        title="Controle de ocupação"
        description="Visualize a distribuição dos idosos sem confundir ocupação do leito com a situação atual."
        actions={can('idoso.transfer') ? <Button to="/modulos/idosos/transferir" leftIcon={<Bed className="size-5" />}>Atribuir ou transferir</Button> : undefined}
      />
      <IdososTabs />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <SelectInput label="Quarto" value={roomFilter} onChange={(event) => setRoomFilter(event.target.value)} options={[{ value: '', label: 'Todos' }, ...rooms.map((room) => ({ value: room.id, label: `${room.wing} · ${room.code}` }))]} />
        <SelectInput label="Ala ou setor" value={wing} onChange={(event) => setWing(event.target.value)} options={[{ value: '', label: 'Todos' }, ...wings.map((value) => ({ value, label: value }))]} />
        <SelectInput label="Situação do leito" value={occupancy} onChange={(event) => setOccupancy(event.target.value as OccupancyFilter)} options={[{ value: '', label: 'Todas' }, { value: 'ocupado', label: 'Ocupado' }, { value: 'disponivel', label: 'Disponível' }, { value: 'indisponivel', label: 'Indisponível' }]} />
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={<FilterX />} title="Nenhum quarto encontrado" description="Altere os filtros para visualizar outras acomodações." />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {visible.map((room) => {
            const occupiedCount = room.beds.filter((bed) => elders.some((elder) => elder.bedId === bed.id)).length
            return (
              <Card key={room.id}>
                <SectionTitle
                  title={`Quarto ${room.code}`}
                  description={`${room.wing} · ${occupiedCount} de ${room.beds.length} leito(s) ocupado(s)`}
                  icon={<Building2 />}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  {room.beds.map((bed) => {
                    const elder = elders.find((item) => item.bedId === bed.id)
                    const state = elder ? 'ocupado' : bed.availability
                    if (occupancy && state !== occupancy) return null
                    return (
                      <div key={bed.id} className="rounded-[var(--r-md)] border border-line bg-surface-2 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-display font-bold text-ink">Leito {bed.label}</p>
                          <Badge tone={elder ? 'petrol' : bed.availability === 'disponivel' ? 'ok' : 'neutral'}>{elder ? 'Ocupado' : bed.availability === 'disponivel' ? 'Disponível' : 'Indisponível'}</Badge>
                        </div>
                        {elder ? (
                          <div className="mt-3">
                            <p className="flex items-center gap-2 font-semibold text-ink"><UserRound className="size-4 text-primary" />{elder.name}</p>
                            <Button to={`/modulos/idosos/${elder.id}`} size="sm" variant="ghost" className="mt-2">Ver detalhes</Button>
                          </div>
                        ) : bed.availability === 'disponivel' && can('idoso.transfer') ? (
                          <Button to={`/modulos/idosos/transferir?bed=${bed.id}`} size="sm" variant="secondary" className="mt-3">Atribuir idoso</Button>
                        ) : (
                          <p className="mt-3 text-sm text-ink-3">Leito não apto para ocupação.</p>
                        )}
                      </div>
                    )
                  })}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
