import { useState } from 'react'
import { Bed, Building2, Pencil, Plus } from 'lucide-react'
import { Badge, Button, Card, EmptyState, NoPermission, PageHeader, SectionTitle, SelectInput, Sheet, TextInput, useToast } from '@/components/ui'
import { BED_AVAILABILITY_LABEL, newRoomId, type BedAvailability, type BedRecord, type RoomRecord, type RoomStatus } from '@/data/elders'
import { useDemo } from '@/state/demo'
import { useSession } from '@/state/session'
import { useCollection } from '@/state/store'
import { IdososTabs } from './shared'

export default function Acomodacoes() {
  const { can } = useSession()
  const [rooms, setRooms] = useCollection('rooms')
  const [elders] = useCollection('elders')
  const { forceError } = useDemo()
  const toast = useToast()
  const [roomTarget, setRoomTarget] = useState<RoomRecord | 'new' | null>(null)
  const [roomForm, setRoomForm] = useState({ code: '', wing: '', status: 'ativo' as RoomStatus })
  const [bedTarget, setBedTarget] = useState<{ room: RoomRecord; bed?: BedRecord } | null>(null)
  const [bedForm, setBedForm] = useState({ label: '', availability: 'disponivel' as BedAvailability })
  const [errors, setErrors] = useState<Record<string, string>>({})

  if (!can('acomodacao.manage')) return <NoPermission what="a gestão de quartos e leitos" />

  const openRoom = (room?: RoomRecord) => {
    setRoomTarget(room ?? 'new')
    setRoomForm({ code: room?.code ?? '', wing: room?.wing ?? '', status: room?.status ?? 'ativo' })
    setErrors({})
  }
  const saveRoom = () => {
    const next: Record<string, string> = {}
    if (!roomForm.code.trim()) next.roomCode = 'Informe o número ou identificador.'
    if (!roomForm.wing.trim()) next.roomWing = 'Informe a ala ou setor.'
    const editing = roomTarget !== 'new' && roomTarget
    if (rooms.some((room) => room.id !== (editing ? editing.id : undefined) && room.code.toLocaleLowerCase() === roomForm.code.trim().toLocaleLowerCase() && room.wing.toLocaleLowerCase() === roomForm.wing.trim().toLocaleLowerCase())) next.roomCode = 'Já existe um quarto com este identificador nesta ala.'
    setErrors(next)
    if (Object.keys(next).length) return
    if (forceError) return toast.error('Não foi possível salvar o quarto.', 'Os dados foram mantidos.')
    if (editing) {
      setRooms((list) => list.map((room) => room.id === editing.id ? { ...room, code: roomForm.code.trim(), wing: roomForm.wing.trim(), status: roomForm.status } : room))
    } else {
      setRooms((list) => [...list, { id: newRoomId(), code: roomForm.code.trim(), wing: roomForm.wing.trim(), status: roomForm.status, beds: [] }])
    }
    setRoomTarget(null)
    toast.success(editing ? 'Quarto atualizado.' : 'Quarto cadastrado.')
  }

  const openBed = (room: RoomRecord, bed?: BedRecord) => {
    setBedTarget({ room, bed })
    setBedForm({ label: bed?.label ?? '', availability: bed?.availability ?? 'disponivel' })
    setErrors({})
  }
  const saveBed = () => {
    if (!bedTarget) return
    const next: Record<string, string> = {}
    if (!bedForm.label.trim()) next.bedLabel = 'Informe o identificador do leito.'
    if (bedTarget.room.beds.some((bed) => bed.id !== bedTarget.bed?.id && bed.label.toLocaleLowerCase() === bedForm.label.trim().toLocaleLowerCase())) next.bedLabel = 'Este identificador já existe no quarto.'
    const occupied = bedTarget.bed && elders.some((elder) => elder.bedId === bedTarget.bed?.id)
    if (occupied && bedForm.availability === 'indisponivel') next.bedAvailability = 'Transfira o idoso antes de tornar este leito indisponível.'
    setErrors(next)
    if (Object.keys(next).length) return
    if (forceError) return toast.error('Não foi possível salvar o leito.', 'Os dados foram mantidos.')
    setRooms((list) => list.map((room) => {
      if (room.id !== bedTarget.room.id) return room
      if (bedTarget.bed) return { ...room, beds: room.beds.map((bed) => bed.id === bedTarget.bed?.id ? { ...bed, label: bedForm.label.trim(), availability: bedForm.availability } : bed) }
      return { ...room, beds: [...room.beds, { id: `${room.id}-leito-${Date.now().toString(36)}`, label: bedForm.label.trim(), availability: bedForm.availability }] }
    }))
    setBedTarget(null)
    toast.success(bedTarget.bed ? 'Leito atualizado.' : 'Leito cadastrado.')
  }

  return (
    <>
      <PageHeader title="Quartos e leitos" description="Administre a capacidade e a disponibilidade das acomodações." actions={<Button onClick={() => openRoom()} leftIcon={<Plus className="size-5" />}>Novo quarto</Button>} />
      <IdososTabs />
      {rooms.length === 0 ? (
        <EmptyState icon={<Building2 />} title="Nenhum quarto cadastrado" action={<Button onClick={() => openRoom()}>Cadastrar quarto</Button>} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {rooms.map((room) => {
            const occupied = room.beds.filter((bed) => elders.some((elder) => elder.bedId === bed.id)).length
            const available = room.beds.filter((bed) => bed.availability === 'disponivel' && !elders.some((elder) => elder.bedId === bed.id)).length
            return (
              <Card key={room.id}>
                <SectionTitle
                  title={`Quarto ${room.code}`}
                  description={room.wing}
                  icon={<Building2 />}
                  action={<Button size="sm" variant="ghost" onClick={() => openRoom(room)} leftIcon={<Pencil className="size-4" />}>Editar quarto</Button>}
                />
                <div className="mb-4 flex flex-wrap gap-2">
                  <Badge tone={room.status === 'ativo' ? 'ok' : 'neutral'}>{room.status === 'ativo' ? 'Ativo' : 'Inativo'}</Badge>
                  <Badge tone="petrol">Capacidade: {room.beds.length}</Badge>
                  <Badge tone="orange">Ocupados: {occupied}</Badge>
                  <Badge tone="teal">Disponíveis: {available}</Badge>
                </div>
                <div className="space-y-2">
                  {room.beds.map((bed) => {
                    const elder = elders.find((item) => item.bedId === bed.id)
                    return (
                      <div key={bed.id} className="flex flex-wrap items-center gap-3 rounded-[var(--r-md)] bg-surface-2 p-3">
                        <span className="flex size-9 items-center justify-center rounded-full bg-primary-soft text-primary"><Bed className="size-5" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-ink">Leito {bed.label}</p>
                          <p className="truncate text-sm text-ink-3">{elder ? `Ocupado por ${elder.name}` : BED_AVAILABILITY_LABEL[bed.availability]}</p>
                        </div>
                        <Badge tone={elder ? 'petrol' : bed.availability === 'disponivel' ? 'ok' : 'neutral'}>{elder ? 'Ocupado' : BED_AVAILABILITY_LABEL[bed.availability]}</Badge>
                        <Button size="sm" variant="ghost" onClick={() => openBed(room, bed)}>Editar</Button>
                      </div>
                    )
                  })}
                  <Button variant="secondary" size="sm" onClick={() => openBed(room)} leftIcon={<Plus className="size-4" />}>Adicionar leito</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Sheet
        open={!!roomTarget}
        onClose={() => setRoomTarget(null)}
        title={roomTarget === 'new' ? 'Novo quarto' : 'Editar quarto'}
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setRoomTarget(null)}>Cancelar</Button><Button onClick={saveRoom}>Salvar quarto</Button></div>}
      >
        <div className="space-y-4">
          <TextInput label="Número ou identificador" required value={roomForm.code} error={errors.roomCode} onChange={(event) => setRoomForm({ ...roomForm, code: event.target.value })} />
          <TextInput label="Ala ou setor" required value={roomForm.wing} error={errors.roomWing} onChange={(event) => setRoomForm({ ...roomForm, wing: event.target.value })} />
          <SelectInput label="Situação do quarto" required value={roomForm.status} onChange={(event) => setRoomForm({ ...roomForm, status: event.target.value as RoomStatus })} options={[{ value: 'ativo', label: 'Ativo' }, { value: 'inativo', label: 'Inativo' }]} />
        </div>
      </Sheet>

      <Sheet
        open={!!bedTarget}
        onClose={() => setBedTarget(null)}
        title={bedTarget?.bed ? 'Editar leito' : 'Novo leito'}
        description={bedTarget ? `${bedTarget.room.wing} · Quarto ${bedTarget.room.code}` : undefined}
        footer={<div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setBedTarget(null)}>Cancelar</Button><Button onClick={saveBed}>Salvar leito</Button></div>}
      >
        <div className="space-y-4">
          <TextInput label="Identificador do leito" required value={bedForm.label} error={errors.bedLabel} onChange={(event) => setBedForm({ ...bedForm, label: event.target.value })} />
          <SelectInput label="Disponibilidade" required value={bedForm.availability} error={errors.bedAvailability} onChange={(event) => setBedForm({ ...bedForm, availability: event.target.value as BedAvailability })} options={(Object.keys(BED_AVAILABILITY_LABEL) as BedAvailability[]).map((value) => ({ value, label: BED_AVAILABILITY_LABEL[value] }))} />
        </div>
      </Sheet>
    </>
  )
}
