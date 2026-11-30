import { useState } from 'react'
import { Info, Pencil, Phone, ShieldAlert } from 'lucide-react'
import type { CareDataGroup, Patient } from '@/lib/types'
import { DENIED_REASON } from '@/lib/permissions'
import { ageFrom, formatDate } from '@/lib/format'
import { STATUS_LABEL } from '@/data/patients'
import { useCan } from '@/state/session'
import { Badge, Button, Card, DemoTag, Disclosure, KeyValue, SectionTitle, SelectInput, Sheet, TextInput, useToast } from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'

export default function Dados() {
  const patient = useParamPatient()
  if (!patient) return null
  return <DadosInner key={patient.id} patient={patient} />
}

function DadosInner({ patient }: { patient: Patient }) {
  const can = useCan()
  const toast = useToast()
  // Cópia local: os moradores são sementes estáticas; a edição vale apenas nesta sessão.
  const [groups, setGroups] = useState<CareDataGroup[]>(patient.careData)
  const [edited, setEdited] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState(false)
  const [groupId, setGroupId] = useState(groups[0].id)
  const [draft, setDraft] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<number, string>>({})

  const startEdit = (id: string) => {
    const g = groups.find((x) => x.id === id) ?? groups[0]
    setGroupId(g.id)
    setDraft(g.fields.map((f) => f.value))
    setErrors({})
    setOpen(true)
  }
  const changeGroup = (id: string) => {
    const g = groups.find((x) => x.id === id)!
    setGroupId(id)
    setDraft(g.fields.map((f) => f.value))
    setErrors({})
  }
  const current = groups.find((g) => g.id === groupId)!

  const save = () => {
    const errs: Record<number, string> = {}
    draft.forEach((v, i) => {
      if (!v.trim()) errs[i] = 'Preencha o campo ou informe "Não informado".'
    })
    setErrors(errs)
    if (Object.keys(errs).length) return
    setSaving(true)
    setTimeout(() => {
      setGroups((gs) => gs.map((g) => (g.id === groupId ? { ...g, fields: g.fields.map((f, i) => ({ ...f, value: draft[i].trim() })) } : g)))
      setEdited((s) => new Set(s).add(groupId))
      setSaving(false)
      setOpen(false)
      toast.success('Alterações salvas', `${current.title} atualizado(a) nesta sessão.`)
    }, 800)
  }

  return (
    <div className="space-y-5">
      <SectionTitle
        title="Dados assistenciais"
        description="Informações de apoio ao cuidado. Não substituem o registro clínico."
        action={
          <Button variant="secondary" leftIcon={<Pencil className="size-5" />} onClick={() => startEdit(groups[0].id)} lockedReason={can('dados.edit') ? undefined : DENIED_REASON}>
            Editar dados
          </Button>
        }
      />
      <p className="-mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-3">
        <DemoTag /> Dados demonstrativos. {edited.size > 0 && <Badge tone="teal" icon={<Info />}>Editado nesta sessão</Badge>}
      </p>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle level={3} title="Identificação" />
          <KeyValue
            items={[
              { label: 'Código', value: patient.code },
              { label: 'Nome completo', value: patient.name },
              { label: 'Nascimento', value: `${formatDate(patient.birthDate)} (${ageFrom(patient.birthDate)} anos)` },
              { label: 'Sexo', value: patient.sex === 'F' ? 'Feminino' : 'Masculino' },
              { label: 'Data de acolhimento', value: formatDate(patient.admissionDate) },
              { label: 'Localização', value: `${patient.wing} · Quarto ${patient.room} · Leito ${patient.bed}` },
              { label: 'Situação atual', value: STATUS_LABEL[patient.status] },
            ]}
          />
        </Card>

        <div className="space-y-4">
          <Card>
            <SectionTitle level={3} title="Contatos" />
            <ul className="space-y-2">
              {patient.contacts.map((c) => (
                <li key={c.name} className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--r-md)] bg-surface-2 p-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                      {c.name}
                      {c.primary && <Badge tone="petrol">Principal</Badge>}
                    </p>
                    <p className="text-sm text-ink-3">{c.relation}</p>
                  </div>
                  <a href={`tel:${c.phone.replace(/\D/g, '')}`} className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-[var(--r-md)] px-3 font-semibold text-primary hover:bg-primary-soft">
                    <Phone className="size-5" aria-hidden /> <span className="tabular-nums">{c.phone}</span>
                  </a>
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <SectionTitle level={3} title="Alertas" />
            {patient.alerts.length === 0 ? (
              <p className="text-ink-3">Nenhum alerta cadastrado.</p>
            ) : (
              <ul className="space-y-2">
                {patient.alerts.map((a) => (
                  <li key={a.id} className="flex items-start gap-2">
                    <Badge tone={a.kind === 'alergia' ? 'danger' : 'warn'} icon={a.kind === 'alergia' ? <ShieldAlert /> : <Info />}>
                      {a.kind === 'alergia' ? 'Alergia' : 'Atenção'}
                    </Badge>
                    <div className="min-w-0">
                      <p className="text-ink">{a.label}</p>
                      {a.detail && <p className="text-sm text-ink-3">{a.detail}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <div className="space-y-3">
        {groups.map((g, i) => (
          <Disclosure key={g.id} title={g.title} summary={`${g.fields.length} campos`} defaultOpen={i === 0} badge={edited.has(g.id) ? <Badge tone="teal">Editado nesta sessão</Badge> : undefined}>
            <KeyValue items={g.fields} />
            <div className="mt-4">
              <Button variant="ghost" size="sm" leftIcon={<Pencil className="size-4" />} onClick={() => startEdit(g.id)} lockedReason={can('dados.edit') ? undefined : DENIED_REASON}>
                Editar este grupo
              </Button>
            </div>
          </Disclosure>
        ))}
      </div>

      <Sheet
        open={open}
        onClose={() => !saving && setOpen(false)}
        variant="drawer"
        title="Editar dados assistenciais"
        description="As alterações valem apenas nesta sessão de demonstração."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={save} loading={saving}>
              {saving ? 'Salvando…' : 'Salvar alterações'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <SelectInput label="Grupo" value={groupId} onChange={(e) => changeGroup(e.target.value)} options={groups.map((g) => ({ value: g.id, label: g.title }))} />
          {current.fields.map((f, i) => (
            <TextInput
              key={`${groupId}-${f.label}`}
              label={f.label}
              required
              value={draft[i] ?? ''}
              error={errors[i]}
              onChange={(e) => setDraft((d) => d.map((v, j) => (j === i ? e.target.value : v)))}
            />
          ))}
        </div>
      </Sheet>
    </div>
  )
}
