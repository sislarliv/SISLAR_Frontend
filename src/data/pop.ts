import type { Pop, PopSection } from '@/lib/types'
import { at } from './seed'

/** POPs — Procedimentos Operacionais Padrão. Em produção: GET /api/pops */
const S = (id: string, title: string, items: string[]): PopSection => ({ id, title, items })

const hands: PopSection[] = [
  S('objetivo', 'Objetivo', ['Reduzir a transmissão de microrganismos entre moradores, equipe e visitantes.', 'Padronizar os momentos e a técnica de higienização das mãos.']),
  S('aplicacao', 'Quem deve seguir', ['Toda a equipe assistencial, de limpeza, de cozinha e voluntários que tenham contato com moradores.']),
  S('materiais', 'Materiais', ['Pia com água corrente e sabonete líquido', 'Papel toalha descartável', 'Álcool em gel 70% nos corredores e quartos']),
  S('passos', 'Passo a passo', ['Retire anéis, pulseiras e relógio.', 'Molhe as mãos e aplique sabonete suficiente para cobrir toda a superfície.', 'Esfregue palmas, dorsos, entre os dedos, polegares, pontas dos dedos e punhos por 40 a 60 segundos.', 'Enxágue em água corrente retirando todo o sabonete.', 'Seque com papel toalha e feche a torneira usando o próprio papel.', 'Na higienização com álcool em gel, esfregue até secar, por cerca de 20 a 30 segundos.']),
  S('registro', 'Quando higienizar', ['Antes e depois de tocar em um morador.', 'Antes de preparar ou servir alimentos.', 'Depois de contato com secreções, roupas ou superfícies do quarto.', 'Depois de usar o banheiro.']),
]
const bp: PopSection[] = [
  S('objetivo', 'Objetivo', ['Padronizar a aferição e o registro da pressão arterial no SISLAR.']),
  S('aplicacao', 'Quem deve seguir', ['Enfermeiros, técnicos de enfermagem e profissionais autorizados.']),
  S('materiais', 'Materiais', ['Esfigmomanômetro e estetoscópio ou aparelho digital calibrado', 'Álcool 70% para limpeza do aparelho']),
  S('passos', 'Passo a passo', ['Explique o procedimento ao morador e peça que descanse sentado por alguns minutos.', 'Posicione o braço na altura do coração, com a palma para cima.', 'Ajuste o manguito sem apertar demais, dois dedos acima da dobra do cotovelo.', 'Realize a medida e anote os valores de sistólica e diastólica.', 'Registre no prontuário no campo "Pressão arterial", informando o contexto da medida.', 'Limpe o aparelho com álcool 70% ao finalizar.']),
  S('registro', 'Registro e comunicação', ['Registre sempre valor, data, hora, contexto e profissional.', 'Valores fora da faixa configurada pela instituição devem ser comunicados à enfermeira responsável.']),
]
const glic: PopSection[] = [
  S('objetivo', 'Objetivo', ['Padronizar a verificação da glicemia capilar e o registro no prontuário.']),
  S('aplicacao', 'Quem deve seguir', ['Enfermeiros e técnicos de enfermagem treinados.']),
  S('materiais', 'Materiais', ['Glicosímetro, tiras e lancetas dentro da validade', 'Luvas de procedimento', 'Algodão e álcool 70%', 'Descarte perfurocortante']),
  S('passos', 'Passo a passo', ['Higienize as mãos e calce as luvas.', 'Confirme o nome do morador e explique o procedimento.', 'Higienize o local da punção e aguarde secar.', 'Realize a punção na lateral do dedo e colete a gota na tira.', 'Pressione o local com algodão.', 'Descarte a lanceta em recipiente próprio e retire as luvas.']),
  S('registro', 'Registro', ['Registre valor, unidade (mg/dL), data, hora e o contexto (jejum, antes do almoço etc.).']),
]
const falls: PopSection[] = [
  S('objetivo', 'Objetivo', ['Manter rotinas de segurança que reduzam o risco de quedas dentro da instituição.']),
  S('aplicacao', 'Quem deve seguir', ['Toda a equipe que circula nas alas e quartos.']),
  S('passos', 'Rotina de segurança', ['Mantenha corredores e quartos livres de objetos no chão.', 'Confira a trava de cadeiras de rodas e camas ao final de cada atendimento.', 'Garanta que campainha e objetos pessoais fiquem ao alcance do morador.', 'Acompanhe a caminhada de moradores com alerta de mobilidade.', 'Em caso de queda, não levante o morador sozinho: acione a enfermeira e registre a ocorrência.']),
  S('registro', 'Registro', ['Toda queda deve ser registrada em Ocorrências e na evolução do plantão.']),
]
const evo: PopSection[] = [
  S('objetivo', 'Objetivo', ['Padronizar o registro da evolução de enfermagem no prontuário digital.']),
  S('passos', 'Passo a passo', ['Selecione o idoso e acesse "Registrar evolução".', 'Escolha o tipo de evolução e descreva o que foi observado com linguagem objetiva.', 'Preencha as informações estruturadas (alimentação, hidratação, sono, humor, mobilidade e pele).', 'Revise o texto antes de salvar. Após finalizar, o registro fica somente leitura.', 'Para corrigir, use "Solicitar correção" informando o motivo. O texto original é preservado.']),
  S('registro', 'Cuidados', ['Descreva fatos observados, sem diagnósticos.', 'Não registre dados de outros moradores na evolução.']),
]
const basic = (title: string, items: string[]): PopSection[] => [
  S('objetivo', 'Objetivo', [`Padronizar a rotina: ${title.toLowerCase()}.`]),
  S('aplicacao', 'Quem deve seguir', ['Equipe responsável pelo processo e colaboradores autorizados.']),
  S('passos', 'Passo a passo', items),
  S('registro', 'Registro', ['Registre a execução conforme o formulário do setor.']),
]

const v = (version: number, daysAgo: number, byId: string, summary: string, validUntil: string, sections: PopSection[]) => ({ version, at: at(daysAgo, 10), byId, summary, validUntil, sections })

export const SEED_POPS: Pop[] = [
  { id: 'pop1', code: 'POP-ENF-001', title: 'Higienização das mãos', category: 'Enfermagem', version: 4, responsibleId: 's03', validFrom: at(150, 8), validUntil: at(-215, 8), status: 'vigente', purpose: 'Reduzir a transmissão de microrganismos com a técnica correta nos momentos certos.', sections: hands, related: [{ kind: 'modulo', label: 'Prontuário' }, { kind: 'processo', label: 'Cuidados diários' }], versions: [v(1, 700, 's02', 'Versão inicial.', at(335, 8), hands), v(2, 520, 's03', 'Inclusão do uso de álcool em gel.', at(155, 8), hands), v(3, 330, 's03', 'Ajuste no tempo de fricção.', at(-35, 8), hands)] },
  { id: 'pop2', code: 'POP-ENF-002', title: 'Aferição e registro de pressão arterial', category: 'Enfermagem', version: 3, responsibleId: 's03', validFrom: at(300, 8), validUntil: at(-22, 8), status: 'vigente', purpose: 'Padronizar a medida da pressão arterial e o registro no SISLAR.', sections: bp, related: [{ kind: 'modulo', label: 'Sinais vitais' }, { kind: 'processo', label: 'Rotina de enfermagem' }], versions: [v(1, 600, 's02', 'Versão inicial.', at(235, 8), bp), v(2, 450, 's03', 'Inclusão do campo de contexto da medida.', at(85, 8), bp)] },
  { id: 'pop3', code: 'POP-ENF-003', title: 'Verificação e registro de glicemia capilar', category: 'Enfermagem', version: 2, responsibleId: 's12', validFrom: at(200, 8), validUntil: at(-165, 8), status: 'vigente', purpose: 'Padronizar a verificação da glicemia capilar e o registro no prontuário.', sections: glic, related: [{ kind: 'modulo', label: 'Sinais vitais' }, { kind: 'modulo', label: 'Farmácia e medicação' }], versions: [v(1, 500, 's02', 'Versão inicial.', at(135, 8), glic)] },
  { id: 'pop4', code: 'POP-ENF-004', title: 'Rotina de segurança e prevenção de quedas', category: 'Segurança do morador', version: 2, responsibleId: 's03', validFrom: at(380, 8), validUntil: at(-9, 8), status: 'vigente', purpose: 'Manter rotinas de segurança que reduzam o risco de quedas.', sections: falls, related: [{ kind: 'modulo', label: 'Ocorrências' }, { kind: 'modulo', label: 'PAE' }], versions: [v(1, 700, 's02', 'Versão inicial.', at(335, 8), falls)] },
  { id: 'pop5', code: 'POP-ENF-005', title: 'Registro de evolução de enfermagem', category: 'Enfermagem', version: 1, responsibleId: 's03', validFrom: at(400, 8), validUntil: at(2, 8), status: 'vigente', purpose: 'Padronizar o registro de evoluções no prontuário digital.', sections: evo, related: [{ kind: 'modulo', label: 'Linha evolutiva' }], versions: [] },
  { id: 'pop6', code: 'POP-NUT-001', title: 'Distribuição e acompanhamento das refeições', category: 'Alimentação', version: 3, responsibleId: 's17', validFrom: at(420, 8), validUntil: at(-3, 8), status: 'vigente', purpose: 'Garantir refeições no horário e acompanhamento da aceitação.', sections: basic('Distribuição das refeições', ['Confira a lista de dietas do dia antes de servir.', 'Higienize as mãos e organize os carrinhos por ala.', 'Sirva primeiro quem precisa de auxílio para se alimentar.', 'Registre a aceitação na evolução do plantão.']), related: [{ kind: 'processo', label: 'Cozinha e nutrição' }], versions: [] },
  { id: 'pop7', code: 'POP-HIG-001', title: 'Higienização de quartos e superfícies', category: 'Higiene e limpeza', version: 5, responsibleId: 's02', validFrom: at(500, 8), validUntil: at(-70, 8), status: 'vigente', purpose: 'Padronizar a limpeza de quartos, banheiros e áreas comuns.', sections: basic('Higienização de quartos e superfícies', ['Separe materiais por área (quartos, banheiros e áreas comuns).', 'Limpe de áreas mais limpas para as mais sujas.', 'Sinalize o piso molhado.', 'Descarte resíduos conforme coleta seletiva da instituição.']), related: [{ kind: 'processo', label: 'Limpeza' }], versions: [] },
  { id: 'pop8', code: 'POP-EMG-001', title: 'Acionamento em situação de emergência', category: 'Emergência', version: 2, responsibleId: 's02', validFrom: at(240, 8), validUntil: at(-125, 8), status: 'em_revisao', purpose: 'Orientar o primeiro acionamento da equipe e dos responsáveis.', sections: basic('Acionamento em emergência', ['Mantenha a calma e acione a enfermeira de plantão.', 'Siga o protocolo interno de chamada de ajuda.', 'Comunique a coordenação e registre o horário.']), related: [{ kind: 'modulo', label: 'Emergências' }], versions: [] },
  { id: 'pop9', code: 'POP-MED-001', title: 'Guarda e conferência de medicamentos', category: 'Farmácia', version: 2, responsibleId: 's08', validFrom: at(400, 8), validUntil: at(-50, 8), status: 'vigente', purpose: 'Garantir a guarda segura e a conferência periódica.', sections: basic('Guarda de medicamentos', ['Mantenha o armário trancado.', 'Confira validade e identificação semanalmente.', 'Registre divergências à farmácia.']), related: [{ kind: 'modulo', label: 'Farmácia e medicação' }], versions: [] },
  { id: 'pop10', code: 'POP-ENF-006', title: 'Mobilização e posicionamento no leito', category: 'Enfermagem', version: 1, responsibleId: 's12', validFrom: at(480, 8), validUntil: at(30, 8), status: 'vigente', purpose: 'Orientar a mudança de posição com segurança para moradores e equipe.', sections: basic('Mobilização no leito', ['Explique o procedimento à pessoa.', 'Posicione-se de modo a proteger a própria coluna.', 'Use lençol móvel e peça ajuda de outro profissional quando necessário.', 'Verifique conforto e alinhamento ao final.']), related: [{ kind: 'modulo', label: 'Prontuário' }], versions: [] },
  { id: 'pop11', code: 'POP-ENF-007', title: 'Passagem de plantão', category: 'Enfermagem', version: 1, responsibleId: 's03', validFrom: at(20, 8), validUntil: at(-345, 8), status: 'rascunho', purpose: 'Padronizar a passagem de informações entre plantões.', sections: basic('Passagem de plantão', ['Reúna as equipes no posto de enfermagem.', 'Relate ocorrências abertas e evoluções pendentes.', 'Confirme o entendimento da equipe seguinte.']), related: [{ kind: 'processo', label: 'Rotina de enfermagem' }], versions: [] },
  { id: 'pop12', code: 'POP-ADM-001', title: 'Recebimento de visitas', category: 'Administrativo', version: 2, responsibleId: 's02', validFrom: at(700, 8), validUntil: at(40, 8), status: 'vigente', purpose: 'Orientar o recebimento e o registro de visitantes.', sections: basic('Recebimento de visitas', ['Confirme o horário de visita.', 'Registre nome e documento do visitante na recepção.', 'Oriente a higienização das mãos.']), related: [{ kind: 'modulo', label: 'Visitas' }], versions: [] },
]
/** Estado derivado da vigência */
export function popValidity(p: Pick<Pop, 'validUntil' | 'status'>): 'vencido' | 'vencendo' | 'vigente' | 'rascunho' {
  if (p.status === 'rascunho') return 'rascunho'
  const days = Math.round((new Date(p.validUntil).getTime() - Date.now()) / 86400000)
  if (days < 0) return 'vencido'
  if (days <= 30) return 'vencendo'
  return 'vigente'
}

/** Consulta operacional: somente versões vigentes (publicadas e dentro da validade). Gestores veem todos. */
export const isConsultable = (p: Pick<Pop, 'validUntil' | 'status'>) => p.status === 'vigente' && popValidity(p) !== 'vencido'
