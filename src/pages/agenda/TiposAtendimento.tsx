import { useState } from 'react'
import { Clock, Pencil, Plus, Power, PowerOff, Tags } from 'lucide-react'
import { Badge, Button, ConfirmDialog, DataTable, EmptyState, ErrorState, PageHeader, SegmentedControl, SelectInput, SkeletonList, Sheet, Switch, TextInput, useToast, type Column } from '@/components/ui'
import { useLoadState } from '@/hooks/useLoadState'
import { cx, plural } from '@/lib/format'
import type { ApptType, ColorId } from '@/data/agenda'
import { COLORS, useAgenda } from './shared'

const DURATIONS = [10, 15, 20, 30, 40, 45, 60, 90, 120]
const blank = (): Omit<ApptType, 'id'> => ({ name: '', color: 'azul', duration: 30, active: true, requireReason: false, allowOverlap: false })

const Swatch = ({ color }: { color: ColorId }) => <span aria-hidden className={cx('inline-block size-4 shrink-0 rounded-[5px] ring-2 ring-surface shadow-1', COLORS[color].dot)} />

export default function TiposAtendimento() {
  const { types, setTypes } = useAgenda()
  const toast = useToast()
  const { status, retry } = useLoadState('agenda:tipos')
  const [editing, setEditing] = useState<ApptType | 'novo' | null>(null)
  const [toggling, setToggling] = useState<ApptType | null>(null)

  const columns: Column<ApptType>[] = [
    {
      key: 'name',
      header: 'Nome',
      cell: (t) => (
        <span className="flex items-center gap-3 font-semibold text-ink">
          <span aria-hidden className={cx('h-8 w-1.5 rounded-full', COLORS[t.color].bar)} />
          {t.name}
        </span>
      ),
    },
    { key: 'color', header: 'Cor', cell: (t) => <span className="flex items-center gap-2 text-ink-2"><Swatch color={t.color} />{COLORS[t.color].label}</span> },
    { key: 'dur', header: 'Duração padrão', cell: (t) => <span className="whitespace-nowrap text-ink-2">{t.duration} min</span> },
    { key: 'rules', header: 'Regras', cell: (t) => <Rules t={t} /> },
    { key: 'st', header: 'Status', cell: (t) => <StatusPill active={t.active} /> },
    { key: 'act', header: 'Ações', cell: (t) => <Actions t={t} />, className: 'text-right' },
  ]
  function Actions({ t }: { t: ApptType }) {
    return (
      <div data-no-row className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="secondary" leftIcon={<Pencil className="size-4" />} onClick={() => setEditing(t)} aria-label={`Editar ${t.name}`}>
          Editar
        </Button>
        <Button size="sm" variant="ghost" leftIcon={t.active ? <PowerOff className="size-4" /> : <Power className="size-4" />} onClick={() => (t.active ? setToggling(t) : toggle(t))} aria-label={`${t.active ? 'Inativar' : 'Ativar'} ${t.name}`}>
          {t.active ? 'Inativar' : 'Ativar'}
        </Button>
      </div>
    )
  }
  const toggle = (t: ApptType) => {
    setTypes((l) => l.map((x) => (x.id === t.id ? { ...x, active: !x.active } : x)))
    toast.success(`"${t.name}" ${t.active ? 'inativado' : 'ativado'}`, t.active ? 'Não aparece mais para novos atendimentos. Os já marcados continuam na agenda.' : undefined)
    setToggling(null)
  }

  return (
    <div className="min-w-0 space-y-5">
      <PageHeader
        title="Tipos de atendimento e serviços"
        description="Cadastre os tipos que aparecem na agenda: cor, duração padrão e regras de reagendamento e sobreposição."
        breadcrumbs={[{ label: 'Início', to: '/' }, { label: 'Agenda', to: '/agenda' }, { label: 'Tipos de atendimento' }]}
        actions={
          <Button leftIcon={<Plus className="size-5" />} onClick={() => setEditing('novo')}>
            Novo tipo de atendimento
          </Button>
        }
      />
      {status === 'loading' && <SkeletonList count={6} lines={1} />}
      {status === 'error' && <ErrorState onRetry={retry} />}
      {status === 'ready' && types.length === 0 && (
        <EmptyState icon={<Tags />} title="Nenhum tipo cadastrado" description="Cadastre o primeiro tipo para começar a marcar atendimentos." action={<Button leftIcon={<Plus className="size-5" />} onClick={() => setEditing('novo')}>Novo tipo de atendimento</Button>} />
      )}
      {status === 'ready' && types.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink-2">
            {plural(types.length, 'tipo', 'tipos')} · {types.filter((t) => t.active).length} ativos
          </p>
          <DataTable
            caption="Tipos de atendimento"
            columns={columns}
            rows={types}
            rowKey={(t) => t.id}
            renderCard={(t) => (
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="flex items-center gap-2 text-lg font-bold text-ink">
                    <Swatch color={t.color} />
                    {t.name}
                  </p>
                  <StatusPill active={t.active} />
                </div>
                <p className="flex items-center gap-1.5 text-sm text-ink-2">
                  <Clock className="size-4" aria-hidden /> {t.duration} min · cor {COLORS[t.color].label.toLowerCase()}
                </p>
                <Rules t={t} />
                <Actions t={t} />
              </div>
            )}
          />
        </div>
      )}

      <TypeSheet
        key={editing === 'novo' ? 'novo' : editing?.id ?? 'x'}
        open={!!editing}
        initial={editing && editing !== 'novo' ? editing : null}
        onClose={() => setEditing(null)}
        onSave={(v, id) => {
          if (id) setTypes((l) => l.map((x) => (x.id === id ? { ...x, ...v } : x)))
          else setTypes((l) => [...l, { ...v, id: `t-${Math.random().toString(36).slice(2, 8)}` }])
          toast.success(id ? 'Tipo atualizado' : 'Tipo de atendimento criado')
          setEditing(null)
        }}
        names={types.map((t) => ({ id: t.id, name: t.name }))}
      />
      <ConfirmDialog
        open={!!toggling}
        tone="warn"
        title={`Inativar "${toggling?.name}"?`}
        description="O tipo deixa de aparecer ao marcar novos atendimentos. Os atendimentos já marcados continuam na agenda."
        confirmLabel="Inativar"
        onConfirm={() => toggling && toggle(toggling)}
        onCancel={() => setToggling(null)}
      />
    </div>
  )
}

const StatusPill = ({ active }: { active: boolean }) => <Badge tone={active ? 'ok' : 'neutral'}>{active ? 'Ativo' : 'Inativo'}</Badge>

function Rules({ t }: { t: ApptType }) {
  if (!t.requireReason && !t.allowOverlap) return <span className="text-sm text-ink-3">Sem regras especiais</span>
  return (
    <div className="flex flex-wrap gap-1.5">
      {t.requireReason && <Badge tone="petrol">Exige motivo</Badge>}
      {t.allowOverlap && <Badge tone="warn">Permite sobreposição</Badge>}
    </div>
  )
}

function TypeSheet({ open, initial, onClose, onSave, names }: { open: boolean; initial: ApptType | null; onClose: () => void; onSave: (v: Omit<ApptType, 'id'>, id?: string) => void; names: { id: string; name: string }[] }) {
  const [v, setV] = useState<Omit<ApptType, 'id'>>(() => (initial ? { ...initial } : blank()))
  const [err, setErr] = useState('')
  const submit = () => {
    const name = v.name.trim()
    if (name.length < 2) return setErr('Informe o nome do tipo.')
    if (names.some((n) => n.id !== initial?.id && n.name.toLowerCase() === name.toLowerCase())) return setErr('Já existe um tipo com este nome.')
    onSave({ ...v, name }, initial?.id)
  }
  const durations = DURATIONS.includes(v.duration) ? DURATIONS : [...DURATIONS, v.duration].sort((a, b) => a - b)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={initial ? 'Editar tipo de atendimento' : 'Novo tipo de atendimento'}
      description="Defina como este tipo aparece e se comporta na agenda."
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit}>{initial ? 'Salvar alterações' : 'Criar tipo'}</Button>
        </div>
      }
    >
      <div className="space-y-5">
        <TextInput label="Nome" required data-autofocus value={v.name} error={err || undefined} onChange={(e) => (setV({ ...v, name: e.target.value }), setErr(''))} placeholder="Ex.: Terapia ocupacional" maxLength={40} />

        <fieldset>
          <legend className="mb-1.5 text-base font-semibold text-ink">Cor na agenda</legend>
          <div role="radiogroup" aria-label="Cor na agenda" className="flex flex-wrap gap-2">
            {(Object.keys(COLORS) as ColorId[]).map((c) => {
              const on = v.color === c
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setV({ ...v, color: c })}
                  className={cx('inline-flex min-h-[var(--tap)] items-center gap-2 rounded-full border-[1.5px] px-3.5 text-sm font-semibold', on ? 'border-primary bg-primary-soft text-primary' : 'border-line-strong bg-surface text-ink hover:bg-surface-2')}
                >
                  <Swatch color={c} />
                  {COLORS[c].label}
                </button>
              )
            })}
          </div>
          <div className={cx('mt-3 flex items-center gap-3 rounded-[var(--r-sm)] border border-line p-2.5 pl-4 relative overflow-hidden', COLORS[v.color].card)} aria-hidden>
            <span className={cx('absolute inset-y-0 left-0 w-1.5', COLORS[v.color].bar)} />
            <span className={cx('text-sm font-bold', COLORS[v.color].ink)}>{v.name.trim() || 'Nome do tipo'}</span>
            <span className="text-xs text-ink-2">Prévia do cartão</span>
          </div>
        </fieldset>

        <SelectInput label="Duração padrão" required value={String(v.duration)} onChange={(e) => setV({ ...v, duration: Number(e.target.value) })} options={durations.map((d) => ({ value: String(d), label: `${d} minutos` }))} />

        <div className="space-y-1.5">
          <p className="text-base font-semibold text-ink" id="ativo-label">Ativo</p>
          <SegmentedControl<'sim' | 'nao'>
            label="Ativo"
            value={v.active ? 'sim' : 'nao'}
            onChange={(x) => setV({ ...v, active: x === 'sim' })}
            options={[
              { value: 'sim', label: 'Sim' },
              { value: 'nao', label: 'Não' },
            ]}
          />
        </div>

        <div className="divide-y divide-line rounded-[var(--r-md)] border border-line px-4">
          <Switch label="Exigir motivo ao reagendar ou cancelar" description="A equipe precisa escrever o motivo antes de confirmar." checked={v.requireReason} onChange={(x) => setV({ ...v, requireReason: x })} />
          <Switch label="Permitir sobreposição de horários (exceção)" description="O mesmo profissional pode ter dois atendimentos deste tipo ao mesmo tempo, sem alerta de conflito." checked={v.allowOverlap} onChange={(x) => setV({ ...v, allowOverlap: x })} />
        </div>
      </div>
    </Sheet>
  )
}
