import { useMemo, useState } from 'react'
import { ArrowLeft, Save } from 'lucide-react'
import { Alert, Button, Card, NoPermission, PageHeader, SelectInput, Textarea, TextInput, useToast } from '@/components/ui'
import { MANUAL_REPORT_CATEGORY_LABEL, newManualReportId, type ManualReport, type ManualReportCategory } from '@/data/reports'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { useDemo } from '@/state/demo'
import { useSession, useUser } from '@/state/session'
import { useCollection } from '@/state/store'
import { useNavigate, useParams } from 'react-router'

export default function RelatorioForm() {
  const { reportId } = useParams()
  const [reports, setReports] = useCollection('manualReports')
  const { can } = useSession()
  const user = useUser()
  const { forceError } = useDemo()
  const navigate = useNavigate()
  const toast = useToast()
  const current = reports.find((report) => report.id === reportId)
  const editing = !!reportId
  const [saved, setSaved] = useState(false)
  const [form, setForm] = useState(() => ({
    title: current?.title ?? '',
    category: current?.category ?? ('institucional' as ManualReportCategory),
    referenceFrom: current?.referenceFrom ?? '',
    referenceTo: current?.referenceTo ?? '',
    content: current?.content ?? '',
    notes: current?.notes ?? '',
  }))
  const initial = useMemo(() => JSON.stringify(form), []) // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify(form) !== initial
  const guard = useUnsavedGuard(dirty && !saved)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => ({ ...previous, [key]: '' }))
  }

  if (!can('relatorio.manage')) return <NoPermission what={editing ? 'a edição de relatórios' : 'a criação de relatórios'} />
  if (editing && !current) {
    return <Alert tone="warn" title="Relatório não encontrado">Este relatório não existe na sessão atual.</Alert>
  }

  const save = () => {
    const next: Record<string, string> = {}
    if (form.title.trim().length < 3) next.title = 'Informe um título com pelo menos 3 caracteres.'
    if (!form.content.trim()) next.content = 'Escreva o conteúdo do relatório.'
    if ((form.referenceFrom && !form.referenceTo) || (!form.referenceFrom && form.referenceTo)) next.referenceTo = 'Informe as duas datas do período ou deixe ambas vazias.'
    if (form.referenceFrom && form.referenceTo && form.referenceFrom > form.referenceTo) next.referenceTo = 'A data final deve ser igual ou posterior à inicial.'
    setErrors(next)
    if (Object.keys(next).length) return toast.error('Revise os campos destacados.', 'O relatório ainda não foi salvo.')
    if (forceError) return toast.error('Não foi possível salvar o relatório.', 'O conteúdo foi mantido. Tente novamente.')

    const now = new Date().toISOString()
    let savedId = current?.id
    if (current) {
      setReports((list) => list.map((report) => report.id === current.id ? {
        ...report,
        title: form.title.trim(),
        category: form.category,
        referenceFrom: form.referenceFrom || undefined,
        referenceTo: form.referenceTo || undefined,
        content: form.content.trim(),
        notes: form.notes.trim() || undefined,
        updatedAt: now,
        updatedById: user.id,
        updatedByName: user.name,
      } : report))
    } else {
      savedId = newManualReportId()
      const created: ManualReport = {
        id: savedId,
        title: form.title.trim(),
        category: form.category,
        referenceFrom: form.referenceFrom || undefined,
        referenceTo: form.referenceTo || undefined,
        content: form.content.trim(),
        notes: form.notes.trim() || undefined,
        createdAt: now,
        createdById: user.id,
        createdByName: user.name,
        updatedAt: now,
        updatedById: user.id,
        updatedByName: user.name,
      }
      setReports((list) => [created, ...list])
    }
    setSaved(true)
    toast.success(current ? 'Relatório atualizado.' : 'Relatório salvo.', 'O documento está disponível na página principal de Relatórios.')
    window.setTimeout(() => navigate(`/modulos/relatorios/${savedId}`), 0)
  }

  return (
    <>
      {guard}
      <PageHeader
        title={current ? 'Editar relatório' : 'Criar relatório'}
        description={current ? 'Atualize o conteúdo sem alterar o identificador do documento.' : 'Redija um documento completo e salve-o durante esta sessão.'}
        breadcrumbs={[
          { label: 'Relatórios', to: '/modulos/relatorios' },
          ...(current ? [{ label: current.title, to: `/modulos/relatorios/${current.id}` }, { label: 'Editar' }] : [{ label: 'Criar relatório' }]),
        ]}
        actions={<Button to="/modulos/relatorios" variant="secondary" leftIcon={<ArrowLeft className="size-5" />}>Voltar</Button>}
      />
      <Card className="max-w-4xl" pad="lg">
        <div className="space-y-5">
          <TextInput label="Título do relatório" required value={form.title} error={errors.title} onChange={(event) => set('title', event.target.value)} placeholder="Ex.: Relatório mensal da gestão assistencial" />
          <SelectInput
            label="Tipo ou categoria"
            required
            value={form.category}
            onChange={(event) => set('category', event.target.value as ManualReportCategory)}
            options={(Object.keys(MANUAL_REPORT_CATEGORY_LABEL) as ManualReportCategory[]).map((value) => ({ value, label: MANUAL_REPORT_CATEGORY_LABEL[value] }))}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextInput label="Data inicial ou de referência" type="date" value={form.referenceFrom} onChange={(event) => set('referenceFrom', event.target.value)} />
            <TextInput label="Data final" type="date" min={form.referenceFrom} value={form.referenceTo} error={errors.referenceTo} onChange={(event) => set('referenceTo', event.target.value)} />
          </div>
          <Textarea
            label="Conteúdo do relatório"
            required
            rows={14}
            value={form.content}
            error={errors.content}
            counter={{ value: form.content.length, max: 12000 }}
            onChange={(event) => set('content', event.target.value)}
            hint="Use múltiplos parágrafos e quebras de linha para organizar o documento."
          />
          <Textarea label="Observações adicionais" rows={4} value={form.notes} onChange={(event) => set('notes', event.target.value)} />
          <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-5">
            <Button variant="secondary" to={current ? `/modulos/relatorios/${current.id}` : '/modulos/relatorios'}>Cancelar</Button>
            <Button onClick={save} leftIcon={<Save className="size-5" />}>{current ? 'Salvar alterações' : 'Salvar relatório'}</Button>
          </div>
        </div>
      </Card>
    </>
  )
}
