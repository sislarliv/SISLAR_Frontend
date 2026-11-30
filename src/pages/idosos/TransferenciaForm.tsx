import { useMemo, useState } from 'react'
import { ArrowRight, Bed, RefreshCw } from 'lucide-react'
import { Alert, Button, Card, ConfirmDialog, NoPermission, PageHeader, SearchSelect, SectionTitle, SelectInput, Textarea, TextInput, useToast } from '@/components/ui'
import { useDemo } from '@/state/demo'
import { useSession, useUser } from '@/state/session'
import { useCollection } from '@/state/store'
import { useNavigate, useParams, useSearchParams } from 'react-router'

const localNow = () => {
  const value = new Date()
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset())
  return value.toISOString().slice(0, 16)
}

export default function TransferenciaForm() {
  const { elderId: routeElderId } = useParams()
  const [params] = useSearchParams()
  const [elders, setElders] = useCollection('elders')
  const [rooms] = useCollection('rooms')
  const { can } = useSession()
  const user = useUser()
  const { forceError } = useDemo()
  const toast = useToast()
  const navigate = useNavigate()
  const presetBed = params.get('bed') ?? ''
  const presetRoom = rooms.find((room) => room.beds.some((bed) => bed.id === presetBed))?.id ?? ''
  const [form, setForm] = useState({ elderId: routeElderId ?? '', roomId: presetRoom, bedId: presetBed, at: localNow(), reason: '', notes: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState(false)
  const elder = elders.find((item) => item.id === form.elderId)

  const occupied = useMemo(() => new Set(elders.filter((item) => item.bedId).map((item) => item.bedId)), [elders])
  const availableRooms = rooms
    .filter((room) => room.status === 'ativo')
    .map((room) => ({ ...room, beds: room.beds.filter((bed) => bed.availability === 'disponivel' && !occupied.has(bed.id)) }))
    .filter((room) => room.beds.length > 0)
  const selectedRoom = availableRooms.find((room) => room.id === form.roomId)
  const selectedBed = selectedRoom?.beds.find((bed) => bed.id === form.bedId)
  const originRoom = rooms.find((room) => room.id === elder?.roomId)
  const originBed = originRoom?.beds.find((bed) => bed.id === elder?.bedId)
  const originLabel = originRoom && originBed ? `${originRoom.wing} · Quarto ${originRoom.code} · Leito ${originBed.label}` : 'Sem acomodação atual'
  const destinationLabel = selectedRoom && selectedBed ? `${selectedRoom.wing} · Quarto ${selectedRoom.code} · Leito ${selectedBed.label}` : 'Não selecionado'

  if (!can('idoso.transfer')) return <NoPermission what="a transferência de idosos" />
  if (routeElderId && !elders.some((item) => item.id === routeElderId)) return <Alert tone="warn" title="Idoso não encontrado">O cadastro informado não existe.</Alert>

  const review = () => {
    const next: Record<string, string> = {}
    if (!form.elderId) next.elderId = 'Selecione o idoso.'
    if (!form.roomId) next.roomId = 'Selecione o quarto de destino.'
    if (!form.bedId) next.bedId = 'Selecione o leito de destino.'
    if (!form.at) next.at = 'Informe a data e hora.'
    if (form.reason.trim().length < 3) next.reason = 'Informe o motivo da transferência.'
    setErrors(next)
    if (Object.keys(next).length) return toast.error('Revise os campos destacados.')
    setConfirming(true)
  }

  const confirm = () => {
    if (!elder || !selectedRoom || !selectedBed) return
    const nowOccupied = elders.some((item) => item.id !== elder.id && item.bedId === selectedBed.id)
    if (nowOccupied || selectedBed.availability !== 'disponivel') {
      setConfirming(false)
      setErrors({ bedId: 'Este leito não está mais disponível. Selecione outro.' })
      return toast.error('Leito indisponível.', 'A transferência não foi realizada.')
    }
    if (forceError) {
      setConfirming(false)
      return toast.error('Falha na transferência.', 'A acomodação anterior foi mantida. Tente novamente.')
    }
    const at = new Date(form.at).toISOString()
    setElders((list) => list.map((item) => item.id === elder.id ? {
      ...item,
      roomId: selectedRoom.id,
      bedId: selectedBed.id,
      transferHistory: [...item.transferHistory, {
        id: `${item.id}-transferencia-${Date.now()}`,
        fromRoomId: item.roomId,
        fromBedId: item.bedId,
        toRoomId: selectedRoom.id,
        toBedId: selectedBed.id,
        at,
        reason: form.reason.trim(),
        notes: form.notes.trim() || undefined,
        by: user.name,
      }],
    } : item))
    setConfirming(false)
    toast.success('Transferência concluída.', 'O leito anterior foi liberado e o destino está ocupado pelo idoso.')
    navigate(`/modulos/idosos/${elder.id}`)
  }

  return (
    <>
      <PageHeader
        title="Transferência de acomodação"
        description="Altere o quarto ou leito e registre o motivo da operação."
        breadcrumbs={[{ label: 'Cadastro de idosos', to: '/modulos/idosos' }, ...(elder ? [{ label: elder.name, to: `/modulos/idosos/${elder.id}` }] : []), { label: 'Transferir' }]}
      />
      <Card className="max-w-3xl" pad="lg">
        <SectionTitle title="Dados da transferência" icon={<RefreshCw />} />
        <div className="mt-4 space-y-5">
          <SearchSelect
            label="Idoso"
            required
            value={form.elderId}
            onChange={(value) => {
              setForm({ ...form, elderId: value })
              setErrors({ ...errors, elderId: '' })
            }}
            options={elders.filter((item) => item.registrationStatus === 'ativo').map((item) => ({ value: item.id, label: item.name, description: item.code }))}
            error={errors.elderId}
          />
          <div className="rounded-[var(--r-md)] bg-surface-2 p-4">
            <p className="text-sm font-semibold text-ink-3">Acomodação de origem</p>
            <p className="mt-1 flex items-center gap-2 font-bold text-ink"><Bed className="size-5 text-primary" />{originLabel}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectInput
              label="Quarto de destino"
              required
              value={form.roomId}
              error={errors.roomId}
              onChange={(event) => setForm({ ...form, roomId: event.target.value, bedId: '' })}
              options={[{ value: '', label: 'Selecione' }, ...availableRooms.map((room) => ({ value: room.id, label: `${room.wing} · Quarto ${room.code}` }))]}
            />
            <SelectInput
              label="Leito de destino"
              required
              value={form.bedId}
              error={errors.bedId}
              disabled={!form.roomId}
              onChange={(event) => setForm({ ...form, bedId: event.target.value })}
              options={[{ value: '', label: 'Selecione' }, ...(selectedRoom?.beds.map((bed) => ({ value: bed.id, label: `Leito ${bed.label}` })) ?? [])]}
            />
          </div>
          <TextInput label="Data e hora" type="datetime-local" required value={form.at} error={errors.at} onChange={(event) => setForm({ ...form, at: event.target.value })} />
          <TextInput label="Motivo" required value={form.reason} error={errors.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} />
          <Textarea label="Observações" rows={4} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-5">
            <Button variant="secondary" to={elder ? `/modulos/idosos/${elder.id}` : '/modulos/idosos/ocupacao'}>Cancelar</Button>
            <Button onClick={review} leftIcon={<ArrowRight className="size-5" />}>Revisar transferência</Button>
          </div>
        </div>
      </Card>

      <ConfirmDialog
        open={confirming}
        onCancel={() => setConfirming(false)}
        onConfirm={confirm}
        title="Confirmar transferência?"
        description="Confira os dados antes de atualizar a ocupação."
        confirmLabel="Confirmar transferência"
        tone="info"
      >
        <div className="space-y-3">
          <p><strong>Idoso:</strong> {elder?.name}</p>
          <p><strong>Origem:</strong> {originLabel}</p>
          <p><strong>Destino:</strong> {destinationLabel}</p>
          <p><strong>Motivo:</strong> {form.reason}</p>
        </div>
      </ConfirmDialog>
    </>
  )
}
