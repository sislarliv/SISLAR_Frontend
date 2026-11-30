import { useState, type FormEvent } from 'react'
import { BatteryMedium, Cpu, FlaskConical, Pencil, Plus, Power } from 'lucide-react'
import { Alert, Badge, Button, Card, DemoTag, EmptyState, ErrorState, NoPermission, SelectInput, Sheet, SkeletonList, TextInput, useToast } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useLoadState } from '@/hooks/useLoadState'
import { fmtC } from '@/lib/supply'
import { formatDateTime, relativeTime } from '@/lib/format'
import type { Sensor } from '@/lib/supply-types'
import { BatteryText, SensorBadge, parseTemp, sensorState } from './shared'

interface Form {
  id?: string
  label: string
  serial: string
  protocol: Sensor['protocol']
  intervalMin: string
  equipmentId: string
}
const blank = (): Form => ({ label: '', serial: '', protocol: 'MQTT', intervalMin: '15', equipmentId: '' })

const PROTOCOL_HELP: Record<Sensor['protocol'], string> = {
  MQTT: 'O sensor publica a leitura sozinho, em tempo real, em um canal assinado pelo sistema. Comum em sensores de rede Wi-Fi.',
  HTTP: 'O sensor, ou um módulo ligado a ele, envia a leitura ao sistema em intervalos fixos, como uma chamada web simples.',
  LoRaWAN: 'Rádio de longo alcance e bateria duradoura. A leitura chega por um gateway, útil quando não há Wi-Fi perto do freezer.',
}

export default function Sensores() {
  const { status, retry } = useLoadState('temp:sensores')
  const [sensors] = useCollection('sensors')
  const [equipment] = useCollection('equipment')
  const can = useCan()
  const { user } = useSession()
  const { saveSensor, setSensorActive, recordReading } = useSupply()
  const toast = useToast()
  const [form, setForm] = useState<Form | null>(null)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [formErr, setFormErr] = useState('')
  const [sim, setSim] = useState<Sensor | null>(null)
  const [simValue, setSimValue] = useState('')
  const [simErr, setSimErr] = useState('')

  if (!can('modulo.temperatura')) return <NoPermission what="os sensores" />
  if (status === 'loading') return <SkeletonList count={3} lines={3} />
  if (status === 'error') return <ErrorState onRetry={retry} />

  const manage = can('temperatura.manage')
  const lock = manage ? undefined : 'Exige a permissão de gerenciar sensores'
  const eqName = (id?: string) => equipment.find((e) => e.id === id)?.name
  const takenBy = (equipmentId: string) => sensors.find((s) => s.equipmentId === equipmentId && s.id !== form?.id)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f))

  const open = (f: Form) => {
    setErrs({})
    setFormErr('')
    setForm(f)
  }
  const submit = (ev: FormEvent) => {
    ev.preventDefault()
    if (!form) return
    const er: Record<string, string> = {}
    const iv = Number(form.intervalMin)
    if (form.label.trim().length < 3) er.label = 'Informe o nome (mín. 3 caracteres).'
    if (!form.serial.trim()) er.serial = 'Informe o número de série.'
    if (!Number.isInteger(iv) || iv < 1 || iv > 1440) er.intervalMin = 'Use um intervalo inteiro entre 1 e 1440 minutos.'
    setErrs(er)
    setFormErr('')
    if (Object.keys(er).length) return
    const r = saveSensor({ id: form.id, label: form.label, serial: form.serial, protocol: form.protocol, intervalMin: iv, equipmentId: form.equipmentId || undefined })
    if (!r.ok) return setFormErr(r.error)
    toast.success(form.id ? 'Sensor atualizado' : 'Sensor cadastrado', form.label.trim())
    setForm(null)
  }

  const simulate = () => {
    if (!sim?.equipmentId) return
    const v = parseTemp(simValue)
    if (v === null) return setSimErr('Informe a temperatura simulada (ex.: 5,2).')
    const r = recordReading({ equipmentId: sim.equipmentId, valueC: v, source: 'sensor', byId: user?.id })
    if (!r.ok) return setSimErr(r.error)
    if (r.outOfRange) toast.warn('Leitura simulada fora da faixa', r.alertId ? 'Um alerta foi aberto.' : 'Já existe alerta em aberto para este equipamento.')
    else toast.success('Leitura simulada registrada', `${eqName(sim.equipmentId)}: ${fmtC(v)}.`)
    setSim(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-base text-ink-2">{sensors.length} sensores cadastrados.</p>
        <Button leftIcon={<Plus className="size-5" />} onClick={() => open(blank())} lockedReason={lock}>Novo sensor</Button>
      </div>
      {!manage && <Alert tone="info" title="Somente consulta">Seu perfil pode ver os sensores, mas não cadastrar nem alterar.</Alert>}

      {sensors.length === 0 ? (
        <EmptyState icon={<Cpu />} title="Nenhum sensor cadastrado" description="Cadastre um sensor para vinculá-lo a um equipamento." action={<Button onClick={() => open(blank())} lockedReason={lock}>Novo sensor</Button>} />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {sensors.map((s) => (
            <li key={s.id} className="min-w-0">
              <Card className="flex h-full flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold text-ink">{s.label}</p>
                    <p className="text-sm text-ink-2">Série {s.serial} · {s.protocol}</p>
                  </div>
                  <SensorBadge state={sensorState(s)} />
                </div>
                <dl className="grid grid-cols-2 gap-2 text-sm">
                  <div className="col-span-2"><dt className="text-ink-3">Equipamento vinculado</dt><dd className="font-bold text-ink">{eqName(s.equipmentId) ?? 'Nenhum'}</dd></div>
                  <div><dt className="text-ink-3">Intervalo</dt><dd className="font-bold text-ink">{s.intervalMin} min</dd></div>
                  <div><dt className="flex items-center gap-1 text-ink-3"><BatteryMedium className="size-4" aria-hidden />Bateria</dt><dd className="font-bold text-ink"><BatteryText value={s.battery} /></dd></div>
                  <div className="col-span-2"><dt className="text-ink-3">Último contato</dt><dd className="font-bold text-ink">{s.lastSeenAt ? `${relativeTime(s.lastSeenAt)} (${formatDateTime(s.lastSeenAt)})` : 'Nunca'}</dd></div>
                </dl>
                <div className="mt-auto flex flex-col gap-2 min-[420px]:flex-row min-[420px]:flex-wrap">
                  <Button size="sm" variant="secondary" leftIcon={<Pencil className="size-4" />} onClick={() => open({ id: s.id, label: s.label, serial: s.serial, protocol: s.protocol, intervalMin: String(s.intervalMin), equipmentId: s.equipmentId ?? '' })} lockedReason={lock}>Editar</Button>
                  <Button size="sm" variant="secondary" leftIcon={<Power className="size-4" />} onClick={() => { const r = setSensorActive(s.id, !s.active); if (r.ok) toast.success(s.active ? 'Sensor desativado' : 'Sensor ativado', s.label) }} lockedReason={lock}>{s.active ? 'Desativar' : 'Ativar'}</Button>
                  <Button size="sm" variant="soft" leftIcon={<FlaskConical className="size-4" />} onClick={() => { setSim(s); setSimValue(''); setSimErr('') }} disabled={!s.active || !s.equipmentId} lockedReason={lock}>Simular leitura <DemoTag /></Button>
                </div>
                {(!s.equipmentId || !s.active) && <p className="text-xs text-ink-3">A simulação exige sensor ativo e vinculado a um equipamento.</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Card className="space-y-3">
        <h2 className="font-display text-xl font-extrabold text-ink">Contrato de integração futura</h2>
        <p className="text-base text-ink-2">Os sensores reais ainda não estão conectados: as leituras de sensor desta demonstração são simuladas. O endereço (endpoint) de recebimento será definido na etapa de integração, junto com a autenticação do dispositivo. Cada leitura enviada deverá conter os campos abaixo.</p>
        <pre className="overflow-x-auto rounded-[var(--r-md)] bg-surface-2 p-4 text-sm text-ink" tabIndex={0} aria-label="Exemplo do formato de mensagem"><code>{`{
  "serial": "TH-0041",
  "medidoEm": "2026-10-01T08:00:00-03:00",
  "temperaturaC": 4.8
}`}</code></pre>
        <ul className="list-disc space-y-1 pl-5 text-sm text-ink-2">
          <li><code className="font-bold text-ink">serial</code>: número de série cadastrado acima, identifica o sensor e o equipamento vinculado.</li>
          <li><code className="font-bold text-ink">medidoEm</code>: data e hora da medição em ISO-8601, com fuso horário.</li>
          <li><code className="font-bold text-ink">temperaturaC</code>: temperatura em graus Celsius, número decimal com ponto.</li>
        </ul>
        <p className="text-sm text-ink-3">O protocolo indica como o sensor fará a entrega das leituras quando a integração existir; hoje nenhum envio real é feito. O servidor repetirá as validações de faixa, duplicidade e horário futuro.</p>
      </Card>

      <Sheet open={!!form} onClose={() => setForm(null)} variant="drawer" title={form?.id ? 'Editar sensor' : 'Novo sensor'}>
        {form && (
          <form onSubmit={submit} className="space-y-4" noValidate>
            {formErr && <Alert tone="danger" title="Não foi possível salvar">{formErr}</Alert>}
            <TextInput label="Nome do sensor" required value={form.label} onChange={(e) => set('label', e.target.value)} error={errs.label} data-autofocus />
            <TextInput label="Número de série" required value={form.serial} onChange={(e) => set('serial', e.target.value)} error={errs.serial} />
            <SelectInput
              label="Como o sensor envia os dados"
              required
              value={form.protocol}
              onChange={(e) => set('protocol', e.target.value as Sensor['protocol'])}
              options={[
                { value: 'MQTT', label: 'MQTT (envio contínuo)' },
                { value: 'HTTP', label: 'HTTP (envio por requisição)' },
                { value: 'LoRaWAN', label: 'LoRaWAN (rádio de longo alcance)' },
              ]}
              hint={PROTOCOL_HELP[form.protocol]}
            />
            <TextInput label="Intervalo de envio" suffix="min" required inputMode="numeric" value={form.intervalMin} onChange={(e) => set('intervalMin', e.target.value.replace(/\D/g, ''))} error={errs.intervalMin} />
            <SelectInput
              label="Equipamento vinculado"
              value={form.equipmentId}
              onChange={(e) => set('equipmentId', e.target.value)}
              placeholder="Nenhum"
              options={equipment.map((e) => ({ value: e.id, label: e.name }))}
              hint={form.equipmentId && takenBy(form.equipmentId) ? `Este equipamento já usa o sensor "${takenBy(form.equipmentId)?.label}". Ao salvar, esse sensor será desvinculado (um sensor por equipamento).` : 'Um sensor por equipamento.'}
            />
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setForm(null)}>Cancelar</Button>
              <Button type="submit">Salvar sensor</Button>
            </div>
          </form>
        )}
      </Sheet>

      <Sheet open={!!sim} onClose={() => setSim(null)} variant="drawer" title="Simular leitura (DEMO)" description="Cria uma leitura com origem Sensor para testar alertas e gráficos. Nenhum dispositivo real é consultado.">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); simulate() }}>
          <Badge tone="neutral">DEMO</Badge>
          <p className="text-sm text-ink-2">Sensor: <strong className="text-ink">{sim?.label}</strong> · Equipamento: <strong className="text-ink">{eqName(sim?.equipmentId)}</strong></p>
          <TextInput label="Temperatura simulada" suffix="°C" required inputMode="decimal" value={simValue} onChange={(e) => { setSimValue(e.target.value); setSimErr('') }} error={simErr} data-autofocus />
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setSim(null)}>Cancelar</Button>
            <Button type="submit" leftIcon={<FlaskConical className="size-5" />}>Simular leitura</Button>
          </div>
        </form>
      </Sheet>
    </div>
  )
}
