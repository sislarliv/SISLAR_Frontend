import type { AppNotification } from '@/lib/types'
import { at } from './seed'

/** Em produção: GET /api/notificacoes. Canais externos (e-mail, SMS, WhatsApp) ainda não definidos no backlog. */
export const SEED_NOTIFICATIONS: AppNotification[] = [
  { id: 'n0', kind: 'agenda', title: 'Lembrete de atendimento', text: 'Atendimento com Helena Barbosa hoje às 14:00', at: at(0, 13, 30), read: false, to: '/agenda/lembretes' },
  { id: 'n1', kind: 'evolucao', title: 'Evolução pendente', text: 'Dona Maria ainda não tem evolução registrada no plantão da manhã.', at: at(0, 10, 5), read: false, to: '/prontuarios/p01/evolucao' },
  { id: 'n2', kind: 'pae', title: 'Ação de PAE vence amanhã', text: 'Segurança na mobilidade · Seu Antônio. Responsável: Carla Beatriz Nunes.', at: at(0, 9, 20), read: false, to: '/prontuarios/p02/pae' },
  { id: 'n3', kind: 'ocorrencia', title: 'Ocorrência aberta', text: 'Queda sem lesão aparente · Dona Neusa. Aguarda acompanhamento da enfermagem.', at: at(0, 8, 42), read: false, to: '/prontuarios/p15/ocorrencias' },
  { id: 'n4', kind: 'documento', title: 'Documento anexado', text: 'Resultado de exames de rotina foi adicionado ao prontuário de Dona Terezinha.', at: at(1, 16, 10), read: false, to: '/prontuarios/p05/documentos' },
  { id: 'n5', kind: 'pop', title: 'POP próximo do vencimento', text: 'POP-NUT-001 vence em 3 dias. Revisão sugerida ao responsável.', at: at(1, 9, 0), read: true, to: '/pop/pop6' },
  { id: 'n6', kind: 'pae', title: 'PAE em revisão', text: 'Acolhimento e adaptação · Seu Pedro Paulo aguarda confirmação da revisão.', at: at(2, 14, 30), read: true, to: '/prontuarios/p36/pae' },
  { id: 'n7', kind: 'pop', title: 'POP vencido', text: 'POP-ENF-005 está sem revisão. Consulte a versão vigente na lista.', at: at(3, 11, 0), read: true, to: '/pop' },
]
