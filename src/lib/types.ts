/**
 * Modelos de dados do SISLAR (Grupo 2).
 * Espelham o que uma API REST devolveria: ids em string, datas em ISO 8601.
 */
export type ProfileId =
  | 'admin'
  | 'gestor'
  | 'enfermagem'
  | 'tecnico'
  | 'medico'
  | 'fisioterapia'
  | 'odontologia'
  | 'farmacia'
  | 'recepcao'
  | 'estoque'
  | 'voluntario'

export interface Staff {
  id: string
  name: string
  roleLabel: string
  sector: string
  /** Função principal (a primeira de `profiles`) */
  profile: ProfileId
  /** Todas as funções atribuídas; as permissões são a união delas */
  profiles: ProfileId[]
  council?: string
  email: string
  /** true = pode ser escolhido como perfil de demonstração no login */
  demo: boolean
}

export type PatientStatus = 'estavel' | 'observacao' | 'cuidado_especial' | 'hospital'

export interface Contact {
  name: string
  relation: string
  phone: string
  primary?: boolean
}

export interface Patient {
  id: string
  /** Número de identificação interno, ex.: LIV-0142 */
  code: string
  name: string
  /** Forma de tratamento usada nos textos: "Dona Maria", "Seu Antônio" */
  treatment: string
  sex: 'F' | 'M'
  birthDate: string
  admissionDate: string
  wing: string
  room: string
  bed: string
  status: PatientStatus
  /** Informações importantes para o atendimento (não substituem registro clínico) */
  alerts: PatientAlert[]
  contacts: Contact[]
  /** Dados assistenciais organizados por categoria — campos configuráveis pela instituição */
  careData: CareDataGroup[]
  tags: PatientTag[]
}

export type PatientTag = 'diabetes' | 'hipertensao' | 'sem_registro_recente' | 'novo_morador'

export interface PatientAlert {
  id: string
  label: string
  kind: 'alergia' | 'mobilidade' | 'alimentacao' | 'comportamento' | 'outro'
  detail?: string
}

export interface CareDataGroup {
  id: string
  title: string
  fields: { label: string; value: string }[]
}

export type EvolutionType = 'rotina' | 'intercorrencia' | 'cuidado' | 'reavaliacao' | 'retorno'
export type RecordStatus = 'rascunho' | 'finalizado'

export interface Evolution {
  id: string
  patientId: string
  at: string
  authorId: string
  type: EvolutionType
  title: string
  description: string
  notes?: string
  structured: {
    alimentacao?: string
    hidratacao?: string
    sono?: string
    humor?: string
    mobilidade?: string
    pele?: string
  }
  status: RecordStatus
  closedAt?: string
  /** Correções rastreáveis: o texto original é preservado em `original` */
  corrections: Correction[]
  linkedOccurrenceId?: string
}

export interface Correction {
  id: string
  at: string
  byId: string
  reason: string
  /** Texto da versão anterior */
  previousDescription: string
}

export type VitalKind = 'pa' | 'glicemia'

export interface VitalRecord {
  id: string
  patientId: string
  kind: VitalKind
  at: string
  systolic?: number
  diastolic?: number
  pulse?: number
  glucose?: number
  context: string
  notes?: string
  authorId: string
}

/** Faixas de referência configuradas pela instituição (nunca recomendações clínicas) */
export const VITAL_REFERENCE = {
  systolic: { min: 90, max: 140 },
  diastolic: { min: 60, max: 90 },
  glucose: { min: 70, max: 180 },
} as const

export type OccurrenceStatus = 'aberta' | 'acompanhamento' | 'encerrada'
export interface OccurrenceHistoryItem {
  id: string
  at: string
  byId: string
  action: 'abertura' | 'acompanhamento' | 'status' | 'encerramento'
  text: string
}
export interface Occurrence {
  id: string
  patientId: string
  category: string
  title: string
  description: string
  at: string
  authorId: string
  responsibleId: string
  status: OccurrenceStatus
  /** 'atencao' = precisa de atenção hoje */
  priority: 'normal' | 'atencao'
  notes?: string
  history: OccurrenceHistoryItem[]
}

export type DocumentStatus = 'vigente' | 'arquivado' | 'pendente'
export interface DocumentItem {
  id: string
  patientId: string
  name: string
  type: string
  at: string
  authorId: string
  status: DocumentStatus
  ext: 'pdf' | 'jpg' | 'png' | 'docx'
  sizeKb: number
  description?: string
  linkedRecord?: string
  /** Ao arquivar, o documento sai da listagem principal mas NÃO é apagado fisicamente */
  archivedAt?: string
  archivedById?: string
}

export type CarePlanStatus = 'ativo' | 'futuro' | 'encerrado'
export interface CarePlan {
  id: string
  patientId: string
  title: string
  area: string
  objective: string
  responsibleId: string
  start: string
  end: string
  status: CarePlanStatus
  actions: { id: string; title: string; responsibleId: string; frequency: string; done: boolean }[]
  updates: { id: string; at: string; byId: string; text: string }[]
}

export type PaeTemplateStatus = 'rascunho' | 'vigente' | 'arquivado'
export type PaeFieldType = 'texto' | 'texto_longo' | 'selecao' | 'data' | 'numero' | 'sim_nao'
export interface PaeTemplateField {
  id: string
  label: string
  type: PaeFieldType
  required: boolean
  options?: string[]
}
export interface PaeTemplateAction {
  id: string
  title: string
  roleLabel: string
  /** prazo em dias após o início do PAE */
  offsetDays: number
}
export interface PaeVersionLog {
  version: number
  at: string
  byId: string
  summary: string
}
export interface PaeTemplate {
  id: string
  name: string
  description: string
  version: number
  status: PaeTemplateStatus
  responsibleIds: string[]
  fields: PaeTemplateField[]
  actions: PaeTemplateAction[]
  versions: PaeVersionLog[]
  updatedAt: string
}

export type PaeStatus = 'rascunho' | 'ativo' | 'em_revisao' | 'encerrado'
export type PaeActionStatus = 'pendente' | 'andamento' | 'concluida' | 'atrasada'
export interface PaeAction {
  id: string
  title: string
  responsibleId: string
  dueDate: string
  status: PaeActionStatus
  executions: { id: string; at: string; byId: string; text: string }[]
}
export interface PaeVersion {
  version: number
  at: string
  byId: string
  summary: string
  /** Foto das ações naquela versão — somente leitura */
  actions: { title: string; responsibleId: string; dueDate: string }[]
  fieldValues: Record<string, string>
}
export interface PaeReview {
  id: string
  at: string
  byId: string
  outcome: 'manter' | 'nova_versao' | 'encerrar'
  text: string
}
export interface Pae {
  id: string
  patientId: string
  templateId: string
  templateVersion: number
  title: string
  startDate: string
  responsibleIds: string[]
  status: PaeStatus
  currentVersion: number
  fieldValues: Record<string, string>
  actions: PaeAction[]
  versions: PaeVersion[]
  /** Pareceres de revisão do PAE (opcional) */
  reviews?: PaeReview[]
}

export type PopStatus = 'rascunho' | 'vigente' | 'em_revisao'
export interface PopSection {
  id: string
  title: string
  items: string[]
}
export interface PopVersion {
  version: number
  at: string
  byId: string
  summary: string
  validUntil: string
  sections: PopSection[]
}
export interface Pop {
  id: string
  code: string
  title: string
  category: string
  version: number
  responsibleId: string
  validFrom: string
  validUntil: string
  status: PopStatus
  purpose: string
  sections: PopSection[]
  versions: PopVersion[]
  /** Relação com módulos/processos do SISLAR (funcionalidade preparada para o futuro) */
  related: { kind: 'modulo' | 'processo'; label: string }[]
}

export type NotificationKind = 'evolucao' | 'pae' | 'ocorrencia' | 'documento' | 'pop' | 'agenda'
export interface AppNotification {
  id: string
  kind: NotificationKind
  title: string
  text: string
  at: string
  read: boolean
  /** Rota interna */
  to: string
}

export type ApiRecord = Record<string, unknown> & { id?: string }
export type NamedApiRecord = ApiRecord & { id: string; nome: string }
