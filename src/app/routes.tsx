import { createBrowserRouter, Navigate, Outlet } from 'react-router'
import { RequirePermission } from '@/components/domain'
import { GlobalPanels } from '@/components/layout/panels'
import AppShell from '@/components/layout/AppShell'
import { useSession } from '@/state/session'
import { useLocation } from 'react-router'

import Login from '@/pages/shell/Login'
import RecoverPassword from '@/pages/shell/RecoverPassword'
import SessionExpired from '@/pages/shell/SessionExpired'
import AccessDenied from '@/pages/shell/AccessDenied'
import Dashboard from '@/pages/shell/Dashboard'
import Users from '@/pages/shell/Users'
import Profile from '@/pages/shell/Profile'
import Help from '@/pages/shell/Help'
import ModulePlaceholder from '@/pages/shell/ModulePlaceholder'
import RouteError from '@/pages/shell/RouteError'
import NotFound from '@/pages/shell/NotFound'

import ProntuariosList from '@/pages/prontuarios/ProntuariosList'
import PatientLayout from '@/pages/prontuarios/PatientLayout'
import Resumo from '@/pages/prontuarios/tabs/Resumo'
import Dados from '@/pages/prontuarios/tabs/Dados'
import Evolucao from '@/pages/prontuarios/tabs/Evolucao'
import EvolucaoForm from '@/pages/prontuarios/tabs/EvolucaoForm'
import Vitais from '@/pages/prontuarios/tabs/Vitais'
import Ocorrencias from '@/pages/prontuarios/tabs/Ocorrencias'
import Documentos from '@/pages/prontuarios/tabs/Documentos'
import Planos from '@/pages/prontuarios/tabs/Planos'
import PatientPop from '@/pages/prontuarios/tabs/PatientPop'
import PaeHome from '@/pages/pae/PaeHome'
import PaeTemplateDetail from '@/pages/pae/PaeTemplateDetail'
import PatientPae from '@/pages/pae/PatientPae'
import PaeNew from '@/pages/pae/PaeNew'
import PaeDetail from '@/pages/pae/PaeDetail'
import PopList from '@/pages/pop/PopList'
import PopDetail from '@/pages/pop/PopDetail'
import PopForm from '@/pages/pop/PopForm'

import FarmaciaLayout from '@/pages/farmacia/FarmaciaLayout'
import FarmaciaVisao from '@/pages/farmacia/Visao'
import FarmaciaAdministracao from '@/pages/farmacia/Administracao'
import FarmaciaPrescricoes from '@/pages/farmacia/Prescricoes'
import FarmaciaMedicamentos from '@/pages/farmacia/Medicamentos'
import FarmaciaDispensacoes from '@/pages/farmacia/Dispensacoes'
import EstoqueLayout from '@/pages/estoque/EstoqueLayout'
import EstoqueVisao from '@/pages/estoque/Visao'
import EstoqueItens from '@/pages/estoque/Itens'
import EstoqueMovimentacoes from '@/pages/estoque/Movimentacoes'
import EstoqueInventario from '@/pages/estoque/Inventario'
import EstoqueReposicao from '@/pages/estoque/Reposicao'
import TemperaturaLayout from '@/pages/temperatura/TemperaturaLayout'
import TemperaturaPainel from '@/pages/temperatura/Painel'
import TemperaturaEquipamentos from '@/pages/temperatura/Equipamentos'
import TemperaturaEquipamento from '@/pages/temperatura/EquipamentoDetalhe'
import TemperaturaAlertas from '@/pages/temperatura/Alertas'
import TemperaturaSensores from '@/pages/temperatura/Sensores'
import AgendaLayout from '@/pages/agenda/AgendaLayout'
import AgendaGeral from '@/pages/agenda/AgendaGeral'
import MinhaAgenda from '@/pages/agenda/MinhaAgenda'
import AgendaFarmacia from '@/pages/agenda/AgendaFarmacia'
import CuidadosPessoais from '@/pages/agenda/CuidadosPessoais'
import Lembretes from '@/pages/agenda/Lembretes'
import TiposAtendimento from '@/pages/agenda/TiposAtendimento'
import TipoAtendimentoDetalhe from '@/pages/agenda/TipoAtendimentoDetalhe'
import AgendaProfissional from '@/pages/agenda/AgendaProfissional'
import AgendamentoDetalhe from '@/pages/agenda/AgendamentoDetalhe'
import EquipeLista from '@/pages/equipe/EquipeLista'
import EquipeLayout from '@/pages/equipe/EquipeLayout'
import ColaboradorDetalhe from '@/pages/equipe/ColaboradorDetalhe'
import Especialidades from '@/pages/equipe/Especialidades'
import EspecialidadeDetalhe from '@/pages/equipe/EspecialidadeDetalhe'
import Escalas from '@/pages/equipe/Escalas'
import EscalaDetalhe from '@/pages/equipe/EscalaDetalhe'
import EquipePresenca from '@/pages/equipe/EquipePresenca'
import TarefasQuadro from '@/pages/equipe/TarefasQuadro'
import TarefaNova from '@/pages/equipe/TarefaNova'
import MinhasTarefas from '@/pages/equipe/MinhasTarefas'
import TarefasAtrasadas from '@/pages/equipe/TarefasAtrasadas'
import TarefaDetalhe from '@/pages/equipe/TarefaDetalhe'
import MedLayout from '@/pages/medicina/MedLayout'
import MedLista from '@/pages/medicina/MedLista'
import ConsultaRegistro from '@/pages/medicina/ConsultaRegistro'
import ConsultasLista from '@/pages/medicina/ConsultasLista'
import MedRelatorio from '@/pages/medicina/MedRelatorio'
import OdontoAcompanhamento from '@/pages/medicina/OdontoAcompanhamento'
import OdontoForm from '@/pages/medicina/OdontoForm'
import OdontoPainel from '@/pages/medicina/OdontoPainel'
import TratamentosExternos from '@/pages/medicina/TratamentosExternos'
import FisioLista from '@/pages/fisioterapia/FisioLista'
import FisioLayout from '@/pages/fisioterapia/FisioLayout'
import FisioRelatorio from '@/pages/fisioterapia/FisioRelatorio'
import FisioNumeros from '@/pages/fisioterapia/FisioNumeros'
import FisioNovo from '@/pages/fisioterapia/FisioNovo'
import FisioDetalhe from '@/pages/fisioterapia/FisioDetalhe'
import FisioExecucao from '@/pages/fisioterapia/FisioExecucao'
import FisioRotina from '@/pages/fisioterapia/FisioRotina'
import ApiQueryProvider from '@/state/api-query'
import Atendimentos from '@/pages/prontuarios/tabs/Atendimentos'
import DashboardIndicadores from '@/pages/dashboard/DashboardIndicadores'
import Configuracoes from '@/pages/shell/Configuracoes'
import Importacao from '@/pages/importacao/Importacao'
import EventosLayout from '@/pages/eventos/EventosLayout'
import EventosLista from '@/pages/eventos/EventosLista'
import EventoForm from '@/pages/eventos/EventoForm'
import EventoDetalhe from '@/pages/eventos/EventoDetalhe'
import EventosCalendario from '@/pages/eventos/EventosCalendario'
import VisitasLayout from '@/pages/visitas/VisitasLayout'
import VisitasHoje from '@/pages/visitas/VisitasHoje'
import VisitasLista from '@/pages/visitas/VisitasLista'
import VisitaForm from '@/pages/visitas/VisitaForm'
import VisitaDetalhe from '@/pages/visitas/VisitaDetalhe'
import EmergLayout from '@/pages/emergencias/EmergLayout'
import EmergPainel from '@/pages/emergencias/EmergPainel'
import EmergNova from '@/pages/emergencias/EmergNova'
import EmergDetalhe from '@/pages/emergencias/EmergDetalhe'
import EmergHistorico from '@/pages/emergencias/EmergHistorico'
import EmergContatos from '@/pages/emergencias/EmergContatos'
import RelatoriosHome from '@/pages/relatorios/RelatoriosHome'
import RelatorioForm from '@/pages/relatorios/RelatorioForm'
import RelatorioDetalhe from '@/pages/relatorios/RelatorioDetalhe'
import IdososLayout from '@/pages/idosos/IdososLayout'
import IdososLista from '@/pages/idosos/IdososLista'
import IdosoForm from '@/pages/idosos/IdosoForm'
import IdosoDetalhe from '@/pages/idosos/IdosoDetalhe'
import Ocupacao from '@/pages/idosos/Ocupacao'
import TransferenciaForm from '@/pages/idosos/TransferenciaForm'
import Acomodacoes from '@/pages/idosos/Acomodacoes'
import Sinalizacoes from '@/pages/idosos/Sinalizacoes'

function Root() {
  return (
    <>
      <a href="#conteudo" className="sr-only z-[70] rounded-md bg-surface px-4 py-3 font-bold text-primary focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Pular para o conteúdo
      </a>
      <Outlet />
      <GlobalPanels />
    </>
  )
}

function Protected() {
  const { user, logoutReason } = useSession()
  const loc = useLocation()
  if (!user && logoutReason === 'expirada') return <Navigate to="/sessao-expirada" replace />
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />
  return <ApiQueryProvider><AppShell /></ApiQueryProvider>
}

const guard = (perm: Parameters<typeof RequirePermission>[0]['perm'], what: string) => ({ element: <RequirePermission perm={perm} what={what} /> })

function routerBasename() {
  try {
    const path = new URL(import.meta.env.BASE_URL, window.location.origin).pathname.replace(/\/+$/, '')
    return path || undefined
  } catch {
    return undefined
  }
}

export const router = createBrowserRouter(
  [
    {
      Component: Root,
      ErrorBoundary: RouteError,
      children: [
        { path: 'login', Component: Login },
        { path: 'recuperar-senha', Component: RecoverPassword },
        { path: 'sessao-expirada', Component: SessionExpired },
        { path: 'acesso-negado', Component: AccessDenied },
        {
          Component: Protected,
          children: [
            { index: true, Component: Dashboard },
            { path: 'perfil', Component: Profile },
            { path: 'usuarios', ...guard('usuarios.manage', 'a gestão de usuários'), children: [{ index: true, Component: Users }] },
            { path: 'ajuda', Component: Help },
            {
              path: 'agenda',
              Component: AgendaLayout,
              children: [
                { index: true, Component: AgendaGeral },
                { path: 'minha', Component: MinhaAgenda },
                { path: 'farmacia', Component: AgendaFarmacia },
                { path: 'cuidados', Component: CuidadosPessoais },
                { path: 'lembretes', Component: Lembretes },
                { path: 'tipos', Component: TiposAtendimento },
                { path: 'tipos/:id', Component: TipoAtendimentoDetalhe },
                { path: 'profissional/:id', Component: AgendaProfissional },
                { path: ':id', Component: AgendamentoDetalhe },
              ],
            },
            {
              path: 'fisioterapia',
              Component: FisioLayout,
              children: [
                { index: true, Component: FisioLista },
                { path: 'novo', Component: FisioNovo },
                { path: 'rotina', Component: FisioRotina },
                { path: 'numeros', Component: FisioNumeros },
                { path: 'relatorio', Component: FisioRelatorio },
                { path: 'execucoes/:id', Component: FisioExecucao },
                { path: ':planId', Component: FisioDetalhe },
              ],
            },
            {
              path: 'equipe',
              Component: EquipeLayout,
              children: [
                { index: true, Component: EquipeLista },
                { path: 'voluntarios', element: <EquipeLista kind="voluntario" /> },
                { path: 'externos', element: <EquipeLista kind="externo" /> },
                { path: 'funcionarios/novo', element: <EquipeLista kind="funcionario" /> },
                { path: 'voluntarios/novo', element: <EquipeLista kind="voluntario" /> },
                { path: 'colaboradores/:id', Component: ColaboradorDetalhe },
                { path: 'funcionarios/:id', Component: ColaboradorDetalhe },
                { path: 'voluntarios/:id', Component: ColaboradorDetalhe },
                { path: 'especialidades', Component: Especialidades },
                { path: 'especialidades/:id', Component: EspecialidadeDetalhe },
                { path: 'escalas', Component: Escalas },
                { path: 'escalas/:id', Component: EscalaDetalhe },
                { path: 'presenca', Component: EquipePresenca },
                { path: 'tarefas', Component: TarefasQuadro },
                { path: 'tarefas/nova', Component: TarefaNova },
                { path: 'tarefas/minhas', Component: MinhasTarefas },
                { path: 'tarefas/atrasadas', Component: TarefasAtrasadas },
                { path: 'tarefas/:taskId', Component: TarefaDetalhe },
              ],
            },
            {
              path: 'medicina',
              children: [
                { path: 'relatorio', Component: MedRelatorio },
                {
                  ...guard('atendimento-clinico.visualizar', 'medicina e odontologia'),
                  children: [{
                    Component: MedLayout,
                    children: [
                      { index: true, Component: MedLista },
                      { path: 'escala', Component: Escalas },
                      { path: 'consultas', Component: ConsultasLista },
                      { path: 'consultas/:id', Component: ConsultaRegistro },
                      { path: 'registros/:id', element: <ConsultaRegistro byRecord /> },
                      { path: 'odontologia', Component: OdontoPainel },
                      { path: 'odontologia/nova', Component: OdontoForm },
                      { path: 'odontologia/idoso/:slug', Component: OdontoAcompanhamento },
                      { path: 'tratamentos-externos', Component: TratamentosExternos },
                      { path: 'tratamentos-externos/:id', Component: TratamentosExternos },
                    ],
                  }],
                },
              ],
            },
            {
              path: 'modulos/dashboard',
              ...guard('modulo.dashboard', 'o Dashboard e Indicadores'),
              children: [{ index: true, Component: DashboardIndicadores }],
            },
            {
              path: 'eventos',
              ...guard('evento.view', 'os eventos institucionais'),
              children: [
                {
                  Component: EventosLayout,
                  children: [
                    { index: true, Component: EventosLista },
                    { path: 'calendario', Component: EventosCalendario },
                    { path: 'novo', ...guard('evento.manage', 'o cadastro de eventos'), children: [{ index: true, Component: EventoForm }] },
                    { path: ':eventId', Component: EventoDetalhe },
                    { path: ':eventId/editar', ...guard('evento.manage', 'a edição de eventos'), children: [{ index: true, Component: EventoForm }] },
                  ],
                },
              ],
            },
            {
              path: 'modulos/relatorios',
              ...guard('modulo.relatorios', 'os relatórios'),
              children: [
                { index: true, Component: RelatoriosHome },
                { path: 'criar', ...guard('relatorio.manage', 'a criação de relatórios'), children: [{ index: true, Component: RelatorioForm }] },
                { path: ':reportId', Component: RelatorioDetalhe },
                { path: ':reportId/editar', ...guard('relatorio.manage', 'a edição de relatórios'), children: [{ index: true, Component: RelatorioForm }] },
              ],
            },
            {
              path: 'modulos/idosos',
              ...guard('modulo.idosos', 'o Cadastro de idosos'),
              children: [
                {
                  Component: IdososLayout,
                  children: [
                    { index: true, Component: IdososLista },
                    { path: 'novo', ...guard('idoso.manage', 'o cadastro de idosos'), children: [{ index: true, Component: IdosoForm }] },
                    { path: 'ocupacao', Component: Ocupacao },
                    { path: 'transferir', ...guard('idoso.transfer', 'a transferência de idosos'), children: [{ index: true, Component: TransferenciaForm }] },
                    { path: 'transferir/:elderId', ...guard('idoso.transfer', 'a transferência de idosos'), children: [{ index: true, Component: TransferenciaForm }] },
                    { path: 'sinalizacoes', ...guard('idoso.signal.view', 'as sinalizações dos idosos'), children: [{ index: true, Component: Sinalizacoes }] },
                    { path: 'acomodacoes', ...guard('acomodacao.manage', 'a gestão de quartos e leitos'), children: [{ index: true, Component: Acomodacoes }] },
                    { path: ':elderId', Component: IdosoDetalhe },
                    { path: ':elderId/atendimentos', Component: Atendimentos },
                    { path: ':elderId/editar', ...guard('idoso.manage', 'a edição de idosos'), children: [{ index: true, Component: IdosoForm }] },
                  ],
                },
              ],
            },
            {
              path: 'modulos/visitas',
              ...guard('modulo.visitas', 'o módulo de Visitas'),
              children: [
                {
                  Component: VisitasLayout,
                  children: [
                    { index: true, Component: VisitasHoje },
                    { path: 'todas', Component: VisitasLista },
                    { path: 'nova', Component: VisitaForm },
                    { path: ':visitId', Component: VisitaDetalhe },
                    { path: ':visitId/editar', Component: VisitaForm },
                  ],
                },
              ],
            },
            {
              path: 'modulos/emergencias',
              ...guard('modulo.emergencias', 'o módulo de Emergências'),
              children: [
                {
                  Component: EmergLayout,
                  children: [
                    { index: true, Component: EmergPainel },
                    { path: 'historico', Component: EmergHistorico },
                    { path: 'contatos', Component: EmergContatos },
                    { path: 'nova', Component: EmergNova },
                    { path: ':emergencyId', Component: EmergDetalhe },
                  ],
                },
              ],
            },
            { path: 'modulos/:moduleId', Component: ModulePlaceholder },
            {
              path: 'prontuarios',
              ...guard('prontuario.view', 'os prontuários'),
              children: [
                { index: true, Component: ProntuariosList },
                {
                  path: ':patientId',
                  Component: PatientLayout,
                  children: [
                    { index: true, Component: Resumo },
                    { path: 'dados', Component: Dados },
                    { path: 'evolucao', Component: Evolucao },
                    { path: 'evolucao/nova', ...guard('evolucao.create', 'o registro de evolução'), children: [{ index: true, Component: EvolucaoForm }] },
                    { path: 'evolucao/:evolutionId/corrigir', ...guard('evolucao.correct', 'a correção de evolução'), children: [{ index: true, Component: EvolucaoForm }] },
                    { path: 'sinais-vitais', Component: Vitais },
                    { path: 'documentos', Component: Documentos },
                    { path: 'atendimentos', Component: Atendimentos },
                    { path: 'ocorrencias', Component: Ocorrencias },
                    { path: 'planos', Component: Planos },
                    { path: 'pae', Component: PatientPae },
                    { path: 'pae/novo', ...guard('pae.create', 'a criação de PAE'), children: [{ index: true, Component: PaeNew }] },
                    { path: 'pae/:paeId', Component: PaeDetail },
                    { path: 'pop', Component: PatientPop },
                  ],
                },
              ],
            },
            {
              path: 'farmacia',
              ...guard('modulo.farmacia', 'a farmácia'),
              children: [
                {
                  Component: FarmaciaLayout,
                  children: [
                    { index: true, Component: FarmaciaVisao },
                    { path: 'administracao', Component: FarmaciaAdministracao },
                    { path: 'prescricoes', Component: FarmaciaPrescricoes },
                    { path: 'medicamentos', Component: FarmaciaMedicamentos },
                    { path: 'dispensacoes', Component: FarmaciaDispensacoes },
                  ],
                },
              ],
            },
            {
              path: 'estoque',
              ...guard('modulo.estoque', 'o estoque'),
              children: [
                {
                  Component: EstoqueLayout,
                  children: [
                    { index: true, Component: EstoqueVisao },
                    { path: 'itens', Component: EstoqueItens },
                    { path: 'movimentacoes', Component: EstoqueMovimentacoes },
                    { path: 'inventario', Component: EstoqueInventario },
                    { path: 'reposicao', Component: EstoqueReposicao },
                  ],
                },
              ],
            },
            {
              path: 'temperatura',
              ...guard('modulo.temperatura', 'o monitoramento de temperatura'),
              children: [
                {
                  Component: TemperaturaLayout,
                  children: [
                    { index: true, Component: TemperaturaPainel },
                    { path: 'equipamentos', Component: TemperaturaEquipamentos },
                    { path: 'equipamentos/:equipmentId', Component: TemperaturaEquipamento },
                    { path: 'alertas', Component: TemperaturaAlertas },
                    { path: 'sensores', Component: TemperaturaSensores },
                  ],
                },
              ],
            },
            { path: 'importacao', element: <Navigate to="/configuracoes/importacao" replace /> },
            {
              path: 'configuracoes',
              children: [
                { index: true, Component: Configuracoes },
                { path: 'importacao', ...guard('dados.import', 'a importação de dados'), children: [{ index: true, Component: Importacao }] },
              ],
            },
            {
              path: 'pae',
              ...guard('pae.view', 'o PAE'),
              children: [
                { index: true, Component: PaeHome },
                { path: 'modelos/:templateId', ...guard('pae.template.view', 'os modelos de PAE'), children: [{ index: true, Component: PaeTemplateDetail }] },
              ],
            },
            {
              path: 'pop',
              ...guard('pop.view', 'os POPs'),
              children: [
                { index: true, Component: PopList },
                { path: 'novo', ...guard('pop.manage', 'o cadastro de POP'), children: [{ index: true, Component: PopForm }] },
                { path: ':popId', Component: PopDetail },
                { path: ':popId/editar', ...guard('pop.manage', 'a edição de POP'), children: [{ index: true, Component: PopForm }] },
              ],
            },
          ],
        },
        { path: '*', Component: NotFound },
      ],
    },
  ],
  { basename: routerBasename() },
)
