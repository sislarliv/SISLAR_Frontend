import { useMemo, useState } from 'react'
import { Plus, Save, Trash2 } from 'lucide-react'
import {
  Alert,
  Button,
  Card,
  Checkbox,
  NoPermission,
  PageHeader,
  SectionTitle,
  SelectInput,
  Textarea,
  TextInput,
  useToast,
} from '@/components/ui'
import {
  ELDER_REGISTRATION_LABEL,
  newElderId,
  type ElderContact,
  type ElderRecord,
  type ElderRegistrationStatus,
} from '@/data/elders'
import { dateKey } from '@/data/agenda'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { useDemo } from '@/state/demo'
import { useSession, useUser } from '@/state/session'
import { useCollection } from '@/state/store'
import { useNavigate, useParams } from 'react-router'

const emptyContact = (): ElderContact => ({
  id: `contato-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
  name: '',
  relation: '',
  phone: '',
  alternatePhone: '',
  email: '',
  legalResponsible: false,
  emergencyContact: false,
})

export default function IdosoForm() {
  const { elderId } = useParams()
  const [elders, setElders] = useCollection('elders')
  const [rooms] = useCollection('rooms')
  const { can } = useSession()
  const user = useUser()
  const { forceError } = useDemo()
  const toast = useToast()
  const navigate = useNavigate()
  const current = elders.find((elder) => elder.id === elderId)
  const editing = !!elderId
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState(() => ({
    name: current?.name ?? '',
    socialName: current?.socialName ?? '',
    birthDate: current?.birthDate ?? '',
    document: current?.document ?? '',
    address: current?.address ?? '',
    photoUrl: current?.photoUrl ?? '',
    code: current?.code ?? '',
    admissionDate: current?.admissionDate ?? dateKey(new Date()),
    registrationStatus: current?.registrationStatus ?? ('ativo' as ElderRegistrationStatus),
    notes: current?.notes ?? '',
    roomId: '',
    bedId: '',
    contacts: current?.contacts.map((contact) => ({ ...contact })) ?? [emptyContact()],
  }))
  const initial = useMemo(() => JSON.stringify(form), []) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify(form) !== initial
  const guard = useUnsavedGuard(dirty && !saved)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const occupiedBeds = new Set(elders.filter((elder) => elder.id !== current?.id && elder.bedId).map((elder) => elder.bedId))
  const availableRooms = rooms
    .filter((room) => room.status === 'ativo')
    .map((room) => ({ ...room, beds: room.beds.filter((bed) => bed.availability === 'disponivel' && !occupiedBeds.has(bed.id)) }))
    .filter((room) => room.beds.length > 0)
  const selectedRoom = availableRooms.find((room) => room.id === form.roomId)

  if (!can('idoso.manage')) return <NoPermission what={editing ? 'a edição de idosos' : 'o cadastro de idosos'} />
  if (editing && !current) return <Alert tone="warn" title="Idoso não encontrado">Este cadastro não existe na sessão atual.</Alert>

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: '' }))
  }
  const setContact = <K extends keyof ElderContact>(index: number, key: K, value: ElderContact[K]) => {
    set('contacts', form.contacts.map((contact, currentIndex) => currentIndex === index ? { ...contact, [key]: value } : contact))
    setErrors((previous) => ({ ...previous, [`contact-${index}-${key}`]: '' }))
  }
  const removeContact = (index: number) => set('contacts', form.contacts.filter((_, currentIndex) => currentIndex !== index))

  const save = () => {
    const next: Record<string, string> = {}
    if (form.name.trim().split(/\s+/).length < 2) next.name = 'Informe o nome completo.'
    if (!form.birthDate) next.birthDate = 'Informe a data de nascimento.'
    if (form.birthDate && form.birthDate >= dateKey(new Date())) next.birthDate = 'A data de nascimento deve ser anterior a hoje.'
    if (!form.code.trim()) next.code = 'Informe o identificador interno.'
    if (elders.some((elder) => elder.id !== current?.id && elder.code.toLocaleLowerCase() === form.code.trim().toLocaleLowerCase())) next.code = 'Este identificador já está em uso.'
    if (!form.admissionDate) next.admissionDate = 'Informe a data de entrada.'
    if (form.document && form.document.replace(/\D/g, '').length < 5) next.document = 'Informe um documento válido ou deixe o campo vazio.'
    form.contacts.forEach((contact, index) => {
      if (!contact.name.trim()) next[`contact-${index}-name`] = 'Informe o nome do contato.'
      if (!contact.relation.trim()) next[`contact-${index}-relation`] = 'Informe o vínculo.'
      if (contact.phone.replace(/\D/g, '').length < 10) next[`contact-${index}-phone`] = 'Informe o telefone com DDD.'
      if (contact.email && !/^\S+@\S+\.\S+$/.test(contact.email)) next[`contact-${index}-email`] = 'Informe um e-mail válido.'
    })
    if (form.roomId && !form.bedId) next.bedId = 'Selecione o leito.'
    if (form.bedId && occupiedBeds.has(form.bedId)) next.bedId = 'Este leito não está mais disponível.'
    setErrors(next)
    if (Object.keys(next).length) return toast.error('Revise os campos destacados.', 'O cadastro ainda não foi salvo.')
    if (forceError) return toast.error('Não foi possível salvar o cadastro.', 'Os dados foram mantidos. Tente novamente.')

    const now = new Date().toISOString()
    let savedId = current?.id
    if (current) {
      setElders((list) => list.map((elder) => elder.id === current.id ? {
        ...elder,
        name: form.name.trim(),
        socialName: form.socialName.trim() || undefined,
        birthDate: form.birthDate,
        document: form.document.trim() || undefined,
        address: form.address.trim() || undefined,
        photoUrl: form.photoUrl.trim() || undefined,
        code: form.code.trim(),
        admissionDate: form.admissionDate,
        registrationStatus: form.registrationStatus,
        notes: form.notes.trim() || undefined,
        contacts: form.contacts.map((contact) => ({
          ...contact,
          name: contact.name.trim(),
          relation: contact.relation.trim(),
          phone: contact.phone.trim(),
          alternatePhone: contact.alternatePhone?.trim() || undefined,
          email: contact.email?.trim() || undefined,
        })),
      } : elder))
    } else {
      savedId = newElderId()
      const created: ElderRecord = {
        id: savedId,
        name: form.name.trim(),
        socialName: form.socialName.trim() || undefined,
        birthDate: form.birthDate,
        document: form.document.trim() || undefined,
        address: form.address.trim() || undefined,
        photoUrl: form.photoUrl.trim() || undefined,
        code: form.code.trim(),
        admissionDate: form.admissionDate,
        registrationStatus: form.registrationStatus,
        notes: form.notes.trim() || undefined,
        roomId: form.roomId || undefined,
        bedId: form.bedId || undefined,
        contacts: form.contacts.map((contact) => ({
          ...contact,
          name: contact.name.trim(),
          relation: contact.relation.trim(),
          phone: contact.phone.trim(),
          alternatePhone: contact.alternatePhone?.trim() || undefined,
          email: contact.email?.trim() || undefined,
        })),
        situation: 'no_leito',
        situationUpdatedAt: now,
        situationHistory: [{ id: `${savedId}-situacao-1`, situation: 'no_leito', at: now, by: user.name, note: 'Situação inicial do cadastro.' }],
        transferHistory: form.roomId && form.bedId ? [{ id: `${savedId}-transferencia-1`, toRoomId: form.roomId, toBedId: form.bedId, at: now, reason: 'Acomodação inicial', by: user.name }] : [],
        signals: [],
        demo: true,
      }
      setElders((list) => [created, ...list])
    }
    setSaved(true)
    toast.success(current ? 'Cadastro atualizado.' : 'Idoso cadastrado.', 'As informações já estão disponíveis no módulo.')
    window.setTimeout(() => navigate(`/modulos/idosos/${savedId}`), 0)
  }

  return (
    <>
      {guard}
      <PageHeader
        title={current ? 'Editar cadastro' : 'Novo idoso'}
        description="Preencha as informações pessoais, institucionais e os contatos responsáveis."
        breadcrumbs={[{ label: 'Cadastro de idosos', to: '/modulos/idosos' }, ...(current ? [{ label: current.name, to: `/modulos/idosos/${current.id}` }, { label: 'Editar' }] : [{ label: 'Novo idoso' }])]}
      />
      <div className="max-w-5xl space-y-5">
        <Card>
          <SectionTitle title="Dados pessoais" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextInput label="Nome completo" required value={form.name} error={errors.name} onChange={(event) => set('name', event.target.value)} className="sm:col-span-2" />
            <TextInput label="Nome social" value={form.socialName} onChange={(event) => set('socialName', event.target.value)} />
            <TextInput label="Data de nascimento" type="date" required value={form.birthDate} error={errors.birthDate} onChange={(event) => set('birthDate', event.target.value)} />
            <TextInput label="CPF ou documento de identificação" value={form.document} error={errors.document} onChange={(event) => set('document', event.target.value)} />
            <TextInput label="Foto (URL opcional)" type="url" value={form.photoUrl} onChange={(event) => set('photoUrl', event.target.value)} />
            <Textarea label="Endereço" rows={3} value={form.address} onChange={(event) => set('address', event.target.value)} className="sm:col-span-2" />
          </div>
        </Card>

        <Card>
          <SectionTitle title="Dados institucionais" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <TextInput label="Identificador interno" required value={form.code} error={errors.code} onChange={(event) => set('code', event.target.value)} placeholder="Ex.: LIV-0200" />
            <TextInput label="Data de entrada" type="date" required value={form.admissionDate} error={errors.admissionDate} onChange={(event) => set('admissionDate', event.target.value)} />
            <SelectInput label="Situação cadastral" required value={form.registrationStatus} onChange={(event) => set('registrationStatus', event.target.value as ElderRegistrationStatus)} options={(Object.keys(ELDER_REGISTRATION_LABEL) as ElderRegistrationStatus[]).map((value) => ({ value, label: ELDER_REGISTRATION_LABEL[value] }))} />
            <Textarea label="Observações gerais" rows={4} value={form.notes} onChange={(event) => set('notes', event.target.value)} className="sm:col-span-2" />
          </div>
        </Card>

        <Card>
          <SectionTitle
            title="Responsáveis e contatos de emergência"
            description="Adicione um ou mais contatos vinculados."
            action={<Button size="sm" variant="secondary" onClick={() => set('contacts', [...form.contacts, emptyContact()])} leftIcon={<Plus className="size-4" />}>Adicionar contato</Button>}
          />
          <div className="mt-4 space-y-4">
            {form.contacts.length === 0 && <Alert tone="info" title="Nenhum contato adicionado">O cadastro pode ser salvo sem contatos, mas é recomendável informar ao menos um contato de emergência.</Alert>}
            {form.contacts.map((contact, index) => (
              <Card key={contact.id} className="bg-surface-2" pad="lg">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <p className="font-display font-bold text-ink">Contato {index + 1}</p>
                  <Button size="sm" variant="ghost" onClick={() => removeContact(index)} leftIcon={<Trash2 className="size-4" />}>Remover</Button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextInput label="Nome completo" required value={contact.name} error={errors[`contact-${index}-name`]} onChange={(event) => setContact(index, 'name', event.target.value)} />
                  <TextInput label="Parentesco ou vínculo" required value={contact.relation} error={errors[`contact-${index}-relation`]} onChange={(event) => setContact(index, 'relation', event.target.value)} />
                  <TextInput label="Telefone principal" type="tel" required value={contact.phone} error={errors[`contact-${index}-phone`]} onChange={(event) => setContact(index, 'phone', event.target.value)} />
                  <TextInput label="Telefone alternativo" type="tel" value={contact.alternatePhone ?? ''} onChange={(event) => setContact(index, 'alternatePhone', event.target.value)} />
                  <TextInput label="E-mail" type="email" value={contact.email ?? ''} error={errors[`contact-${index}-email`]} onChange={(event) => setContact(index, 'email', event.target.value)} className="sm:col-span-2" />
                  <Checkbox checked={contact.legalResponsible} onChange={(value) => setContact(index, 'legalResponsible', value)} label="Responsável legal" />
                  <Checkbox checked={contact.emergencyContact} onChange={(value) => setContact(index, 'emergencyContact', value)} label="Contato de emergência" />
                </div>
              </Card>
            ))}
          </div>
        </Card>

        {!current && (
          <Card>
            <SectionTitle title="Acomodação inicial" description="Opcional. Somente leitos disponíveis e aptos para ocupação são apresentados." />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <SelectInput
                label="Quarto"
                value={form.roomId}
                onChange={(event) => {
                  set('roomId', event.target.value)
                  set('bedId', '')
                }}
                options={[{ value: '', label: 'Sem acomodação inicial' }, ...availableRooms.map((room) => ({ value: room.id, label: `${room.wing} · Quarto ${room.code}` }))]}
              />
              <SelectInput
                label="Leito"
                value={form.bedId}
                error={errors.bedId}
                disabled={!form.roomId}
                onChange={(event) => set('bedId', event.target.value)}
                options={[{ value: '', label: 'Selecione' }, ...(selectedRoom?.beds.map((bed) => ({ value: bed.id, label: `Leito ${bed.label}` })) ?? [])]}
              />
            </div>
          </Card>
        )}

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" to={current ? `/modulos/idosos/${current.id}` : '/modulos/idosos'}>Cancelar</Button>
          <Button onClick={save} leftIcon={<Save className="size-5" />}>{current ? 'Salvar alterações' : 'Salvar cadastro'}</Button>
        </div>
      </div>
    </>
  )
}
