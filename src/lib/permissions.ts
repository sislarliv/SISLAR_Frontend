import type { ProfileId } from './types'

/**
 * Matriz de permissões SIMULADA no frontend (dados demonstrativos).
 * As regras definitivas serão configuradas pela instituição e validadas no backend.
 */
export type Permission =
  | 'prontuario.view'
  | 'dados.edit'
  | 'evolucao.view'
  | 'evolucao.create'
  | 'evolucao.correct'
  | 'vitais.view'
  | 'vitais.create'
  | 'ocorrencia.view'
  | 'ocorrencia.create'
  | 'ocorrencia.followup'
  | 'ocorrencia.close'
  | 'documento.view'
  | 'documento.upload'
  | 'documento.download'
  | 'documento.archive'
  | 'plano.view'
  | 'plano.create'
  | 'plano.edit'
  | 'pae.view'
  | 'pae.create'
  | 'pae.execute'
  | 'pae.review'
  | 'pae.template.view'
  | 'pae.template.manage'
  | 'pop.view'
  | 'pop.manage'
  | 'ficha.export'
  | 'usuarios.manage'
  | 'farmacia.prescrever'
  | 'farmacia.dispensar'
  | 'farmacia.administrar'
  | 'estoque.manage'
  | 'estoque.movimentar'
  | 'estoque.inventario'
  | 'estoque.repor.solicitar'
  | 'estoque.repor.aprovar'
  | 'temperatura.registrar'
  | 'temperatura.alertas'
  | 'temperatura.manage'
  | 'dados.import'
  | 'evento.view'
  | 'evento.manage'
  | 'visita.manage'
  | 'emergencia.manage'
  | 'evento.participantes.view'
  | 'evento.participantes.manage'
  | 'relatorio.generate'
  | 'relatorio.export'
  | 'relatorio.manage'
  | 'idoso.manage'
  | 'idoso.sensitive.view'
  | 'idoso.transfer'
  | 'idoso.situation.manage'
  | 'idoso.signal.view'
  | 'idoso.signal.manage'
  | 'acomodacao.manage'
  | `agenda.${'visualizar' | 'criar' | 'editar' | 'administrar'}`
  | `equipe.${'visualizar' | 'criar' | 'editar' | 'administrar' | 'excluir'}`
  | `${'atendimento-clinico' | 'fisioterapia' | 'tarefas'}.${'visualizar' | 'criar' | 'editar' | 'administrar'}`
  | `modulo.${string}`

const CLINICAL_READ: Permission[] = ['prontuario.view', 'evolucao.view', 'vitais.view', 'ocorrencia.view', 'documento.view', 'documento.download', 'plano.view']

export const PROFILE_LABEL: Record<ProfileId, string> = {
  admin: 'Administração',
  gestor: 'Gestão assistencial',
  enfermagem: 'Enfermagem (enfermeiro/a)',
  tecnico: 'Enfermagem (técnico/a)',
  medico: 'Medicina',
  fisioterapia: 'Fisioterapia',
  odontologia: 'Odontologia',
  farmacia: 'Farmácia',
  recepcao: 'Recepção',
  estoque: 'Estoque',
  voluntario: 'Voluntariado',
}

export const MATRIX: Record<ProfileId, Permission[] | 'all'> = {
  admin: 'all',
  gestor: [
    ...CLINICAL_READ,
    'ocorrencia.followup',
    'ocorrencia.close',
    'documento.archive',
    'plano.edit',
    'pae.view',
    'pae.review',
    'pae.template.view',
    'pae.template.manage',
    'pop.view',
    'pop.manage',
    'ficha.export',
    'modulo.farmacia',
    'modulo.estoque',
    'modulo.temperatura',
    'modulo.migracao',
    'temperatura.alertas',
    'temperatura.manage',
    'estoque.repor.aprovar',
    'dados.import',
    'evento.view',
    'evento.manage',
    'modulo.visitas',
    'modulo.emergencias',
    'visita.manage',
    'emergencia.manage',
    'evento.participantes.view',
    'evento.participantes.manage',
    'relatorio.generate',
    'relatorio.export',
    'relatorio.manage',
    'idoso.manage',
    'idoso.sensitive.view',
    'idoso.transfer',
    'idoso.situation.manage',
    'idoso.signal.view',
    'idoso.signal.manage',
    'modulo.dashboard',
    'modulo.relatorios',
    'modulo.agenda',
    'modulo.medicina',
    'modulo.funcionarios',
    'modulo.idosos',
  ],
  enfermagem: [
    ...CLINICAL_READ,
    'dados.edit',
    'evolucao.create',
    'evolucao.correct',
    'vitais.create',
    'ocorrencia.create',
    'ocorrencia.followup',
    'ocorrencia.close',
    'documento.upload',
    'documento.archive',
    'plano.create',
    'plano.edit',
    'pae.view',
    'pae.create',
    'pae.execute',
    'pae.review',
    'pae.template.view',
    'pop.view',
    'ficha.export',
    'modulo.agenda',
    'modulo.farmacia',
    'modulo.estoque',
    'modulo.temperatura',
    'modulo.emergencias',
    'emergencia.manage',
    'modulo.idosos',
    'farmacia.administrar',
    'estoque.repor.solicitar',
    'temperatura.registrar',
    'temperatura.alertas',
    'evento.view',
    'idoso.manage',
    'idoso.sensitive.view',
    'idoso.transfer',
    'idoso.situation.manage',
    'idoso.signal.view',
    'idoso.signal.manage',
  ],
  tecnico: [
    ...CLINICAL_READ.filter((p) => p !== 'documento.download'),
    'evolucao.create',
    'vitais.create',
    'ocorrencia.create',
    'ocorrencia.followup',
    'pae.view',
    'pae.execute',
    'pop.view',
    'modulo.agenda',
    'modulo.farmacia',
    'modulo.temperatura',
    'modulo.emergencias',
    'emergencia.manage',
    'farmacia.administrar',
    'temperatura.registrar',
    'evento.view',
  ],
  medico: [
    ...CLINICAL_READ,
    'evolucao.create',
    'ocorrencia.create',
    'documento.upload',
    'plano.create',
    'pae.view',
    'pop.view',
    'ficha.export',
    'modulo.emergencias',
    'emergencia.manage',
    'modulo.medicina',
    'modulo.agenda',
    'modulo.farmacia',
    'farmacia.prescrever',
    'evento.view',
  ],
  fisioterapia: [
    'prontuario.view',
    'evolucao.view',
    'vitais.view',
    'ocorrencia.view',
    'documento.view',
    'plano.view',
    'plano.create',
    'plano.edit',
    'pae.view',
    'pae.execute',
    'pop.view',
    'modulo.fisioterapia',
    'modulo.agenda',
    'evento.view',
  ],
  odontologia: [
    'prontuario.view',
    'vitais.view',
    'documento.view',
    'documento.upload',
    'plano.view',
    'plano.create',
    'pop.view',
    'modulo.medicina',
    'modulo.agenda',
    'evento.view',
  ],
  farmacia: ['prontuario.view', 'vitais.view', 'pop.view', 'modulo.farmacia', 'modulo.estoque', 'modulo.temperatura', 'farmacia.dispensar', 'estoque.manage', 'estoque.movimentar', 'estoque.inventario', 'estoque.repor.solicitar', 'temperatura.registrar', 'temperatura.alertas', 'evento.view'],
  recepcao: ['pop.view', 'modulo.visitas', 'visita.manage', 'emergencia.manage', 'modulo.agenda', 'modulo.emergencias', 'modulo.idosos', 'evento.view'],
  estoque: ['pop.view', 'modulo.estoque', 'modulo.temperatura', 'modulo.migracao', 'estoque.manage', 'estoque.movimentar', 'estoque.inventario', 'estoque.repor.solicitar', 'temperatura.registrar', 'temperatura.alertas', 'temperatura.manage', 'dados.import', 'evento.view'],
  voluntario: ['pop.view', 'modulo.agenda', 'modulo.visitas', 'modulo.funcionarios', 'evento.view'],
}

export function hasPermission(profile: ProfileId | ProfileId[], perm: Permission) {
  const profiles = Array.isArray(profile) ? profile : [profile]
  return profiles.some((p) => {
    const list = MATRIX[p]
    return list === 'all' || list.includes(perm)
  })
}

export const PROFILE_SHORT: Record<ProfileId, string> = {
  admin: 'Administração',
  gestor: 'Gestão',
  enfermagem: 'Enfermagem',
  tecnico: 'Téc. enfermagem',
  medico: 'Medicina',
  fisioterapia: 'Fisioterapia',
  odontologia: 'Odontologia',
  farmacia: 'Farmácia',
  recepcao: 'Recepção',
  estoque: 'Estoque',
  voluntario: 'Voluntariado',
}
export const profilesLabel = (profiles: ProfileId[]) => profiles.map((p) => PROFILE_SHORT[p]).join(' + ')

export const PROFILE_DESCRIPTION: Record<ProfileId, string> = {
  admin: 'Acesso total, inclusive gestão de usuários e funções.',
  gestor: 'Visão ampla do cuidado, revisão de PAE e gestão de POP.',
  enfermagem: 'Registra evoluções, sinais vitais, ocorrências, documentos e PAE.',
  tecnico: 'Registra evoluções, sinais vitais e executa ações do PAE.',
  medico: 'Consulta prontuários e registra evoluções, documentos e planos.',
  fisioterapia: 'Consulta prontuários e cria planos de cuidado e ações de PAE.',
  odontologia: 'Consulta dados necessários e anexa documentos.',
  farmacia: 'Dispensa medicamentos, controla o estoque da farmácia e registra a temperatura.',
  recepcao: 'Visitas, agenda e emergências, sem acesso ao prontuário.',
  estoque: 'Estoque, inventário, temperatura, sensores e importação de planilhas.',
  voluntario: 'Consulta de POP, agenda e visitas.',
}

/** Resumo legível para a página de perfil */
export const PERMISSION_GROUPS: { title: string; items: { perm: Permission; label: string }[] }[] = [
  {
    title: 'Prontuário',
    items: [
      { perm: 'prontuario.view', label: 'Consultar prontuários' },
      { perm: 'evolucao.create', label: 'Registrar evoluções' },
      { perm: 'evolucao.correct', label: 'Corrigir evoluções fechadas' },
      { perm: 'vitais.create', label: 'Registrar pressão e glicemia' },
      { perm: 'ocorrencia.create', label: 'Adicionar ocorrências' },
      { perm: 'ocorrencia.close', label: 'Encerrar ocorrências' },
      { perm: 'documento.upload', label: 'Anexar documentos' },
      { perm: 'documento.archive', label: 'Arquivar documentos' },
      { perm: 'plano.create', label: 'Criar planos de cuidado' },
    ],
  },
  {
    title: 'Medicação, estoque e temperatura',
    items: [
      { perm: 'farmacia.prescrever', label: 'Cadastrar prescrições' },
      { perm: 'farmacia.administrar', label: 'Registrar administração de medicamentos' },
      { perm: 'farmacia.dispensar', label: 'Dispensar medicamentos' },
      { perm: 'estoque.movimentar', label: 'Movimentar estoque' },
      { perm: 'estoque.inventario', label: 'Realizar inventário' },
      { perm: 'estoque.repor.aprovar', label: 'Aprovar reposição' },
      { perm: 'temperatura.registrar', label: 'Registrar temperatura' },
      { perm: 'temperatura.manage', label: 'Gerenciar equipamentos e sensores' },
      { perm: 'dados.import', label: 'Importar planilhas' },
    ],
  },
  {
    title: 'Visitas e emergências',
    items: [
      { perm: 'visita.manage', label: 'Agendar visitas e registrar entrada e saída' },
      { perm: 'emergencia.manage', label: 'Acionar e acompanhar emergências' },
    ],
  },
  {
    title: 'PAE e POP',
    items: [
      { perm: 'pae.create', label: 'Criar PAE para idosos' },
      { perm: 'pae.execute', label: 'Registrar execução de ações' },
      { perm: 'pae.review', label: 'Revisar PAE' },
      { perm: 'pae.template.manage', label: 'Gerenciar modelos de PAE' },
      { perm: 'pop.view', label: 'Consultar POPs' },
      { perm: 'pop.manage', label: 'Cadastrar e revisar POPs' },
    ],
  },
]

export const DENIED_REASON = 'Seu perfil não tem permissão para esta ação.'
