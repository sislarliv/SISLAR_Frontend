export type ManualReportCategory =
  | 'assistencial'
  | 'atendimentos'
  | 'farmacia'
  | 'estoque'
  | 'visitas'
  | 'eventos'
  | 'equipe'
  | 'institucional'

export interface ManualReport {
  id: string
  title: string
  category: ManualReportCategory
  referenceFrom?: string
  referenceTo?: string
  content: string
  notes?: string
  createdAt: string
  createdById: string
  createdByName: string
  updatedAt: string
  updatedById: string
  updatedByName: string
}

export const MANUAL_REPORT_CATEGORY_LABEL: Record<ManualReportCategory, string> = {
  assistencial: 'Assistencial',
  atendimentos: 'Atendimentos',
  farmacia: 'Medicamentos e farmácia',
  estoque: 'Estoque',
  visitas: 'Visitas',
  eventos: 'Eventos institucionais',
  equipe: 'Equipe e voluntariado',
  institucional: 'Institucional',
}

export const newManualReportId = () => `relatorio-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`
