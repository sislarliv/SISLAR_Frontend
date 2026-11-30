import { ArrowLeft, CalendarRange, Pencil, UserRound } from 'lucide-react'
import { Badge, Button, Card, EmptyState, KeyValue, PageHeader, SectionTitle } from '@/components/ui'
import { MANUAL_REPORT_CATEGORY_LABEL } from '@/data/reports'
import { formatDate, formatDateTime } from '@/lib/format'
import { useSession } from '@/state/session'
import { useCollection } from '@/state/store'
import { useParams } from 'react-router'

export default function RelatorioDetalhe() {
  const { reportId } = useParams()
  const [reports] = useCollection('manualReports')
  const { can } = useSession()
  const report = reports.find((item) => item.id === reportId)

  if (!report) {
    return <EmptyState title="Relatório não encontrado" description="Este relatório não existe na sessão atual." action={<Button to="/modulos/relatorios">Voltar aos relatórios</Button>} />
  }

  const period = report.referenceFrom
    ? report.referenceTo && report.referenceTo !== report.referenceFrom
      ? `${formatDate(`${report.referenceFrom}T12:00:00`)} a ${formatDate(`${report.referenceTo}T12:00:00`)}`
      : formatDate(`${report.referenceFrom}T12:00:00`)
    : 'Não informado'

  return (
    <>
      <PageHeader
        title={report.title}
        description="Visualização completa do relatório salvo."
        breadcrumbs={[{ label: 'Relatórios', to: '/modulos/relatorios' }, { label: report.title }]}
        actions={
          <>
            <Button to="/modulos/relatorios" variant="secondary" leftIcon={<ArrowLeft className="size-5" />}>Voltar</Button>
            {can('relatorio.manage') && <Button to={`/modulos/relatorios/${report.id}/editar`} leftIcon={<Pencil className="size-5" />}>Editar relatório</Button>}
          </>
        }
      />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.65fr)]">
        <Card pad="lg">
          <div className="mb-6 flex flex-wrap items-center gap-2 border-b border-line pb-5">
            <Badge tone="teal">{MANUAL_REPORT_CATEGORY_LABEL[report.category]}</Badge>
            <Badge tone="neutral">{report.id}</Badge>
          </div>
          <SectionTitle title="Conteúdo" icon={<CalendarRange />} />
          <div className="whitespace-pre-wrap text-base leading-relaxed text-ink">{report.content}</div>
          {report.notes && (
            <div className="mt-8 border-t border-line pt-5">
              <SectionTitle level={3} title="Observações adicionais" />
              <p className="whitespace-pre-wrap text-ink-2">{report.notes}</p>
            </div>
          )}
        </Card>
        <Card>
          <SectionTitle title="Informações do relatório" icon={<UserRound />} />
          <KeyValue
            cols={1}
            items={[
              { label: 'Categoria', value: MANUAL_REPORT_CATEGORY_LABEL[report.category] },
              { label: 'Período ou referência', value: period },
              { label: 'Criado por', value: report.createdByName },
              { label: 'Criado em', value: formatDateTime(report.createdAt) },
              { label: 'Última edição por', value: report.updatedByName },
              { label: 'Última edição em', value: formatDateTime(report.updatedAt) },
            ]}
          />
        </Card>
      </div>
    </>
  )
}
