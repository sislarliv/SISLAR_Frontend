import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from 'react'
import { Archive, ArchiveRestore, CheckCircle2, Clock, Download, FileImage, FilePlus2, FileText, Info, Paperclip, Search, TriangleAlert, UploadCloud } from 'lucide-react'
import {
  Alert, Badge, Button, ConfirmDialog, EmptyState, ErrorState, KeyValue, NoPermission, ProgressBar, ReadOnlyNotice, SectionTitle, SegmentedControl, SelectInput, Sheet, SkeletonList, Spinner, Textarea, TextInput, Timeline, TimelineItem, useToast,
} from '@/components/ui'
import { useParamPatient } from '@/components/domain/patient'
import { useCollection, usePatientRecords } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useLoadState } from '@/hooks/useLoadState'
import { useUnsavedGuard } from '@/hooks/useUnsavedGuard'
import { DENIED_REASON } from '@/lib/permissions'
import type { DocumentItem, DocumentStatus } from '@/lib/types'
import { cx, formatBytes, formatDate, formatDateTime, uid } from '@/lib/format'
import { staffName } from '@/data/staff'
import { useFlagParam, useSaveFlow } from './_shared/recordsCommon'

type Ext = DocumentItem['ext']
const ACCEPT_EXT = ['pdf', 'jpg', 'jpeg', 'png', 'docx']
const MAX_MB = 10
const BASE_TYPES = ['Ficha de acolhimento', 'Termo de consentimento', 'Exame laboratorial', 'Relatório de consulta externa', 'Avaliação multiprofissional', 'Documento pessoal (cópia)', 'Outro']

const STATUS: Record<DocumentStatus, { label: string; tone: 'ok' | 'neutral' | 'warn'; icon: ReactNode }> = {
  vigente: { label: 'Vigente', tone: 'ok', icon: <CheckCircle2 /> },
  arquivado: { label: 'Arquivado', tone: 'neutral', icon: <Archive /> },
  pendente: { label: 'Pendente', tone: 'warn', icon: <Clock /> },
}
const StatusBadge = ({ s }: { s: DocumentStatus }) => (
  <Badge tone={STATUS[s].tone} icon={STATUS[s].icon}>
    {STATUS[s].label}
  </Badge>
)
function FileIcon({ ext, size = 'md' }: { ext: Ext; size?: 'md' | 'lg' }) {
  const img = ext === 'jpg' || ext === 'png'
  return (
    <span className={cx('flex shrink-0 items-center justify-center rounded-[var(--r-md)] [&>svg]:size-6', size === 'lg' ? 'size-14' : 'size-11', img ? 'bg-orange-soft text-orange-ink' : ext === 'docx' ? 'bg-primary-soft text-primary' : 'bg-teal-soft text-teal-ink')} aria-hidden>
      {img ? <FileImage /> : <FileText />}
    </span>
  )
}
const ExtBadge = ({ ext }: { ext: Ext }) => <Badge tone="neutral">{ext.toUpperCase()}</Badge>
const normName = (s: string) => s.trim().toLowerCase()

/* ---------------- Anexar ---------------- */
interface PickedFile {
  name: string
  size: number
}
function UploadSheet({ open, onClose, patientId, types }: { open: boolean; onClose: () => void; patientId: string; types: string[] }) {
  const { user } = useSession()
  const toast = useToast()
  const [docs, setDocs] = useCollection('documents')
  const fileInput = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<PickedFile | null>(null)
  const [phase, setPhase] = useState<'idle' | 'uploading' | 'done' | 'error'>('idle')
  const [progress, setProgress] = useState(0)
  const [invalid, setInvalid] = useState('')
  const [drag, setDrag] = useState(false)
  const [type, setType] = useState('')
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [dup, setDup] = useState(false)
  const [saved, setSaved] = useState(false)
  const { saving, failed, run, reset } = useSaveFlow()

  useEffect(() => {
    if (open) {
      setFile(null)
      setPhase('idle')
      setProgress(0)
      setInvalid('')
      setType('')
      setName('')
      setDesc('')
      setErrors({})
      setDup(false)
      setSaved(false)
      reset()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const failTrigger = !!file && file.name.toLowerCase().includes('erro')
  useEffect(() => {
    if (phase !== 'uploading') return
    if (progress >= 100) return setPhase('done')
    if (failTrigger && progress >= 60) return setPhase('error')
    const t = setTimeout(() => setProgress((p) => p + 10), 110)
    return () => clearTimeout(t)
  }, [phase, progress, failTrigger])

  const dirty = open && !saved && (!!file || desc !== '')
  const guard = useUnsavedGuard(dirty)

  const pick = (f?: File) => {
    if (!f) return
    const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
    if (!ACCEPT_EXT.includes(ext)) {
      setFile(null)
      setPhase('idle')
      return setInvalid(`Arquivo não aceito: ".${ext || 'sem extensão'}". Envie PDF, JPG, PNG ou DOCX.`)
    }
    if (f.size > MAX_MB * 1024 * 1024) {
      setFile(null)
      setPhase('idle')
      return setInvalid(`O arquivo tem ${(f.size / 1048576).toFixed(1).replace('.', ',')} MB e o limite é de ${MAX_MB} MB. Reduza o tamanho e tente de novo.`)
    }
    setInvalid('')
    setFile({ name: f.name, size: f.size })
    setName(f.name)
    setProgress(0)
    setPhase('uploading')
    setErrors({})
  }
  const retryUpload = () => {
    // a demonstração só falha quando o nome contém "erro": na nova tentativa o envio é concluído
    setFile((f) => (f ? { ...f, name: f.name.replace(/erro/gi, 'ok') } : f))
    setProgress(0)
    setPhase('uploading')
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    pick(e.dataTransfer.files?.[0])
  }

  const create = () => {
    if (!user || !file) return
    const ext = (file.name.split('.').pop()?.toLowerCase() ?? 'pdf').replace('jpeg', 'jpg') as Ext
    const doc: DocumentItem = {
      id: uid('dc'),
      patientId,
      name: name.trim(),
      type,
      at: new Date().toISOString(),
      authorId: user.id,
      status: 'vigente',
      ext,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      description: desc.trim() || undefined,
    }
    run(
      () => setDocs((l) => [doc, ...l]),
      () => {
        setSaved(true)
        setDup(false)
        toast.success('Documento anexado', 'Ele já aparece na lista de documentos vigentes.')
        setTimeout(onClose, 0)
      },
    )
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (!file) er.file = 'Selecione um arquivo para anexar.'
    else if (phase === 'uploading') er.file = 'Aguarde o envio terminar.'
    else if (phase === 'error') er.file = 'O envio falhou. Use "Tentar novamente".'
    if (!type) er.type = 'Escolha o tipo do documento.'
    if (!name.trim()) er.name = 'Informe o nome do documento.'
    setErrors(er)
    if (Object.keys(er).length) return
    const exists = docs.some((d) => d.patientId === patientId && normName(d.name) === normName(name))
    if (exists) setDup(true)
    else create()
  }

  return (
    <>
      {guard}
      <Sheet
        open={open}
        onClose={() => !saving && onClose()}
        title="Anexar documento"
        description="PDF, JPG, PNG ou DOCX, até 10 MB. O conteúdo do arquivo não é armazenado nesta demonstração."
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" form="doc-form" loading={saving && !dup} leftIcon={<Paperclip className="size-5" />}>
              Anexar documento
            </Button>
          </div>
        }
      >
        <form id="doc-form" onSubmit={submit} noValidate className="space-y-5">
          {failed && !dup && (
            <Alert tone="danger" title="Não foi possível anexar o documento">
              Nada foi alterado. Tente novamente.
            </Alert>
          )}
          <div>
            <p className="mb-1.5 text-base font-semibold text-ink">
              Arquivo <span className="float-right text-xs font-semibold text-danger-ink">Obrigatório</span>
            </p>
            <div
              onDragOver={(e) => (e.preventDefault(), setDrag(true))}
              onDragLeave={() => setDrag(false)}
              onDrop={onDrop}
              className={cx('flex flex-col items-center gap-2 rounded-[var(--r-lg)] border-2 border-dashed p-5 text-center transition', drag ? 'border-primary bg-primary-soft' : errors.file || invalid ? 'border-danger bg-danger-soft/40' : 'border-line-strong bg-surface-2')}
            >
              <UploadCloud className="size-9 text-teal-ink" aria-hidden />
              <p className="text-base text-ink">Arraste o arquivo para cá ou</p>
              <Button variant="secondary" leftIcon={<FilePlus2 className="size-5" />} onClick={() => fileInput.current?.click()}>
                Escolher arquivo
              </Button>
              <input ref={fileInput} type="file" className="sr-only" tabIndex={-1} aria-label="Selecionar arquivo" accept=".pdf,.jpg,.jpeg,.png,.docx" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} />
            </div>
            {(invalid || errors.file) && (
              <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm font-semibold text-danger-ink">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {invalid || errors.file}
              </p>
            )}
            {file && (
              <div className="mt-3 rounded-[var(--r-md)] border border-line bg-surface p-3" data-surface>
                <div className="flex items-center gap-3">
                  <Paperclip className="size-5 shrink-0 text-ink-2" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{file.name}</p>
                    <p className="text-sm text-ink-3">{formatBytes(Math.max(1, Math.round(file.size / 1024)))}</p>
                  </div>
                  {phase === 'done' && (
                    <Badge tone="ok" icon={<CheckCircle2 />}>
                      Enviado
                    </Badge>
                  )}
                  {phase === 'error' && (
                    <Badge tone="danger" icon={<TriangleAlert />}>
                      Falhou
                    </Badge>
                  )}
                </div>
                {phase === 'uploading' && (
                  <div className="mt-2 space-y-1">
                    <ProgressBar value={progress} label="Progresso do envio" />
                    <p className="text-sm text-ink-2" role="status">
                      Enviando… {progress}%
                    </p>
                  </div>
                )}
                {phase === 'error' && (
                  <div className="mt-2 space-y-2">
                    <p className="text-sm text-danger-ink" role="alert">
                      Não conseguimos concluir o envio deste arquivo. Nada foi anexado.
                    </p>
                    <Button size="sm" variant="secondary" onClick={retryUpload}>
                      Tentar novamente
                    </Button>
                  </div>
                )}
              </div>
            )}
            <p className="mt-3 flex items-start gap-2 rounded-[var(--r-md)] bg-primary-soft px-3 py-2 text-sm text-ink">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              <span>
                Dica da demonstração: um arquivo com &quot;erro&quot; no nome simula falha no envio; extensão não aceita (ex.: .exe) ou arquivo acima de 10 MB mostra erro de arquivo inválido; um nome que já existe neste prontuário pede confirmação de nova versão.
              </span>
            </p>
          </div>
          <SelectInput label="Tipo de documento" required placeholder="Selecione o tipo" value={type} onChange={(e) => setType(e.target.value)} options={types.map((t) => ({ value: t, label: t }))} error={errors.type} />
          <TextInput label="Nome do documento" required value={name} onChange={(e) => setName(e.target.value)} error={errors.name} hint="Preenchido com o nome do arquivo; você pode ajustar." />
          <Textarea label="Descrição" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Do que se trata este documento, se necessário" />
        </form>
      </Sheet>
      <ConfirmDialog
        open={dup}
        tone="warn"
        title="Nome de documento já existente"
        description="Já existe um documento com este nome. Anexar mesmo assim como nova versão?"
        confirmLabel="Sim, anexar como nova versão"
        cancelLabel="Voltar e ajustar o nome"
        loading={saving}
        onConfirm={create}
        onCancel={() => !saving && setDup(false)}
      >
        {failed && (
          <Alert tone="danger" title="Não foi possível anexar">
            Nada foi alterado. Tente novamente.
          </Alert>
        )}
      </ConfirmDialog>
    </>
  )
}

/* ---------------- Detalhe ---------------- */
function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const can = useCan()
  const { user } = useSession()
  const toast = useToast()
  const [list, setDocs] = useCollection('documents')
  const doc = list.find((d) => d.id === id)
  const [downloading, setDownloading] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const sv = useSaveFlow()
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  if (!doc || !user) return null
  const archived = doc.status === 'arquivado'

  const download = () => {
    setDownloading(true)
    timer.current = setTimeout(() => {
      setDownloading(false)
      toast.info('Download simulado', 'Nenhum arquivo real é gerado nesta demonstração.')
    }, 1000)
  }
  const archive = () =>
    sv.run(
      () => setDocs((l) => l.map((d) => (d.id === id ? { ...d, status: 'arquivado', archivedAt: new Date().toISOString(), archivedById: user.id } : d))),
      () => {
        setConfirm(false)
        toast.success('Documento arquivado', 'Ele foi mantido e pode ser restaurado em Arquivados.')
      },
    )
  const restore = () =>
    sv.run(
      () => setDocs((l) => l.map((d) => (d.id === id ? { ...d, status: 'vigente', archivedAt: undefined, archivedById: undefined } : d))),
      () => toast.success('Documento restaurado', 'Ele voltou para a lista de vigentes.'),
    )

  return (
    <>
      <Sheet
        open
        variant="drawer"
        size="md"
        onClose={() => !confirm && onClose()}
        title="Detalhes do documento"
        footer={
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={download} loading={downloading} leftIcon={<Download className="size-5" />} lockedReason={can('documento.download') ? undefined : DENIED_REASON}>
              {downloading ? 'Preparando…' : 'Baixar'}
            </Button>
            {archived ? (
              <Button variant="soft" onClick={restore} loading={sv.saving} leftIcon={<ArchiveRestore className="size-5" />} lockedReason={can('documento.archive') ? undefined : DENIED_REASON}>
                Restaurar
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setConfirm(true)} leftIcon={<Archive className="size-5" />} lockedReason={can('documento.archive') ? undefined : DENIED_REASON}>
                Arquivar
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-5">
          <div className="flex items-start gap-3">
            <FileIcon ext={doc.ext} size="lg" />
            <div className="min-w-0">
              <p className="break-words font-display text-lg font-bold text-ink">{doc.name}</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                <ExtBadge ext={doc.ext} />
                <StatusBadge s={doc.status} />
              </div>
            </div>
          </div>
          {downloading && <Spinner label="Preparando download simulado" />}
          {sv.failed && (
            <Alert tone="danger" title="Não foi possível concluir a ação">
              Nada foi alterado. Tente novamente.
            </Alert>
          )}
          {archived && <ReadOnlyNotice>Este documento está arquivado: ele não aparece na lista principal, mas foi mantido e pode ser restaurado.</ReadOnlyNotice>}
          <KeyValue
            cols={1}
            items={[
              { label: 'Tipo', value: doc.type },
              { label: 'Tamanho', value: formatBytes(doc.sizeKb) },
              { label: 'Anexado em', value: formatDateTime(doc.at) },
              { label: 'Anexado por', value: staffName(doc.authorId) },
              { label: 'Descrição', value: doc.description ?? 'Sem descrição.' },
              { label: 'Registro vinculado', value: doc.linkedRecord ?? 'Nenhum registro vinculado.' },
            ]}
          />
          <section aria-label="Histórico do documento">
            <h3 className="mb-3 font-display text-base font-bold text-ink">Histórico</h3>
            <Timeline>
              <TimelineItem icon={<Paperclip />} tone="teal" time={formatDateTime(doc.at)} title="Documento anexado" meta={staffName(doc.authorId)} last={!doc.archivedAt} />
              {doc.archivedAt && <TimelineItem icon={<Archive />} tone="neutral" time={formatDateTime(doc.archivedAt)} title="Documento arquivado" meta={doc.archivedById ? staffName(doc.archivedById) : undefined} last />}
            </Timeline>
          </section>
        </div>
      </Sheet>
      <ConfirmDialog
        open={confirm}
        tone="warn"
        title="Arquivar este documento?"
        description="O documento não será apagado. Ele sai da lista principal, continua guardado no prontuário e pode ser restaurado a qualquer momento em Arquivados."
        confirmLabel="Arquivar documento"
        loading={sv.saving}
        onConfirm={archive}
        onCancel={() => !sv.saving && setConfirm(false)}
      />
    </>
  )
}

/* ---------------- Página ---------------- */
type StatusFilter = 'vigentes' | 'arquivados' | 'todos'

export default function Documentos() {
  const patient = useParamPatient()
  const can = useCan()
  const { documents } = usePatientRecords(patient?.id)
  const { status, retry } = useLoadState(`documents:${patient?.id}`)
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [sf, setSf] = useState<StatusFilter>('vigentes')
  const [selected, setSelected] = useState<string | null>(null)
  const [open, close, show] = useFlagParam('anexar')

  const types = useMemo(() => [...new Set([...BASE_TYPES, ...documents.map((d) => d.type)])], [documents])
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase()
    return documents.filter((d) => (sf === 'todos' ? true : sf === 'arquivados' ? d.status === 'arquivado' : d.status !== 'arquivado') && (!type || d.type === type) && (!n || d.name.toLowerCase().includes(n)))
  }, [documents, q, type, sf])

  if (!patient) return null
  if (!can('documento.view')) return <NoPermission what="os documentos deste prontuário" compact />
  const canUpload = can('documento.upload')
  const attachBtn = (
    <Button leftIcon={<Paperclip className="size-5" />} onClick={show} lockedReason={canUpload ? undefined : DENIED_REASON}>
      Anexar documento
    </Button>
  )
  const archivedCount = documents.filter((d) => d.status === 'arquivado').length
  const clear = () => {
    setQ('')
    setType('')
    setSf('vigentes')
  }

  return (
    <div className="space-y-5">
      <SectionTitle level={2} title="Documentos" description="Arquivos anexados ao prontuário" action={attachBtn} />
      {!canUpload && <ReadOnlyNotice />}

      {status === 'loading' && <SkeletonList count={4} />}
      {status === 'error' && <ErrorState title="Não foi possível carregar os documentos" onRetry={retry} />}
      {status === 'ready' && (
        <>
          {documents.length === 0 ? (
            <EmptyState icon={<FileText />} title={`Nenhum documento anexado para ${patient.treatment}`} description="Anexe fichas, termos, exames e outros arquivos do prontuário." action={canUpload ? attachBtn : undefined} />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_16rem]">
                <TextInput label="Buscar por nome" type="search" icon={<Search className="size-5" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Digite parte do nome" />
                <SelectInput label="Tipo" placeholder="Todos os tipos" value={type} onChange={(e) => setType(e.target.value)} options={types.map((t) => ({ value: t, label: t }))} />
              </div>
              <SegmentedControl<StatusFilter>
                label="Situação dos documentos"
                value={sf}
                onChange={setSf}
                options={[
                  { value: 'vigentes', label: 'Vigentes' },
                  { value: 'arquivados', label: `Arquivados (${archivedCount})` },
                  { value: 'todos', label: 'Todos' },
                ]}
              />
              {rows.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Search />}
                  title={sf === 'arquivados' && !q && !type ? 'Nenhum documento arquivado' : 'Nenhum documento encontrado'}
                  description="Nenhum documento corresponde aos filtros escolhidos. Documentos arquivados não aparecem em Vigentes, mas continuam guardados."
                  action={
                    <Button variant="secondary" onClick={clear}>
                      Limpar filtros
                    </Button>
                  }
                />
              ) : (
                <>
                  <p className="text-sm text-ink-3" role="status">
                    {rows.length} {rows.length === 1 ? 'documento' : 'documentos'}
                  </p>
                  <ul className="space-y-3 md:hidden" aria-label="Documentos">
                    {rows.map((d) => (
                      <li key={d.id}>
                        <button type="button" onClick={() => setSelected(d.id)} data-surface className="flex min-h-[var(--tap)] w-full items-start gap-3 rounded-[var(--r-lg)] border border-line bg-surface p-4 text-left shadow-1 active:scale-[0.99]">
                          <FileIcon ext={d.ext} />
                          <span className="min-w-0 flex-1 space-y-1.5">
                            <span className="block break-words font-semibold text-ink">{d.name}</span>
                            <span className="flex flex-wrap gap-2">
                              <ExtBadge ext={d.ext} />
                              <StatusBadge s={d.status} />
                            </span>
                            <span className="block text-sm text-ink-2">{d.type}</span>
                            <span className="block text-sm text-ink-3">
                              {formatDate(d.at)} · {staffName(d.authorId)} · {formatBytes(d.sizeKb)}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <div data-surface className="hidden overflow-hidden rounded-[var(--r-lg)] border border-line bg-surface shadow-1 md:block">
                    <table className="w-full border-collapse text-left">
                      <caption className="sr-only">Documentos do prontuário</caption>
                      <thead>
                        <tr className="border-b border-line bg-surface-2">
                          {['Documento', 'Tipo', 'Data', 'Anexado por', 'Tamanho', 'Situação'].map((h) => (
                            <th key={h} scope="col" className="px-4 py-3 text-sm font-bold text-ink-2">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((d) => (
                          <tr key={d.id} className="border-b border-line last:border-0 hover:bg-primary-soft/40">
                            <td className="px-4 py-3">
                              <button type="button" onClick={() => setSelected(d.id)} className="flex min-h-[var(--tap)] items-center gap-3 text-left font-semibold text-primary hover:underline">
                                <FileIcon ext={d.ext} />
                                <span className="max-w-72 break-words">{d.name}</span>
                                <ExtBadge ext={d.ext} />
                              </button>
                            </td>
                            <td className="px-4 py-3 text-ink-2">{d.type}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-ink-2">{formatDate(d.at)}</td>
                            <td className="px-4 py-3 text-ink-2">{staffName(d.authorId)}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-ink-2">{formatBytes(d.sizeKb)}</td>
                            <td className="px-4 py-3">
                              <StatusBadge s={d.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </>
          )}
        </>
      )}

      {selected && <Detail key={selected} id={selected} onClose={() => setSelected(null)} />}
      {canUpload && <UploadSheet open={open} onClose={close} patientId={patient.id} types={types} />}
    </div>
  )
}
