import type { Pae, PaeAction, PaeTemplate } from '@/lib/types'
import { PATIENTS } from './patients'
import { at } from './seed'

/** Modelos de PAE (Plano de Ação). Em produção: GET /api/pae/modelos */
const day = (n: number) => at(-n, 12)

export const SEED_PAE_TEMPLATES: PaeTemplate[] = [
  {
    id: 'pt1', name: 'Segurança na mobilidade', description: 'Organiza ações da equipe para apoiar a locomoção com segurança dentro da instituição.',
    version: 3, status: 'vigente', responsibleIds: ['s03', 's06'], updatedAt: at(40, 10),
    fields: [
      { id: 'f1', label: 'Dispositivo de apoio utilizado', type: 'selecao', required: true, options: ['Nenhum', 'Bengala', 'Andador', 'Cadeira de rodas'] },
      { id: 'f2', label: 'Locais de maior circulação', type: 'texto', required: false },
      { id: 'f3', label: 'Precisa de acompanhante para caminhar?', type: 'sim_nao', required: true },
      { id: 'f4', label: 'Observações da equipe', type: 'texto_longo', required: false },
    ],
    actions: [
      { id: 'a1', title: 'Conferir se o ambiente do quarto está livre de obstáculos', roleLabel: 'Enfermagem', offsetDays: 2 },
      { id: 'a2', title: 'Combinar horários de caminhada assistida com a fisioterapia', roleLabel: 'Fisioterapia', offsetDays: 5 },
      { id: 'a3', title: 'Orientar a equipe do plantão sobre o apoio necessário', roleLabel: 'Enfermagem', offsetDays: 3 },
      { id: 'a4', title: 'Revisar o plano com a família e a equipe', roleLabel: 'Gestão assistencial', offsetDays: 30 },
    ],
    versions: [
      { version: 1, at: at(210, 9), byId: 's02', summary: 'Primeira versão do modelo.' },
      { version: 2, at: at(120, 9), byId: 's02', summary: 'Inclusão da ação de revisão do ambiente.' },
      { version: 3, at: at(40, 10), byId: 's03', summary: 'Campo "Precisa de acompanhante" passou a ser obrigatório.' },
    ],
  },
  {
    id: 'pt2', name: 'Acolhimento e adaptação', description: 'Acompanha os primeiros 60 dias de um novo morador, com ações de enfermagem, psicologia e família.',
    version: 2, status: 'vigente', responsibleIds: ['s03', 's16'], updatedAt: at(75, 10),
    fields: [
      { id: 'f1', label: 'Pessoa de referência na equipe', type: 'texto', required: true },
      { id: 'f2', label: 'Rotina que o(a) morador(a) gostaria de manter', type: 'texto_longo', required: false },
      { id: 'f3', label: 'Data prevista da primeira reunião com a família', type: 'data', required: true },
    ],
    actions: [
      { id: 'a1', title: 'Apresentar a equipe e o espaço ao novo morador', roleLabel: 'Enfermagem', offsetDays: 1 },
      { id: 'a2', title: 'Primeira conversa individual de acolhimento', roleLabel: 'Psicologia', offsetDays: 7 },
      { id: 'a3', title: 'Reunião de alinhamento com a família', roleLabel: 'Gestão assistencial', offsetDays: 14 },
      { id: 'a4', title: 'Reavaliar adaptação com a equipe multiprofissional', roleLabel: 'Enfermagem', offsetDays: 45 },
    ],
    versions: [
      { version: 1, at: at(300, 9), byId: 's02', summary: 'Primeira versão do modelo.' },
      { version: 2, at: at(75, 10), byId: 's02', summary: 'Prazo da reunião com a família reduzido para 14 dias.' },
    ],
  },
  {
    id: 'pt3', name: 'Hidratação e alimentação', description: 'Acompanha a aceitação das refeições e a oferta de líquidos, em conjunto com a nutrição.',
    version: 1, status: 'vigente', responsibleIds: ['s03', 's17'], updatedAt: at(100, 10),
    fields: [
      { id: 'f1', label: 'Tipo de dieta registrado pela nutrição', type: 'texto', required: true },
      { id: 'f2', label: 'Preferências alimentares', type: 'texto_longo', required: false },
    ],
    actions: [
      { id: 'a1', title: 'Registrar aceitação das refeições principais', roleLabel: 'Enfermagem', offsetDays: 7 },
      { id: 'a2', title: 'Oferecer líquidos em horários combinados', roleLabel: 'Cuidadores', offsetDays: 3 },
      { id: 'a3', title: 'Conversar com a nutrição sobre preferências', roleLabel: 'Nutrição', offsetDays: 10 },
    ],
    versions: [{ version: 1, at: at(100, 10), byId: 's02', summary: 'Primeira versão do modelo.' }],
  },
  {
    id: 'pt4', name: 'Participação em atividades coletivas', description: 'Rascunho de modelo para incentivar convivência e atividades em grupo.',
    version: 1, status: 'rascunho', responsibleIds: ['s16'], updatedAt: at(3, 15),
    fields: [{ id: 'f1', label: 'Atividades de interesse', type: 'texto', required: false }],
    actions: [{ id: 'a1', title: 'Convidar para a atividade escolhida', roleLabel: 'Voluntariado', offsetDays: 7 }],
    versions: [],
  },
]

function actionStatus(due: string, base: PaeAction['status']): PaeAction['status'] {
  if (base === 'concluida' || base === 'andamento') return base
  return new Date(due).getTime() < Date.now() - 86400000 ? 'atrasada' : 'pendente'
}

/** PAEs vinculados a idosos. Em produção: GET /api/idosos/:id/pae */
export const SEED_PAES: Pae[] = []
let n = 1
const paePatients = PATIENTS.filter((p, i) => i < 6 || i % 3 === 0).slice(0, 20)
paePatients.forEach((p, k) => {
  const tpl = SEED_PAE_TEMPLATES[k % 3]
  const startAgo = 2 + (k * 3) % 16
  const start = at(startAgo, 9)
  const actions: PaeAction[] = tpl.actions.map((a, ai) => {
    const due = at(startAgo - a.offsetDays, 12)
    const finishedBase: PaeAction['status'] = ai === 0 && startAgo > 6 ? 'concluida' : ai === 1 && k % 2 === 0 ? 'andamento' : 'pendente'
    const status = actionStatus(due, finishedBase)
    return {
      id: `pa${n}-${ai}`, title: a.title, responsibleId: ai % 2 ? 's04' : 's03', dueDate: due, status,
      executions:
        status === 'concluida'
          ? [{ id: `ex${n}-${ai}`, at: at(startAgo - a.offsetDays + 1, 11), byId: 's03', text: 'Ação realizada conforme previsto. Equipe ciente.' }]
          : status === 'andamento'
            ? [{ id: `ex${n}-${ai}`, at: at(2, 15), byId: 's04', text: 'Primeira etapa realizada. Falta combinar horários com a equipe.' }]
            : [],
    }
  })
  const fieldValues: Record<string, string> = {}
  tpl.fields.forEach((f) => (fieldValues[f.id] = f.type === 'sim_nao' ? 'Sim' : f.type === 'selecao' ? f.options![2 % f.options!.length] : f.type === 'data' ? at(-10, 9).slice(0, 10) : 'Conforme combinado com a equipe'))
  const versions: Pae['versions'] = [{ version: 1, at: start, byId: 's03', summary: 'PAE criado a partir do modelo.', actions: actions.map((a) => ({ title: a.title, responsibleId: a.responsibleId, dueDate: a.dueDate })), fieldValues }]
  let currentVersion = 1
  if (k % 4 === 0) {
    currentVersion = 2
    versions.push({ version: 2, at: at(Math.max(startAgo - 10, 2), 14), byId: 's03', summary: 'Prazo da última ação ajustado após conversa com a família.', actions: actions.map((a) => ({ title: a.title, responsibleId: a.responsibleId, dueDate: a.dueDate })), fieldValues })
  }
  SEED_PAES.push({
    id: `pae${n++}`, patientId: p.id, templateId: tpl.id, templateVersion: tpl.version, title: tpl.name, startDate: start,
    responsibleIds: tpl.responsibleIds, status: k === 7 ? 'em_revisao' : 'ativo', currentVersion, fieldValues, actions, versions,
  })
})
export const PAE_DAY = day
