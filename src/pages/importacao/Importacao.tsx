import { useMemo, useRef, useState } from 'react'
import { CheckCircle2, Download, FileUp, TriangleAlert, Upload } from 'lucide-react'
import { Alert, Badge, Button, Card, ChoiceGroup, ConfirmDialog, DataTable, EmptyState, ErrorState, NoPermission, PageHeader, SectionTitle, SkeletonList, Stat, Textarea, useToast, type Column } from '@/components/ui'
import { useCollection } from '@/state/store'
import { useCan, useSession } from '@/state/session'
import { useSupply } from '@/state/supply'
import { useLoadState } from '@/hooks/useLoadState'
import { STOCK_TEMPLATE, TEMP_TEMPLATE, validateStockCsv, validateTempCsv, type ImportRow } from '@/lib/import'
import { staffName } from '@/data/staff'
import { formatDateTime } from '@/lib/format'
import type { ImportLog } from '@/lib/supply-types'

type Kind = ImportLog['kind']
const KIND_LABEL: Record<Kind, string> = { estoque: 'Estoque inicial', temperatura: 'Leituras de temperatura', prontuario: 'Leitura de prontuários' }
const MAX_BYTES = 1024 * 1024

interface Validated {
  fatal?: string
  rows: ImportRow<unknown>[]
  stock?: ReturnType<typeof validateStockCsv>['items']
  readings?: { equipmentId: string; at: string; valueC: number }[]
}

export default function Importacao() {
  const { status, retry } = useLoadState('importacao')
  const can = useCan()
  const { user } = useSession()
  const { commitImport } = useSupply()
  const [imports] = useCollection('imports')
  const [equipment] = useCollection('equipment')
  const toast = useToast()
  const fileRef = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<Kind>('estoque')
  const [text, setText] = useState('')
  const [filename, setFilename] = useState('texto-colado.csv')
  const [checked, setChecked] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [result, setResult] = useState<{ imported: number; total: number; kind: Kind } | null>(null)
  const [readErr, setReadErr] = useState('')

  const v = useMemo<Validated | null>(() => {
    if (checked === null) return null
    if (kind === 'estoque') {
      const r = validateStockCsv(checked)
      return { fatal: r.fatal, rows: r.rows, stock: r.items }
    }
    const r = validateTempCsv(checked, equipment)
    return { fatal: r.fatal, rows: r.rows, readings: r.rows.flatMap((x) => (x.data ? [x.data as { equipmentId: string; at: string; valueC: number }] : [])) }
  }, [checked, kind, equipment])

  if (!can('dados.import')) return <NoPermission what="a importação de dados" />

  const header = <PageHeader breadcrumbs={[{ label: 'Configurações', to: '/configuracoes' }, { label: 'Importação de dados' }]} title="Importação de dados" description="Carregue planilhas CSV para cadastrar estoque inicial ou leituras de temperatura em lote." />
  if (status === 'loading') return <>{header}<SkeletonList count={3} lines={3} /></>
  if (status === 'error') return <>{header}<ErrorState onRetry={retry} /></>

  const valid = v?.rows.filter((r) => r.data).length ?? 0
  const invalid = v ? v.rows.length - valid : 0
  const errorRows = v?.rows.filter((r) => r.errors.length) ?? []

  const download = () => {
    const blob = new Blob(['﻿' + (kind === 'estoque' ? STOCK_TEMPLATE : TEMP_TEMPLATE)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = kind === 'estoque' ? 'modelo-estoque-inicial.csv' : 'modelo-leituras-temperatura.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const reset = () => {
    setChecked(null)
    setResult(null)
    setReadErr('')
  }
  const onFile = (f?: File) => {
    reset()
    if (!f) return
    if (!/\.csv$/i.test(f.name)) return setReadErr('Escolha um arquivo com extensão .csv.')
    if (f.size > MAX_BYTES) return setReadErr('O arquivo excede 1 MB. Divida a planilha em partes menores.')
    const fr = new FileReader()
    fr.onerror = () => setReadErr('Não foi possível ler o arquivo. Tente novamente.')
    fr.onload = () => {
      setText(String(fr.result ?? ''))
      setFilename(f.name)
    }
    fr.readAsText(f)
  }

  const validate = () => {
    setResult(null)
    setReadErr('')
    if (!text.trim()) return setReadErr('Envie um arquivo ou cole o conteúdo do CSV.')
    setChecked(text)
  }

  const commit = () => {
    if (!v || !user) return
    const errors = errorRows.map((r) => `Linha ${r.line}: ${r.errors.join('; ')}`)
    const r = commitImport({ kind, filename, byId: user.id, total: v.rows.length, errors, items: v.stock, readings: v.readings })
    setConfirm(false)
    if (!r.ok) return toast.error('Importação não concluída', r.error)
    setResult({ imported: r.imported, total: v.rows.length, kind })
    toast.success('Importação concluída', `${r.imported} de ${v.rows.length} linhas importadas.`)
    setChecked(null)
    setText('')
  }

  const errCols: Column<ImportRow<unknown>>[] = [
    { key: 'l', header: 'Linha', cell: (r) => <strong className="tabular-nums">{r.line}</strong>, className: 'w-24' },
    { key: 'm', header: 'Motivo do erro', cell: (r) => r.errors.join('; ') },
  ]
  const logCols: Column<ImportLog>[] = [
    { key: 'f', header: 'Arquivo', cell: (l) => <span className="break-all font-semibold">{l.filename}</span> },
    { key: 'k', header: 'Tipo', cell: (l) => KIND_LABEL[l.kind] },
    { key: 'a', header: 'Data', cell: (l) => formatDateTime(l.at) },
    { key: 'b', header: 'Responsável', cell: (l) => staffName(l.byId) },
    { key: 't', header: 'Total', cell: (l) => l.total },
    { key: 'i', header: 'Importadas', cell: (l) => l.imported },
    { key: 'r', header: 'Rejeitadas', cell: (l) => l.rejected },
  ]

  return (
    <>
      {header}
      <div className="space-y-6">
        <Alert tone="warn" title="Demonstração: dados em memória">
          Nesta demonstração os dados importados ficam apenas na memória do navegador e somem ao recarregar a página. Linhas com erro não são gravadas: corrija a planilha e envie novamente. Em produção o servidor repetirá todas as validações.
        </Alert>

        <Card className="space-y-5">
          <SectionTitle title="1. Escolha o tipo e prepare o arquivo" />
          <ChoiceGroup
            label="O que você vai importar?"
            required
            value={kind}
            onChange={(k) => { setKind(k as Kind); reset() }}
            options={[
              { value: 'estoque', label: KIND_LABEL.estoque, description: 'Itens, lotes, validades e quantidades' },
              { value: 'temperatura', label: KIND_LABEL.temperatura, description: 'Leituras por equipamento, data e hora' },
              { value: 'prontuario', label: KIND_LABEL.prontuario, description: 'Leituras dos prontuários e pacientes' },
            ]}
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="secondary" leftIcon={<Download className="size-5" />} onClick={download}>Baixar modelo CSV</Button>
            <Button variant="secondary" leftIcon={<FileUp className="size-5" />} onClick={() => fileRef.current?.click()}>Escolher arquivo .csv</Button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label="Arquivo CSV" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          <Textarea label="Ou cole o conteúdo do CSV" rows={6} value={text} onChange={(e) => { setText(e.target.value); setFilename('texto-colado.csv'); reset() }} hint={`Arquivo atual: ${filename}. Separador ponto e vírgula ou vírgula; datas em DD/MM/AAAA.`} className="font-mono" />
          {readErr && <Alert tone="danger" title="Arquivo não aceito">{readErr}</Alert>}
          <Button leftIcon={<Upload className="size-5" />} onClick={validate}>Validar arquivo</Button>
        </Card>

        {v?.fatal && <Alert tone="danger" title="Não foi possível validar o arquivo">{v.fatal}</Alert>}

        {v && !v.fatal && (
          <Card className="space-y-5">
            <SectionTitle title="2. Prévia da validação" description={`${filename} · ${KIND_LABEL[kind]}`} />
            <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-3">
              <Stat label="Linhas lidas" value={v.rows.length} />
              <Stat label="Válidas" value={valid} tone="ok" icon={<CheckCircle2 />} />
              <Stat label="Com erro" value={invalid} tone={invalid ? 'warn' : 'neutral'} icon={<TriangleAlert />} />
            </div>
            {errorRows.length > 0 ? (
              <>
                <p className="text-sm text-ink-2">Estas linhas não serão importadas:</p>
                <DataTable
                  caption="Linhas com erro"
                  columns={errCols}
                  rows={errorRows}
                  rowKey={(r) => String(r.line)}
                  renderCard={(r) => (
                    <p className="text-sm"><Badge tone="warn">Linha {r.line}</Badge> <span className="ml-1 text-ink">{r.errors.join('; ')}</span></p>
                  )}
                />
              </>
            ) : (
              <Alert tone="ok" title="Nenhum erro encontrado">Todas as linhas passaram na validação.</Alert>
            )}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => setConfirm(true)} disabled={valid === 0} leftIcon={<CheckCircle2 className="size-5" />}>
                Importar {valid} {valid === 1 ? 'linha válida' : 'linhas válidas'}
              </Button>
              <Button variant="secondary" onClick={reset}>Descartar prévia</Button>
            </div>
            {valid === 0 && <p className="text-sm text-ink-2">Não há linhas válidas para importar.</p>}
          </Card>
        )}

        {result && (
          <Alert tone={result.imported === result.total ? 'ok' : 'warn'} title="Importação concluída">
            {result.imported} de {result.total} linhas de {KIND_LABEL[result.kind].toLowerCase()} foram importadas
            {result.imported < result.total ? `; ${result.total - result.imported} não foram gravadas (erros ou registros já existentes). Veja o histórico abaixo.` : '.'}
          </Alert>
        )}

        <section className="space-y-3">
          <SectionTitle title="Histórico de importações" description="Registro de cada importação confirmada nesta sessão." />
          {imports.length === 0 ? (
            <EmptyState compact title="Nenhuma importação realizada" description="Os envios confirmados aparecerão aqui." />
          ) : (
            <DataTable
              caption="Histórico de importações"
              columns={logCols}
              rows={imports}
              rowKey={(l) => l.id}
              renderCard={(l) => (
                <div className="space-y-1">
                  <p className="break-all font-bold text-ink">{l.filename}</p>
                  <p className="text-sm text-ink-2">{KIND_LABEL[l.kind]} · {formatDateTime(l.at)}</p>
                  <p className="text-sm text-ink-2">Por {staffName(l.byId)}</p>
                  <p className="text-sm text-ink">{l.total} linhas · <strong>{l.imported} importadas</strong> · {l.rejected} rejeitadas</p>
                  {l.errors.length > 0 && <p className="text-xs text-ink-3">{l.errors.slice(0, 2).join(' | ')}{l.errors.length > 2 ? ` (+${l.errors.length - 2})` : ''}</p>}
                </div>
              )}
            />
          )}
        </section>
      </div>

      <ConfirmDialog
        open={confirm}
        tone="info"
        title="Confirmar importação?"
        confirmLabel="Importar"
        onCancel={() => setConfirm(false)}
        onConfirm={commit}
        description={
          <>
            Serão importadas <strong>{valid}</strong> {valid === 1 ? 'linha válida' : 'linhas válidas'} de {KIND_LABEL[kind].toLowerCase()}.
            {invalid > 0 && <> {invalid} {invalid === 1 ? 'linha com erro será ignorada' : 'linhas com erro serão ignoradas'}.</>} Registros que já existirem serão ignorados. Os dados ficam só em memória nesta demonstração.
          </>
        }
      />
    </>
  )
}
