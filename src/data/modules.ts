export interface PlatformModule {
  id: string
  label: string
  epic: string
  group: string
  description: string
  icon: string
  /** 'g2' = implementado neste frontend; demais são casca visual */
  scope: 'g2' | 'outros'
}

/** Módulos do SISLAR. Os de outros grupos existem só como estrutura de navegação. */
export const PLATFORM_MODULES: PlatformModule[] = [
  { id: 'idosos', label: 'Cadastro de idosos', epic: 'E02', group: 'Grupo 1 · Plataforma e Core', description: 'Cadastro, localização e dados cadastrais dos moradores.', icon: 'Users', scope: 'outros' },
  { id: 'farmacia', label: 'Farmácia e medicação', epic: 'E04', group: 'Grupo 3 · Farmácia e Medicação', description: 'Controle de medicamentos, prescrições e administração.', icon: 'Pill', scope: 'g2' },
  { id: 'estoque', label: 'Estoque e almoxarifado', epic: 'E05', group: 'Grupo 4 · Estoque e Insumos', description: 'Entradas, saídas e inventário de insumos.', icon: 'Package', scope: 'g2' },
  { id: 'temperatura', label: 'Temperatura', epic: 'E06', group: 'Grupo 4 · Estoque e Insumos', description: 'Monitoramento de temperatura de geladeiras e ambientes.', icon: 'Thermometer', scope: 'g2' },
  { id: 'agenda', label: 'Agenda', epic: 'E07', group: 'Grupo 5 · Agenda e Atendimentos', description: 'Agenda de cuidados, consultas e atendimentos.', icon: 'CalendarDays', scope: 'outros' },
  { id: 'fisioterapia', label: 'Fisioterapia', epic: 'E08', group: 'Grupo 5 · Agenda e Atendimentos', description: 'Atendimentos e acompanhamento de fisioterapia.', icon: 'Activity', scope: 'outros' },
  { id: 'medicina', label: 'Medicina e odontologia', epic: 'E09', group: 'Grupo 5 · Agenda e Atendimentos', description: 'Atendimento médico e odontológico.', icon: 'Stethoscope', scope: 'outros' },
  { id: 'funcionarios', label: 'Funcionários e voluntários', epic: 'E10', group: 'Grupo 6 · Pessoas, Eventos e Visitas', description: 'Equipe, voluntários, tarefas e eventos.', icon: 'UsersRound', scope: 'outros' },
  { id: 'visitas', label: 'Visitas', epic: 'E11', group: 'Grupo 6 · Pessoas, Eventos e Visitas', description: 'Controle de visitas de familiares e convidados.', icon: 'DoorOpen', scope: 'outros' },
  { id: 'emergencias', label: 'Emergências', epic: 'E12', group: 'Grupo 7 · Emergência e Notificações', description: 'Chamadas de emergência e comunicação.', icon: 'Siren', scope: 'outros' },
  { id: 'dashboard', label: 'Dashboard e indicadores', epic: 'E13', group: 'Grupo 8 · Dados, Relatórios e Insights', description: 'Indicadores administrativos da instituição.', icon: 'ChartNoAxesCombined', scope: 'outros' },
  { id: 'relatorios', label: 'Relatórios', epic: 'E13', group: 'Grupo 8 · Dados, Relatórios e Insights', description: 'Relatórios gerenciais e exportações.', icon: 'FileBarChart', scope: 'outros' },
  { id: 'migracao', label: 'Migração de dados', epic: 'E15', group: 'Grupo 9 · Dados, Integrações e Operação', description: 'Migração de prontuários e dados históricos.', icon: 'DatabaseZap', scope: 'g2' },
]
export const getModule = (id?: string) => PLATFORM_MODULES.find((m) => m.id === id)
