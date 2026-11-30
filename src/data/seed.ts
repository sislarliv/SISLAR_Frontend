import type {
  CarePlan, DocumentItem, Evolution, EvolutionType, Occurrence, VitalRecord,
} from '@/lib/types'
import { PATIENTS } from './patients'

/** Dados de demonstração relativos a "agora", para que "Hoje" e "Ontem" façam sentido a qualquer momento. */
function rng(seed: number) {
  let a = seed + 1
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export function at(daysAgo: number, h: number, m = 0) {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(h, m, 0, 0)
  return d.toISOString()
}
const pick = <T,>(r: () => number, list: T[]) => list[Math.floor(r() * list.length)]

const NURSES = ['s03', 's12']
const TECHS = ['s04', 's13', 's14', 's15']
const ENF_ALL = [...NURSES, ...TECHS]

const ROUTINE: ((t: string) => string)[] = [
  (t) => `${t} acordou tranquilo(a), aceitou o café da manhã por completo e realizou a higiene com supervisão. Caminhou até o refeitório com apoio. Sem queixas no período.`,
  (t) => `${t} participou da roda de conversa no jardim e se mostrou animado(a). Almoçou bem e bebeu água ao longo da tarde. Repouso após o almoço sem intercorrências.`,
  (t) => `Plantão sem alterações. ${t} aceitou o jantar parcialmente, foi estimulado(a) a se hidratar e foi acomodado(a) para dormir às 21h30.`,
  (t) => `${t} recebeu visita da família e permaneceu sorridente. Realizou banho com auxílio da equipe, pele íntegra à inspeção de rotina. Refeições aceitas.`,
  (t) => `${t} relatou ter dormido bem. Fez caminhada assistida no corredor, duas voltas, sem pausas. Medicação da manhã administrada conforme prescrição vigente.`,
  (t) => `Manhã tranquila. ${t} participou da atividade de música e conversou com os colegas de quarto. Alimentou-se bem, hidratação estimulada.`,
  (t) => `${t} passou a tarde no solário. Lanche aceito, sem queixas. Orientado(a) a chamar a equipe ao precisar levantar da cadeira.`,
  (t) => `Noite sem intercorrências. ${t} dormiu após o jantar e foi observado(a) durante a ronda das 2h e das 5h, em repouso.`,
]
const STRUCT = {
  alimentacao: ['Aceitou bem', 'Aceitou bem', 'Aceitou parcialmente', 'Recusou parte das refeições'],
  hidratacao: ['Estimulada, aceitou', 'Boa ao longo do dia', 'Estimulada, aceitou pouco'],
  sono: ['Tranquilo', 'Tranquilo', 'Despertou durante a noite', 'Sonolência durante o dia'],
  humor: ['Calmo(a)', 'Animado(a)', 'Calmo(a)', 'Mais quieto(a) que o habitual'],
  mobilidade: ['Deambulou com apoio', 'Deambulou com supervisão', 'Permaneceu na cadeira de rodas', 'Deambulou com andador'],
  pele: ['Sem alterações observadas', 'Sem alterações observadas', 'Ver observação'],
}

const OCC_CATEGORIES: { category: string; title: string; text: (t: string) => string }[] = [
  { category: 'Queda', title: 'Queda sem lesão aparente', text: (t) => `${t} foi encontrado(a) sentado(a) no chão ao lado da cama durante a ronda. Estava consciente e orientado(a), sem queixas de dor no momento. Auxiliado(a) a levantar por duas pessoas da equipe e reposicionado(a) no leito.` },
  { category: 'Alimentação', title: 'Recusa alimentar no almoço', text: (t) => `${t} recusou o almoço e aceitou apenas um copo de suco. Foi oferecida alimentação alternativa, sem aceitação. Equipe segue estimulando ao longo do dia.` },
  { category: 'Comportamento', title: 'Agitação ao entardecer', text: (t) => `${t} apresentou inquietação ao final da tarde, caminhando pelo corredor e pedindo para ir para casa. Acolhido(a) pela equipe, conversou e se acalmou após cerca de 30 minutos.` },
  { category: 'Pele', title: 'Região avermelhada observada no banho', text: (t) => `Durante o banho foi observada região avermelhada na lateral do quadril de ${t}. Sem abertura da pele. Informado à enfermeira responsável e iniciado acompanhamento da área.` },
  { category: 'Desconforto relatado', title: 'Relato de dor de cabeça', text: (t) => `${t} relatou dor de cabeça no início da manhã. Equipe comunicou a enfermeira de plantão, que avaliou e registrou. Mantido acompanhamento ao longo do dia.` },
  { category: 'Consulta externa', title: 'Retorno de consulta externa', text: (t) => `${t} retornou de consulta externa acompanhado(a) por familiar. Documentos entregues à enfermagem e anexados ao prontuário para conferência.` },
]

const DOC_TYPES = [
  { type: 'Ficha de acolhimento', ext: 'pdf' as const, name: (n: string) => `Ficha de acolhimento — ${n}.pdf` },
  { type: 'Termo de consentimento', ext: 'pdf' as const, name: (n: string) => `Termo de consentimento — ${n}.pdf` },
  { type: 'Exame laboratorial', ext: 'pdf' as const, name: () => `Resultado de exames de rotina.pdf` },
  { type: 'Relatório de consulta externa', ext: 'pdf' as const, name: () => `Relatório de consulta externa.pdf` },
  { type: 'Avaliação multiprofissional', ext: 'docx' as const, name: () => `Avaliação multiprofissional.docx` },
  { type: 'Documento pessoal (cópia)', ext: 'jpg' as const, name: () => `Cópia do cartão do SUS.jpg` },
]

const evolutions: Evolution[] = []
const vitals: VitalRecord[] = []
const occurrences: Occurrence[] = []
const documents: DocumentItem[] = []
const carePlans: CarePlan[] = []

let seq = 1
const nid = (p: string) => `${p}${String(seq++).padStart(4, '0')}`

PATIENTS.forEach((p, i) => {
  const r = rng(i * 31 + 7)
  const silent = p.tags.includes('sem_registro_recente')
  const hospital = p.status === 'hospital'

  // ---------- Ocorrências ----------
  const occCount = i % 7 === 0 ? 2 : i % 6 === 0 ? 1 : i % 11 === 1 ? 1 : 0
  for (let k = 0; k < occCount; k++) {
    const tpl = OCC_CATEGORIES[(i + k * 2) % OCC_CATEGORIES.length]
    const daysAgo = k === 0 ? (i % 3) : 9 + k * 6
    const status = k === 0 ? (i % 4 === 0 ? 'aberta' : 'acompanhamento') : 'encerrada'
    const author = pick(r, ENF_ALL)
    const open = at(daysAgo, 8 + (i % 8), 10)
    const history: Occurrence['history'] = [
      { id: nid('oh'), at: open, byId: author, action: 'abertura', text: 'Ocorrência registrada pela equipe.' },
    ]
    if (status !== 'aberta') history.push({ id: nid('oh'), at: at(daysAgo, 14, 30), byId: 's03', action: 'acompanhamento', text: 'Enfermeira responsável avaliou o caso e orientou acompanhamento durante os próximos plantões.' })
    if (status === 'encerrada') {
      history.push({ id: nid('oh'), at: at(daysAgo - 3, 10, 5), byId: 's03', action: 'encerramento', text: 'Sem novas ocorrências nos últimos plantões. Acompanhamento encerrado.' })
    }
    const occ: Occurrence = {
      id: nid('oc'), patientId: p.id, category: tpl.category, title: tpl.title, description: tpl.text(p.treatment), at: open, authorId: author,
      responsibleId: k === 0 ? 's03' : 's12', status, priority: status === 'aberta' && i % 8 === 0 ? 'atencao' : 'normal', history,
      notes: status === 'encerrada' ? 'Família informada por telefone.' : undefined,
    }
    occurrences.push(occ)
  }

  // ---------- Evoluções ----------
  const days = silent ? [9, 12, 15, 19, 24] : hospital ? [4, 6, 8, 11] : [0, 0, 1, 1, 2, 3, 4, 5, 6, 8, 10, 13, 16, 20, 25]
  const skipToday = i % 3 === 0 && !silent
  days.forEach((d, idx) => {
    if (d === 0 && skipToday) return
    if (d === 0 && idx === 1) return
    const type: EvolutionType = idx === 4 && i % 3 === 0 ? 'reavaliacao' : idx === 7 && i % 4 === 1 ? 'cuidado' : 'rotina'
    const hour = idx % 3 === 0 ? 8 : idx % 3 === 1 ? 14 : 20
    const shift = hour === 8 ? 'da manhã' : hour === 14 ? 'da tarde' : 'da noite'
    const author = pick(r, ENF_ALL)
    const tpl = ROUTINE[(i + idx) % ROUTINE.length]
    const when = at(d, hour, 10 + ((i * 7) % 40))
    if (new Date(when).getTime() > Date.now()) return
    const evo: Evolution = {
      id: nid('ev'), patientId: p.id, at: when, authorId: author, type,
      title: type === 'reavaliacao' ? 'Reavaliação periódica' : type === 'cuidado' ? 'Cuidados específicos do dia' : `Evolução do plantão ${shift}`,
      description: tpl(p.treatment),
      notes: idx % 4 === 0 ? 'Equipe seguinte orientada a manter o acompanhamento.' : undefined,
      structured: {
        alimentacao: pick(r, STRUCT.alimentacao), hidratacao: pick(r, STRUCT.hidratacao), sono: pick(r, STRUCT.sono),
        humor: pick(r, STRUCT.humor), mobilidade: pick(r, STRUCT.mobilidade), pele: pick(r, STRUCT.pele),
      },
      status: 'finalizado', closedAt: when, corrections: [],
    }
    evolutions.push(evo)
  })
  if (i === 1 || i === 4) {
    const e = evolutions.filter((x) => x.patientId === p.id)[2]
    if (e) e.corrections.push({ id: nid('co'), at: at(1, 16, 20), byId: 's03', reason: 'Horário da refeição informado incorretamente.', previousDescription: e.description.replace('café da manhã', 'almoço') })
  }
  // intercorrência vinculada à ocorrência recente
  const firstOcc = occurrences.filter((o) => o.patientId === p.id)[0]
  if (firstOcc) {
    evolutions.push({
      id: nid('ev'), patientId: p.id, at: firstOcc.at, authorId: firstOcc.authorId, type: 'intercorrencia', title: firstOcc.title,
      description: firstOcc.description, structured: {}, status: 'finalizado', closedAt: firstOcc.at, corrections: [], linkedOccurrenceId: firstOcc.id,
    })
  }
  // rascunho para alguns
  if (i % 11 === 2 && !silent) {
    evolutions.push({
      id: nid('ev'), patientId: p.id, at: at(0, 7, 5), authorId: 's04', type: 'rotina', title: 'Evolução do plantão da manhã (rascunho)',
      description: `${p.treatment} acordou e fez a higiene com supervisão…`, structured: {}, status: 'rascunho', corrections: [],
    })
  }

  // ---------- Sinais vitais ----------
  if (!silent && !hospital) {
    const sysBase = 116 + ((i * 7) % 28)
    const diaBase = 68 + ((i * 3) % 16)
    const hyper = p.tags.includes('hipertensao')
    const bpDays = hyper ? 60 : 30
    const ctxBp = ['Rotina da manhã, em repouso', 'Após o banho', 'Rotina da noite', 'Antes do café da manhã']
    for (let d = 0; d < bpDays; d += hyper ? 1 : 3) {
      const when = at(d, d % 2 ? 8 : 19, 15)
      if (new Date(when).getTime() > Date.now()) continue
      const bump = hyper ? 6 : 0
      vitals.push({
        id: nid('vt'), patientId: p.id, kind: 'pa', at: when,
        systolic: Math.round(sysBase + bump + (r() - 0.45) * 22), diastolic: Math.round(diaBase + (r() - 0.5) * 12), pulse: Math.round(66 + r() * 22),
        context: ctxBp[(d + i) % ctxBp.length], authorId: pick(r, ENF_ALL),
      })
    }
    if (p.tags.includes('diabetes')) {
      const ctxG = ['Jejum', 'Antes do almoço', '2 h após o almoço', 'Antes do jantar', 'Ao deitar']
      const base = 105 + ((i * 11) % 50)
      for (let d = 0; d < 60; d++) {
        const ci = (d + i) % ctxG.length
        const when = at(d, [7, 11, 14, 17, 21][ci], 5)
        if (new Date(when).getTime() > Date.now()) continue
        vitals.push({
          id: nid('vt'), patientId: p.id, kind: 'glicemia', at: when, glucose: Math.round(base + (ci === 2 ? 38 : 0) + (r() - 0.45) * 55),
          context: ctxG[ci], authorId: pick(r, ENF_ALL),
        })
      }
    }
  }

  // ---------- Documentos ----------
  const docCount = silent ? 1 : 2 + (i % 4)
  for (let k = 0; k < docCount; k++) {
    const t = DOC_TYPES[(i + k) % DOC_TYPES.length]
    const daysAgo = k === 0 && i % 6 === 1 ? 1 : 20 + k * 37 + (i % 20)
    documents.push({
      id: nid('dc'), patientId: p.id, name: t.name(p.name.split(' ').slice(0, 2).join(' ')), type: t.type, at: at(daysAgo, 11, 20),
      authorId: k % 2 ? 's09' : pick(r, NURSES), status: k === 3 && i % 2 ? 'arquivado' : 'vigente', ext: t.ext, sizeKb: 180 + Math.round(r() * 2400),
      description: t.type === 'Exame laboratorial' ? 'Cópia do resultado entregue pela família.' : undefined,
      archivedAt: k === 3 && i % 2 ? at(10, 9, 0) : undefined, archivedById: k === 3 && i % 2 ? 's03' : undefined,
    })
  }

  // ---------- Planos de cuidado ----------
  const planCount = i % 4 === 0 ? 0 : 1 + (i % 3)
  const PLANS = [
    { area: 'Enfermagem', title: 'Rotina de hidratação ao longo do dia', objective: 'Manter oferta de líquidos em horários combinados, com apoio da equipe e registro na evolução.', resp: 's03', actions: ['Oferecer água ou chá a cada 2 horas', 'Registrar aceitação na evolução do plantão', 'Avisar a enfermeira em caso de recusa em dois turnos seguidos'] },
    { area: 'Psicologia', title: 'Acompanhamento de adaptação e convivência', objective: 'Apoiar a participação nas atividades coletivas e o vínculo com a equipe e os demais moradores.', resp: 's16', actions: ['Conversa individual semanal', 'Convite para atividade em grupo preferida', 'Contato com a família a cada 15 dias'] },
    { area: 'Nutrição', title: 'Acompanhamento da aceitação alimentar', objective: 'Observar a aceitação das refeições e ajustar preferências conforme orientação da nutrição.', resp: 's17', actions: ['Registrar aceitação das refeições principais', 'Oferecer lanche conforme preferências', 'Pesagem mensal registrada no prontuário'] },
    { area: 'Fisioterapia', title: 'Caminhada assistida no corredor', objective: 'Estimular a mobilidade com caminhada assistida em horários combinados com a equipe.', resp: 's06', actions: ['Caminhada assistida duas vezes ao dia', 'Observar e registrar apoio utilizado', 'Reavaliação a cada 30 dias'] },
  ]
  for (let k = 0; k < planCount; k++) {
    const tpl = PLANS[(i + k) % PLANS.length]
    const status = k === 0 ? 'ativo' : k === 1 && i % 2 ? 'encerrado' : k === 2 ? 'futuro' : 'ativo'
    const start = status === 'futuro' ? at(-10, 8) : status === 'encerrado' ? at(120, 8) : at(35 + k * 5, 8)
    const end = status === 'futuro' ? at(-100, 8) : status === 'encerrado' ? at(30, 8) : at(-55, 8)
    carePlans.push({
      id: nid('cp'), patientId: p.id, title: tpl.title, area: tpl.area, objective: tpl.objective, responsibleId: tpl.resp, start, end, status,
      actions: tpl.actions.map((a, ai) => ({ id: nid('ca'), title: a, responsibleId: ai === 0 ? tpl.resp : pick(r, ENF_ALL), frequency: ['Diária', 'Semanal', 'Conforme necessidade'][ai % 3], done: status === 'encerrado' })),
      updates: status === 'futuro' ? [] : [
        { id: nid('cu'), at: at(status === 'encerrado' ? 40 : 20, 15, 0), byId: tpl.resp, text: 'Plano iniciado e combinado com a equipe do plantão.' },
        ...(status === 'ativo' ? [{ id: nid('cu'), at: at(6, 10, 30), byId: tpl.resp, text: 'Equipe segue as ações previstas. Sem necessidade de ajustes por ora.' }] : []),
      ],
    })
  }
})

export const SEED_EVOLUTIONS = evolutions.sort((a, b) => +new Date(b.at) - +new Date(a.at))
export const SEED_VITALS = vitals.sort((a, b) => +new Date(b.at) - +new Date(a.at))
export const SEED_OCCURRENCES = occurrences.sort((a, b) => +new Date(b.at) - +new Date(a.at))
export const SEED_DOCUMENTS = documents.sort((a, b) => +new Date(b.at) - +new Date(a.at))
export const SEED_CAREPLANS = carePlans
