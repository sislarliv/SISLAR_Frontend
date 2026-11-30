import { useMemo, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { ArrowDown, ArrowUp, CheckCircle2, Plus, Trash2 } from 'lucide-react'
import { Alert, Breadcrumbs, Button, Card, ConfirmDialog, EmptyState, IconButton, PageHeader, SearchSelect, SectionTitle, SelectInput, TextInput, Textarea } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useDemo } from '@/state/demo'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { DENIED_REASON } from '@/lib/permissions'
import { cx, dateInputOffset, formatDate, todayInput, uid } from '@/lib/format'
import { STAFF } from '@/data/staff'
import type { Pop, PopStatus } from '@/lib/types'
import { norm, POP_CATEGORIES, POP_MODULES, STATUS_LABEL } from './shared'

interface FItem { k: string; text: string }
interface FSection { id: string; title: string; items: FItem[] }
const newItem = (text = ''): FItem => ({ k: uid('i'), text })
const newSection = (): FSection => ({ id: uid('s'), title: '', items: [newItem()] })
const inputDate = (iso: string) => {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const toIso = (d: string) => new Date(`${d}T12:00:00`).toISOString()

export default function PopForm() {
  const { popId } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const can = useCan()
  const { user } = useSession()
  const { forceError } = useDemo()
  const [pops, setPops] = useCollection('pops')
  const existing = popId ? pops.find((p) => p.id === popId) : undefined
  const isEdit = !!popId
  const newVersion = isEdit && sp.get('versao') === 'nova'
  const canManage = can('pop.manage')
  const lock = canManage ? undefined : DENIED_REASON

  const [code, setCode] = useState(existing?.code ?? '')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [category, setCategory] = useState(existing?.category ?? '')
  const [responsibleId, setResponsibleId] = useState(existing?.responsibleId ?? user?.id ?? '')
  const [status, setStatus] = useState<PopStatus>(existing?.status ?? 'rascunho')
  const [validFrom, setValidFrom] = useState(existing ? inputDate(existing.validFrom) : todayInput())
  const [validUntil, setValidUntil] = useState(existing ? inputDate(existing.validUntil) : dateInputOffset(365))
  const [purpose, setPurpose] = useState(existing?.purpose ?? '')
  const [sections, setSections] = useState<FSection[]>(existing ? existing.sections.map((s) => ({ id: s.id, title: s.title, items: s.items.map((t) => newItem(t)) })) : [newSection()])
  const [related, setRelated] = useState<string[]>(existing?.related.map((r) => r.label) ?? [])
  const [summary, setSummary] = useState('')

  const [dirty, setDirty] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [confirm, setConfirm] = useState<null | 'publicar' | 'rascunho'>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [done, setDone] = useState<null | { id: string; code: string; draft: boolean }>(null)
  const guard = useUnsavedGuard(dirty && !done)

  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    setDirty(true)
    set(v)
  }
  const needsSummary = isEdit && !!existing && (newVersion || existing.status !== 'rascunho')

  const errors = useMemo(() => {
    const e: Record<string, string> = {}
    const c = code.trim()
    if (!c) e.code = 'Informe o código do POP.'
    else if (pops.some((p) => p.id !== popId && norm(p.code) === norm(c))) e.code = 'Já existe um POP com este código.'
    if (!title.trim()) e.title = 'Informe o título.'
    if (!category) e.category = 'Escolha a categoria.'
    if (!responsibleId) e.responsibleId = 'Escolha o responsável.'
    if (!validFrom) e.validFrom = 'Informe o início da vigência.'
    if (!validUntil) e.validUntil = 'Informe a validade.'
    else if (validFrom && validUntil < validFrom) e.validUntil = 'A validade deve ser igual ou posterior ao início.'
    if (purpose.trim().length < 10) e.purpose = 'Descreva a finalidade (mínimo de 10 caracteres).'
    sections.forEach((s) => {
      if (!s.title.trim()) e[`st-${s.id}`] = 'Informe o título da seção.'
      if (s.items.length === 0 || s.items.every((i) => !i.text.trim())) e[`si-${s.id}`] = 'Inclua ao menos um item.'
    })
    if (needsSummary && summary.trim().length < 5) e.summary = 'Descreva o que mudou nesta versão.'
    return e
  }, [code, title, category, responsibleId, validFrom, validUntil, purpose, sections, summary, needsSummary, pops, popId])

  const draftErrors = { code: errors.code, title: errors.title }
  const show = (k: string) => (submitted ? errors[k] : k === 'code' ? errors.code : undefined)

  if (isEdit && !existing) {
    return <EmptyState title="POP não encontrado" description="Não é possível editar um procedimento que não existe." action={<Button to="/pop">Voltar para a lista de POPs</Button>} />
  }

  if (done) {
    return (
      <div className="mx-auto max-w-xl py-6">
        <Card pad="lg" className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto size-14 text-ok-ink" aria-hidden />
          <h1 className="font-display text-2xl font-bold text-ink">{done.draft ? 'Rascunho salvo' : 'POP salvo com sucesso'}</h1>
          <p className="text-ink-2">{done.code} {done.draft ? 'foi salvo como rascunho e ainda não é referência oficial.' : 'já está disponível para consulta rápida.'}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button to={`/pop/${done.id}`}>Ver o POP</Button>
            <Button to="/pop" variant="secondary">Ir para a lista de POPs</Button>
          </div>
        </Card>
      </div>
    )
  }

  const setSec = (id: string, fn: (s: FSection) => FSection) => {
    setDirty(true)
    setSections((l) => l.map((s) => (s.id === id ? fn(s) : s)))
  }
  const moveSec = (i: number, d: -1 | 1) => {
    setDirty(true)
    setSections((l) => {
      const a = [...l]
      ;[a[i], a[i + d]] = [a[i + d], a[i]]
      return a
    })
  }
  const toggleRel = (label: string) => {
    setDirty(true)
    setRelated((r) => (r.includes(label) ? r.filter((x) => x !== label) : [...r, label]))
  }

  const attempt = (mode: 'publicar' | 'rascunho') => {
    setSubmitted(true)
    const bad = mode === 'rascunho' ? Object.values(draftErrors).some(Boolean) : Object.keys(errors).length > 0
    if (bad) {
      setTimeout(() => (document.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus(), 50)
      return
    }
    setFailed(false)
    setConfirm(mode)
  }

  const save = () => {
    if (!confirm) return
    const draft = confirm === 'rascunho'
    setSaving(true)
    setFailed(false)
    setTimeout(() => {
      setSaving(false)
      if (forceError) {
        setFailed(true)
        return
      }
      const cleanSections = sections
        .map((s) => ({ id: s.id, title: s.title.trim() || 'Sem título', items: s.items.map((i) => i.text.trim()).filter(Boolean) }))
        .filter((s) => s.items.length > 0 || !draft)
      const rel = [
        ...(existing?.related.filter((r) => !POP_MODULES.includes(r.label) && related.includes(r.label)) ?? []),
        ...related.filter((l) => POP_MODULES.includes(l)).map((label) => ({ kind: 'modulo' as const, label })),
      ]
      const base = { code: code.trim().toUpperCase(), title: title.trim(), category, responsibleId, status: draft ? ('rascunho' as const) : status, validFrom: toIso(validFrom || todayInput()), validUntil: toIso(validUntil || dateInputOffset(365)), purpose: purpose.trim(), sections: cleanSections, related: rel }
      let id = existing?.id ?? uid('pop')
      if (existing) {
        const bump = needsSummary && !draft
        setPops((l) =>
          l.map((p) =>
            p.id !== existing.id
              ? p
              : {
                  ...p,
                  ...base,
                  version: bump ? p.version + 1 : p.version,
                  versions: bump ? [...p.versions, { version: p.version, at: new Date().toISOString(), byId: user?.id ?? p.responsibleId, summary: summary.trim(), validUntil: p.validUntil, sections: p.sections }] : p.versions,
                },
          ),
        )
      } else {
        const created: Pop = { id, ...base, version: 1, versions: [] }
        setPops((l) => [created, ...l])
      }
      setDone({ id, code: base.code, draft })
      setConfirm(null)
    }, 800)
  }

  const title0 = newVersion ? 'Nova versão do POP' : isEdit ? 'Editar POP' : 'Cadastrar POP'

  return (
    <div className="space-y-5 pb-28">
      {guard}
      <Breadcrumbs items={[{ label: 'Início', to: '/' }, { label: 'POP', to: '/pop' }, ...(existing ? [{ label: existing.code, to: `/pop/${existing.id}` }] : []), { label: title0 }]} />
      <PageHeader title={title0} description="Campos marcados como obrigatórios precisam ser preenchidos para salvar. O rascunho exige apenas código e título." />
      {!canManage && <Alert tone="warn" title="Sem permissão para salvar">{DENIED_REASON}</Alert>}
      {newVersion && existing && <Alert tone="info" title={`Criando a versão ${existing.version + 1}`}>A versão {existing.version} será guardada no histórico, somente para leitura.</Alert>}
      {submitted && Object.keys(errors).length > 0 && <Alert tone="danger" title="Revise os campos destacados">Há {Object.keys(errors).length} {Object.keys(errors).length === 1 ? 'campo que precisa' : 'campos que precisam'} de atenção.</Alert>}

      <Card className="space-y-4">
        <SectionTitle title="Identificação" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextInput label="Código" required value={code} onChange={(e) => touch(setCode)(e.target.value)} error={show('code')} placeholder="POP-ENF-008" hint="Único para cada procedimento." />
          <SelectInput label="Categoria" required value={category} onChange={(e) => touch(setCategory)(e.target.value)} error={show('category')} placeholder="Selecione" options={Array.from(new Set([...POP_CATEGORIES, ...(category ? [category] : [])])).map((c) => ({ value: c, label: c }))} />
        </div>
        <TextInput label="Título" required value={title} onChange={(e) => touch(setTitle)(e.target.value)} error={show('title')} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SearchSelect label="Responsável" required value={responsibleId} onChange={touch(setResponsibleId)} error={show('responsibleId')} options={STAFF.map((s) => ({ value: s.id, label: s.name, description: s.roleLabel }))} />
          <SelectInput label="Situação" value={status} onChange={(e) => touch(setStatus)(e.target.value as PopStatus)} options={(Object.keys(STATUS_LABEL) as PopStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))} hint="Salvar como POP usa esta situação; rascunho sempre fica como rascunho." />
        </div>
      </Card>

      <Card className="space-y-4">
        <SectionTitle title="Vigência" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextInput label="Início da vigência" required type="date" value={validFrom} onChange={(e) => touch(setValidFrom)(e.target.value)} error={show('validFrom')} />
          <TextInput label="Validade" required type="date" value={validUntil} onChange={(e) => touch(setValidUntil)(e.target.value)} error={show('validUntil')} />
        </div>
      </Card>

      <Card className="space-y-4">
        <SectionTitle title="Finalidade" />
        <Textarea label="Finalidade do procedimento" required rows={3} value={purpose} maxLength={400} counter={{ value: purpose.length, max: 400 }} onChange={(e) => touch(setPurpose)(e.target.value)} error={show('purpose')} hint="Uma ou duas frases que expliquem para que serve o POP." />
      </Card>

      <Card className="space-y-4">
        <SectionTitle title="Procedimento" description="Organize em seções, cada uma com seus itens ou passos." />
        {sections.map((s, i) => (
          <div key={s.id} className="space-y-3 rounded-[var(--r-md)] border border-line bg-surface-2 p-3 sm:p-4">
            <div className="flex items-start gap-2">
              <TextInput className="min-w-0 flex-1" label={`Seção ${i + 1}`} required value={s.title} onChange={(e) => setSec(s.id, (x) => ({ ...x, title: e.target.value }))} error={show(`st-${s.id}`)} placeholder="Ex.: Passo a passo" hint="Seções com “passo” ou “rotina” no título aparecem numeradas." />
              <div className="flex shrink-0 pt-7">
                <IconButton label={`Mover seção ${i + 1} para cima`} disabled={i === 0} onClick={() => moveSec(i, -1)} className="disabled:opacity-40"><ArrowUp className="size-5" /></IconButton>
                <IconButton label={`Mover seção ${i + 1} para baixo`} disabled={i === sections.length - 1} onClick={() => moveSec(i, 1)} className="disabled:opacity-40"><ArrowDown className="size-5" /></IconButton>
                <IconButton label={`Remover seção ${i + 1}`} disabled={sections.length === 1} onClick={() => { setDirty(true); setSections((l) => l.filter((x) => x.id !== s.id)) }} className="text-danger-ink disabled:opacity-40"><Trash2 className="size-5" /></IconButton>
              </div>
            </div>
            <ul className="space-y-2">
              {s.items.map((it, j) => (
                <li key={it.k} className="flex items-start gap-2">
                  <Textarea className="min-w-0 flex-1" label={`Item ${j + 1}`} rows={2} value={it.text} onChange={(e) => setSec(s.id, (x) => ({ ...x, items: x.items.map((y) => (y.k === it.k ? { ...y, text: e.target.value } : y)) }))} />
                  <IconButton label={`Remover item ${j + 1} da seção ${i + 1}`} disabled={s.items.length === 1} onClick={() => setSec(s.id, (x) => ({ ...x, items: x.items.filter((y) => y.k !== it.k) }))} className={cx('mt-7 text-danger-ink disabled:opacity-40')}><Trash2 className="size-5" /></IconButton>
                </li>
              ))}
            </ul>
            {show(`si-${s.id}`) && <p role="alert" className="text-sm font-semibold text-danger-ink">{show(`si-${s.id}`)}</p>}
            <Button size="sm" variant="secondary" leftIcon={<Plus className="size-4" />} onClick={() => setSec(s.id, (x) => ({ ...x, items: [...x.items, newItem()] }))}>Adicionar item</Button>
          </div>
        ))}
        <Button variant="soft" leftIcon={<Plus className="size-5" />} onClick={() => { setDirty(true); setSections((l) => [...l, newSection()]) }}>Adicionar seção</Button>
      </Card>

      <Card className="space-y-3">
        <SectionTitle title="Relação com módulos" description="Opcional. Marque onde este procedimento é usado." />
        <div role="group" aria-label="Módulos relacionados" className="flex flex-wrap gap-2">
          {POP_MODULES.map((m) => {
            const on = related.includes(m)
            return (
              <button key={m} type="button" aria-pressed={on} onClick={() => toggleRel(m)} className={cx('min-h-[var(--tap)] rounded-full border-[1.5px] px-4 text-sm font-semibold', on ? 'border-primary bg-primary text-primary-ink' : 'border-line-strong bg-surface text-ink hover:bg-surface-2')}>
                {on ? '✓ ' : ''}{m}
              </button>
            )
          })}
        </div>
      </Card>

      {needsSummary && (
        <Card className="space-y-3">
          <SectionTitle title="Registro da alteração" />
          <Textarea label="Resumo da alteração" required rows={3} value={summary} onChange={(e) => touch(setSummary)(e.target.value)} error={show('summary')} hint="Aparece no histórico de versões." />
        </Card>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 shadow-3 backdrop-blur lg:left-[var(--sidebar-w,0px)]">
        <div className="mx-auto flex max-w-5xl flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="ghost" onClick={() => nav(existing ? `/pop/${existing.id}` : '/pop')}>Cancelar</Button>
          {(!existing || existing.status === 'rascunho') && <Button variant="secondary" onClick={() => attempt('rascunho')} lockedReason={lock}>Salvar rascunho</Button>}
          <Button onClick={() => attempt('publicar')} lockedReason={lock}>Salvar POP</Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        loading={saving}
        title={confirm === 'rascunho' ? 'Salvar como rascunho?' : 'Salvar POP?'}
        description={confirm === 'rascunho' ? 'O POP ficará como rascunho e não será referência oficial.' : needsSummary ? `Será registrada a versão ${(existing?.version ?? 0) + 1} e a anterior ficará no histórico. Vigência até ${formatDate(toIso(validUntil || todayInput()))}.` : 'O procedimento ficará disponível para consulta rápida.'}
        confirmLabel={confirm === 'rascunho' ? 'Salvar rascunho' : 'Salvar POP'}
        onCancel={() => !saving && setConfirm(null)}
        onConfirm={save}
      >
        {failed && (
          <Alert tone="danger" title="Não foi possível salvar" className="mt-3">
            Houve um problema de comunicação e nada foi alterado. Use “Salvar” novamente para tentar de novo.
          </Alert>
        )}
      </ConfirmDialog>
    </div>
  )
}
