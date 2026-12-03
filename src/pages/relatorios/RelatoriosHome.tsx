import { buildXlsx } from '@/lib/xlsx'
import { useMemo, useState } from 'react'
import { Download, FileBarChart, FilePlus2, FileSpreadsheet, FileText, Printer, SearchX } from 'lucide-react'
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  KeyValue,
  NoPermission,
  PageHeader,
  SectionTitle,
  SelectInput,
  SkeletonList,
  TextInput,
  useToast,
  type Column,
} from '@/components/ui'
import { addDays, dateKey, STATUS_LABEL as APPOINTMENT_STATUS_LABEL } from '@/data/agenda'
import { atendimentosOf, ORIGIN_LABEL } from '@/data/atendimentos'
import { VISIT_STATUS_LABEL } from '@/data/visits'
import { buildSeedMembers, KIND_LABEL, type MemberKind } from '@/data/equipe'
import { EVENT_CATEGORY_LABEL, EVENT_STATUS_LABEL, type EventCategory, type EventStatus } from '@/data/events'
import { PATIENTS, STATUS_LABEL as PATIENT_STATUS_LABEL, WING_LIST } from '@/data/patients'
import { MANUAL_REPORT_CATEGORY_LABEL } from '@/data/reports'
import { buildSeedTasks, TASK_ASSIGNEES, TASK_STATUS } from '@/data/tarefas'
import { ACTION_STATUS_LABEL, PAE_STATUS_LABEL, effStatus, patientById } from '@/pages/pae/pae-utils'
import { staffName } from '@/data/staff'
import { useLoadState } from '@/hooks/useLoadState'
import { formatDate, formatDateTime } from '@/lib/format'
import { printNode } from '@/lib/print'
import { useSession } from '@/state/session'
import { useSupplyLoad } from '@/state/store'
import { useCollection } from '@/state/store'

type ReportType = 'idosos' | 'atendimentos' | 'medicamentos' | 'estoque' | 'visitas' | 'eventos' | 'equipe' | 'pae'
type ReportRow = Record<string, string | number>

const REPORT_LABEL: Record<ReportType, string> = {
  idosos: 'Idosos ativos e inativos',
  atendimentos: 'Atendimentos por período e situação',
  medicamentos: 'Medicamentos, consumo e pendências',
  estoque: 'Estoque e movimentações',
  visitas: 'Visitas e visitantes',
  eventos: 'Eventos institucionais e participantes',
  equipe: 'Funcionários, voluntários e tarefas',
  pae: 'PAEs e ações pendentes',
}

const MEMBERS = buildSeedMembers()
const TASKS = buildSeedTasks()
const APPOINTMENTS = PATIENTS.flatMap((patient) => atendimentosOf(patient.id))

const csvCell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`

export default function RelatoriosHome() {
  const { can } = useSession()
  const toast = useToast()
  const [type, setType] = useState<ReportType>('atendimentos')
  const [from, setFrom] = useState(dateKey(addDays(new Date(), -30)))
  const [to, setTo] = useState(dateKey(new Date()))
  const [statusFilter, setStatusFilter] = useState('')
  const [extraFilter, setExtraFilter] = useState('')
  // Dados do Grupo 2 vêm da API; módulos sem permissão ficam vazios.
  useSupplyLoad('farmacia', 'estoque', 'temperatura')
  const [stockItems] = useCollection('stockItems')
  const [movements] = useCollection('movements')
  const [administrations] = useCollection('administrations')
  const [events] = useCollection('events')
  const [manualReports] = useCollection('manualReports')
  const [paes] = useCollection('paes')
  const [visits] = useCollection('visits')
  const [paeTemplates] = useCollection('paeTemplates')
  const { status: loadStatus, retry } = useLoadState(`relatorios:${type}:${from}:${to}:${statusFilter}:${extraFilter}`, 350)

  const dateError = !from || !to ? 'Informe as datas inicial e final.' : from > to ? 'A data final deve ser igual ou posterior à data inicial.' : undefined
  const inRange = (value: string) => value.slice(0, 10) >= from && value.slice(0, 10) <= to

  const report = useMemo(() => {
    let rows: ReportRow[] = []
    let columns: string[] = []
    let source = ''
    let definition = ''
    let limitation: string | undefined
    let available = true
    let statuses: { value: string; label: string }[] = []
    let extras: { value: string; label: string }[] = []
    let extraLabel = 'Filtro adicional'

    if (type === 'idosos') {
      source = 'Cadastros demonstrativos de idosos disponíveis em src/data/patients.ts.'
      definition = 'A data do filtro corresponde à data de acolhimento. A situação exibida é assistencial.'
      limitation = 'A fonte atual não possui um campo de vínculo ativo/inativo. Para não inventar resultados, a situação cadastral é apresentada como “Não informada”.'
      columns = ['Código', 'Idoso', 'Acolhimento', 'Situação cadastral', 'Situação assistencial', 'Ala']
      statuses = Object.entries(PATIENT_STATUS_LABEL).map(([value, label]) => ({ value, label }))
      extras = WING_LIST.map((value) => ({ value, label: value }))
      extraLabel = 'Ala'
      rows = PATIENTS
        .filter((patient) => inRange(patient.admissionDate) && (!statusFilter || patient.status === statusFilter) && (!extraFilter || patient.wing === extraFilter))
        .map((patient) => ({
          Código: patient.code,
          Idoso: patient.name,
          Acolhimento: formatDate(patient.admissionDate),
          'Situação cadastral': 'Não informada',
          'Situação assistencial': PATIENT_STATUS_LABEL[patient.status],
          Ala: patient.wing,
        }))
    }

    if (type === 'atendimentos') {
      source = 'Histórico demonstrativo de atendimentos gerado por src/data/atendimentos.ts.'
      definition = 'Cada linha representa um atendimento. O período considera a data prevista ou realizada do registro.'
      columns = ['Data', 'Idoso', 'Atendimento', 'Profissional', 'Origem', 'Situação']
      statuses = Object.entries(APPOINTMENT_STATUS_LABEL).map(([value, label]) => ({ value, label }))
      extras = Object.entries(ORIGIN_LABEL).map(([value, label]) => ({ value, label }))
      extraLabel = 'Origem'
      rows = APPOINTMENTS
        .filter((item) => inRange(item.date) && (!statusFilter || item.status === statusFilter) && (!extraFilter || item.origin === extraFilter))
        .map((item) => ({
          Data: formatDate(`${item.date}T12:00:00`),
          Idoso: PATIENTS.find((patient) => patient.id === item.patientId)?.name ?? 'Idoso não identificado',
          Atendimento: item.typeId.replace('t-', ''),
          Profissional: item.proName,
          Origem: ORIGIN_LABEL[item.origin],
          Situação: APPOINTMENT_STATUS_LABEL[item.status],
        }))
    }

    if (type === 'medicamentos') {
      source = 'Coleções em memória de medicamentos, movimentações e administrações.'
      definition = 'Consumo soma as saídas no período; pendências incluem administrações recusadas, adiadas ou não administradas; saldo é a soma atual dos lotes.'
      columns = ['Medicamento', 'Saldo atual', 'Consumo no período', 'Pendências', 'Condição']
      statuses = [
        { value: 'regular', label: 'Regular' },
        { value: 'pendente', label: 'Com pendência' },
        { value: 'critico', label: 'Crítico' },
      ]
      extras = [
        { value: 'controlado', label: 'Controlados' },
        { value: 'refrigerado', label: 'Refrigerados' },
      ]
      extraLabel = 'Característica'
      const medicationItems = stockItems.filter((item) => item.kind === 'medicamento' && item.active)
      available = medicationItems.length > 0
      rows = medicationItems.flatMap((item) => {
        const balance = item.lots.reduce((sum, lot) => sum + lot.qty, 0)
        const consumption = movements.filter((movement) => movement.itemId === item.id && movement.type === 'saida' && inRange(movement.at)).reduce((sum, movement) => sum + Math.abs(movement.delta), 0)
        const pending = administrations.filter((administration) => administration.itemId === item.id && administration.status !== 'administrada' && inRange(administration.scheduledAt)).length
        const expired = item.lots.some((lot) => lot.qty > 0 && lot.expiry < dateKey(new Date()))
        const condition = balance === 0 || expired ? 'critico' : pending > 0 ? 'pendente' : 'regular'
        if (statusFilter && condition !== statusFilter) return []
        if (extraFilter === 'controlado' && !item.controlled) return []
        if (extraFilter === 'refrigerado' && !item.coldChain) return []
        return [{
          Medicamento: item.name,
          'Saldo atual': `${balance} ${item.unit}(s)`,
          'Consumo no período': consumption,
          Pendências: pending,
          Condição: condition === 'critico' ? 'Crítico' : condition === 'pendente' ? 'Com pendência' : 'Regular',
        }]
      })
    }

    if (type === 'estoque') {
      source = 'Coleções em memória de estoque e movimentações.'
      definition = 'Cada linha representa uma movimentação registrada no período selecionado.'
      columns = ['Data', 'Item', 'Local', 'Movimento', 'Quantidade', 'Motivo']
      statuses = [
        { value: 'entrada', label: 'Entrada' },
        { value: 'saida', label: 'Saída' },
        { value: 'ajuste', label: 'Ajuste' },
        { value: 'descarte', label: 'Descarte' },
      ]
      extras = [...new Set(stockItems.map((item) => item.location))].map((value) => ({ value, label: value }))
      extraLabel = 'Local'
      available = movements.length > 0
      rows = movements
        .filter((movement) => {
          const item = stockItems.find((candidate) => candidate.id === movement.itemId)
          return inRange(movement.at) && (!statusFilter || movement.type === statusFilter) && (!extraFilter || item?.location === extraFilter)
        })
        .map((movement) => {
          const item = stockItems.find((candidate) => candidate.id === movement.itemId)
          return {
            Data: formatDateTime(movement.at),
            Item: item?.name ?? 'Item não identificado',
            Local: item?.location ?? 'Não informado',
            Movimento: statuses.find((option) => option.value === movement.type)?.label ?? movement.type,
            Quantidade: movement.delta,
            Motivo: movement.reason,
          }
        })
    }

    if (type === 'visitas') {
      source = 'Coleção compartilhada em memória de visitas (módulo Visitas).'
      definition = 'Cada linha representa uma visita agendada ou registrada na portaria. O período considera a data da visita.'
      columns = ['Data', 'Horário', 'Idoso', 'Visitante', 'Parentesco', 'Pessoas', 'Situação']
      statuses = Object.entries(VISIT_STATUS_LABEL).map(([value, label]) => ({ value, label }))
      available = visits.length > 0
      rows = visits
        .filter((visit) => inRange(visit.date) && (!statusFilter || visit.status === statusFilter))
        .sort((x, y) => y.date.localeCompare(x.date) || x.start.localeCompare(y.start))
        .map((visit) => ({
          Data: formatDate(`${visit.date}T12:00:00`),
          Horário: `${visit.start}–${visit.end}`,
          Idoso: PATIENTS.find((patient) => patient.id === visit.patientId)?.name ?? 'Idoso não identificado',
          Visitante: visit.visitorName,
          Parentesco: visit.relation,
          Pessoas: 1 + visit.companions,
          Situação: VISIT_STATUS_LABEL[visit.status],
        }))
    }

    if (type === 'eventos') {
      source = 'Coleção compartilhada em memória de eventos institucionais.'
      definition = 'Cada linha representa um evento; participantes corresponde à quantidade de vínculos, sem expor a lista nominal.'
      columns = ['Data', 'Evento', 'Categoria', 'Horário', 'Local', 'Situação', 'Participantes']
      statuses = Object.entries(EVENT_STATUS_LABEL).map(([value, label]) => ({ value, label }))
      extras = Object.entries(EVENT_CATEGORY_LABEL).map(([value, label]) => ({ value, label }))
      extraLabel = 'Categoria'
      available = events.length > 0
      rows = events
        .filter((event) => inRange(event.date) && (!statusFilter || event.status === statusFilter) && (!extraFilter || event.category === extraFilter))
        .map((event) => ({
          Data: formatDate(`${event.date}T12:00:00`),
          Evento: event.name,
          Categoria: EVENT_CATEGORY_LABEL[event.category],
          Horário: `${event.start}–${event.end}`,
          Local: event.location,
          Situação: EVENT_STATUS_LABEL[event.status],
          Participantes: event.participants.length,
        }))
    }

    if (type === 'equipe') {
      source = 'Cadastros demonstrativos de equipe e distribuição inicial de tarefas.'
      definition = 'Cada linha representa um funcionário ou voluntário. A quantidade de tarefas considera prazos dentro do período.'
      columns = ['Pessoa', 'Vínculo', 'Função', 'Área', 'Cadastro', 'Tarefas no período']
      statuses = [
        { value: 'ativo', label: 'Ativo' },
        { value: 'inativo', label: 'Inativo' },
      ]
      extras = Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))
      extraLabel = 'Vínculo'
      available = MEMBERS.length > 0
      rows = MEMBERS
        .filter((member) => (!statusFilter || (statusFilter === 'ativo' ? member.active : !member.active)) && (!extraFilter || member.kind === extraFilter))
        .map((member) => {
          const firstName = member.name.split(' ')[0]
          const assignees = TASK_ASSIGNEES.filter((assignee) => assignee.name.startsWith(firstName)).map((assignee) => assignee.id)
          const taskCount = TASKS.filter((task) => assignees.includes(task.assigneeId) && inRange(task.due)).length
          return {
            Pessoa: member.name,
            Vínculo: KIND_LABEL[member.kind],
            Função: member.role,
            Área: member.area,
            Cadastro: member.active ? 'Ativo' : 'Inativo',
            'Tarefas no período': taskCount,
          }
        })
    }

    if (type === 'pae') {
      source = 'Coleções em memória de PAEs e modelos de PAE.'
      definition = 'Cada linha representa uma ação de PAE ainda não concluída em PAEs ativos ou em revisão. O período considera o prazo da ação; ações atrasadas anteriores ao período inicial também aparecem quando a data inicial é anterior ao prazo.'
      columns = ['Prazo', 'Idoso', 'PAE', 'Modelo', 'Ação', 'Responsável', 'Situação da ação', 'Situação do PAE']
      statuses = (['pendente', 'andamento', 'atrasada'] as const).map((value) => ({ value, label: ACTION_STATUS_LABEL[value] }))
      extras = paeTemplates.map((template) => ({ value: template.id, label: template.name }))
      extraLabel = 'Modelo'
      available = paes.length > 0
      rows = paes
        .filter((pae) => (pae.status === 'ativo' || pae.status === 'em_revisao') && (!extraFilter || pae.templateId === extraFilter))
        .flatMap((pae) =>
          pae.actions
            .filter((action) => action.status !== 'concluida' && inRange(action.dueDate) && (!statusFilter || effStatus(action) === statusFilter))
            .map((action) => ({
              Prazo: formatDate(action.dueDate),
              Idoso: patientById(pae.patientId)?.name ?? 'Idoso não identificado',
              PAE: pae.title,
              Modelo: paeTemplates.find((template) => template.id === pae.templateId)?.name ?? 'Modelo não encontrado',
              Ação: action.title,
              Responsável: staffName(action.responsibleId),
              'Situação da ação': ACTION_STATUS_LABEL[effStatus(action)],
              'Situação do PAE': PAE_STATUS_LABEL[pae.status],
            })),
        )
    }

    return { rows, columns, source, definition, limitation, available, statuses, extras, extraLabel }
  }, [type, from, to, statusFilter, extraFilter, stockItems, movements, administrations, events, paes, paeTemplates, visits])

  const changeType = (value: ReportType) => {
    setType(value)
    setStatusFilter('')
    setExtraFilter('')
  }

  const filtersDescription = [
    `Período: ${formatDate(`${from}T12:00:00`)} a ${formatDate(`${to}T12:00:00`)}`,
    statusFilter ? `Situação: ${report.statuses.find((option) => option.value === statusFilter)?.label ?? statusFilter}` : 'Situação: todas',
    extraFilter ? `${report.extraLabel}: ${report.extras.find((option) => option.value === extraFilter)?.label ?? extraFilter}` : `${report.extraLabel}: todos`,
  ]

  const exportCsv = () => {
    if (!can('relatorio.export') || dateError || !report.rows.length) return
    try {
      const metadata = [
        ['Relatório', REPORT_LABEL[type]],
        ['Período', `${formatDate(`${from}T12:00:00`)} a ${formatDate(`${to}T12:00:00`)}`],
        ['Filtros', filtersDescription.slice(1).join(' | ')],
        ['Gerado em', formatDateTime(new Date())],
        [],
      ]
      const lines = [
        ...metadata.map((line) => line.map(csvCell).join(';')),
        report.columns.map(csvCell).join(';'),
        ...report.rows.map((row) => report.columns.map((column) => csvCell(row[column] ?? '')).join(';')),
      ]
      const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `sislar-${type}-${from}-${to}.csv`
      anchor.click()
      URL.revokeObjectURL(url)
      toast.success('CSV exportado.', `${report.rows.length} registro(s) incluído(s) no arquivo.`)
    } catch {
      toast.error('Erro na exportação.', 'Não foi possível gerar o arquivo CSV.')
    }
  }

  const exportXlsx = () => {
    if (!can('relatorio.export') || dateError || !report.rows.length) return
    try {
      const rows: (string | number)[][] = [
        ['Relatório', REPORT_LABEL[type]],
        ['Período', `${formatDate(`${from}T12:00:00`)} a ${formatDate(`${to}T12:00:00`)}`],
        ['Filtros', filtersDescription.slice(1).join(' | ')],
        ['Gerado em', formatDateTime(new Date())],
        [],
        report.columns,
        ...report.rows.map((row) => report.columns.map((column) => row[column] ?? '')),
      ]
      const blob = buildXlsx(REPORT_LABEL[type], rows, 5)
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `sislar-${type}-${from}-${to}.xlsx`
      anchor.click()
      URL.revokeObjectURL(url)
      toast.success('Excel exportado.', `${report.rows.length} registro(s) incluído(s) na planilha.`)
    } catch {
      toast.error('Erro na exportação.', 'Não foi possível gerar a planilha Excel.')
    }
  }

  const exportPdf = () => {
    if (!can('relatorio.export') || dateError || !report.rows.length) return
    if (!printNode('report-preview', REPORT_LABEL[type])) return toast.error('Não foi possível abrir a impressão.', 'Permita pop-ups e tente novamente.')
    toast.info('Exportar como PDF', 'Na janela de impressão, escolha “Salvar como PDF” como destino.')
  }

  const dynamicColumns: Column<ReportRow>[] = report.columns.map((column) => ({
    key: column,
    header: column,
    cell: (row) => <span className={column === report.columns[0] ? 'font-semibold text-ink' : 'text-ink-2'}>{row[column]}</span>,
  }))

  if (!can('relatorio.generate')) return <NoPermission what="a geração de relatórios gerenciais" />

  return (
    <div className="min-w-0 space-y-6">
      <PageHeader
        title="Relatórios"
        description="Gere relatórios gerenciais com dados disponíveis no SISLAR ou crie documentos textuais."
        actions={can('relatorio.manage') ? <Button to="/modulos/relatorios/criar" leftIcon={<FilePlus2 className="size-5" />}>Criar relatório</Button> : undefined}
      />

      <Card>
        <SectionTitle title="Catálogo de relatórios" description="Selecione uma fonte e refine os resultados." icon={<FileBarChart />} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SelectInput label="Tipo de relatório" value={type} onChange={(event) => changeType(event.target.value as ReportType)} options={(Object.keys(REPORT_LABEL) as ReportType[]).filter((value) => value !== 'pae' || can('pae.view')).map((value) => ({ value, label: REPORT_LABEL[value] }))} className="sm:col-span-2 xl:col-span-1" />
          <TextInput label="Data inicial" type="date" value={from} error={dateError} onChange={(event) => setFrom(event.target.value)} />
          <TextInput label="Data final" type="date" min={from} value={to} error={dateError} onChange={(event) => setTo(event.target.value)} />
          <SelectInput label="Situação/status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} options={[{ value: '', label: 'Todos' }, ...report.statuses]} disabled={!report.statuses.length} />
          <SelectInput label={report.extraLabel} value={extraFilter} onChange={(event) => setExtraFilter(event.target.value)} options={[{ value: '', label: 'Todos' }, ...report.extras]} disabled={!report.extras.length} />
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-2">
        {can('relatorio.export') && (
          <>
            <Button variant="secondary" onClick={exportCsv} disabled={!!dateError || !report.rows.length} leftIcon={<Download className="size-5" />}>Exportar CSV</Button>
            <Button variant="secondary" onClick={exportXlsx} disabled={!!dateError || !report.rows.length} leftIcon={<FileSpreadsheet className="size-5" />}>Exportar Excel</Button>
            <Button variant="secondary" onClick={exportPdf} disabled={!!dateError || !report.rows.length} leftIcon={<Printer className="size-5" />}>Exportar PDF</Button>
          </>
        )}
      </div>

      {loadStatus === 'loading' ? (
        <SkeletonList count={4} lines={3} />
      ) : loadStatus === 'error' ? (
        <ErrorState title="Erro na geração do relatório" description="Não foi possível consolidar os dados agora. Nenhum registro foi alterado." onRetry={retry} />
      ) : dateError ? (
        <Alert tone="warn" title="Revise o período">{dateError}</Alert>
      ) : !report.available ? (
        <EmptyState icon={<FileText />} title="Sem dados disponíveis" description="A fonte selecionada ainda não possui registros para gerar este relatório." />
      ) : (
        <Card id="report-preview" pad="lg">
          <div className="border-b border-line pb-5">
            <p className="text-sm font-bold uppercase tracking-wide text-ink-3">Sislar · Relatório gerencial</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-ink">{REPORT_LABEL[type]}</p>
            <p className="mt-1 text-ink-2">{formatDate(`${from}T12:00:00`)} a {formatDate(`${to}T12:00:00`)} · {report.rows.length} registro(s)</p>
            <p className="mt-1 text-sm text-ink-3">Gerado em {formatDateTime(new Date())}</p>
          </div>
          <div className="my-5">
            <KeyValue cols={3} items={filtersDescription.map((value, index) => ({ label: index === 0 ? 'Período' : index === 1 ? 'Situação/status' : report.extraLabel, value: value.split(': ').slice(1).join(': ') }))} />
          </div>
          <Alert tone="info" title="Origem e definição">
            <p>{report.source}</p>
            <p className="mt-1">{report.definition}</p>
          </Alert>
          {report.limitation && <Alert tone="warn" title="Limitação da fonte" className="mt-3">{report.limitation}</Alert>}
          <div className="mt-5">
            {report.rows.length === 0 ? (
              <EmptyState icon={<SearchX />} title="Nenhum resultado para os filtros" description="Altere o período ou os filtros selecionados." />
            ) : (
              <DataTable caption={REPORT_LABEL[type]} columns={dynamicColumns} rows={report.rows} rowKey={(row) => report.columns.map((column) => row[column]).join('|')} renderCard={(row) => <KeyValue cols={1} items={report.columns.map((column) => ({ label: column, value: row[column] }))} />} />
            )}
          </div>
        </Card>
      )}

      <section>
        <SectionTitle title="Relatórios criados" description="Documentos textuais salvos durante esta sessão." icon={<FileText />} />
        {manualReports.length === 0 ? (
          <EmptyState
            compact
            title="Nenhum relatório criado"
            description="Use “Criar relatório” para redigir e salvar um documento."
            action={can('relatorio.manage') ? <Button to="/modulos/relatorios/criar" variant="secondary">Criar relatório</Button> : undefined}
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[...manualReports].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((manual) => (
              <Card key={manual.id} className="flex flex-col">
                <div className="flex-1">
                  <Badge tone="teal">{MANUAL_REPORT_CATEGORY_LABEL[manual.category]}</Badge>
                  <p className="mt-3 font-display text-lg font-extrabold text-ink">{manual.title}</p>
                  <p className="mt-1 line-clamp-3 whitespace-pre-line text-sm text-ink-2">{manual.content}</p>
                </div>
                <p className="mt-4 text-xs text-ink-3">Editado por {manual.updatedByName} em {formatDateTime(manual.updatedAt)}</p>
                <Button to={`/modulos/relatorios/${manual.id}`} variant="secondary" className="mt-4">Visualizar relatório</Button>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
