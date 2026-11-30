import type { CareDataGroup, Contact, Patient, PatientAlert, PatientStatus, PatientTag } from '@/lib/types'

/** Idosos demonstrativos (52). Em produção: GET /api/idosos */
const RAW: [string, 'F' | 'M'][] = [
  ['Maria das Graças Ferreira', 'F'], ['Antônio Carlos Pereira', 'M'], ['Aparecida Rodrigues de Souza', 'F'], ['José Raimundo da Silva', 'M'],
  ['Terezinha Alves Moreira', 'F'], ['Benedito Aparecido Lopes', 'M'], ['Joana D’Arc Batista', 'F'], ['Manoel Joaquim Cardoso', 'M'],
  ['Francisca Lúcia Monteiro', 'F'], ['Sebastião Gomes Ribeiro', 'M'], ['Ivone Cardoso Prado', 'F'], ['Osvaldo Pimentel Rocha', 'M'],
  ['Odete Martins Barreto', 'F'], ['Geraldo Magela Ferraz', 'M'], ['Neusa Aparecida Pinheiro', 'F'], ['João Batista Almeida', 'M'],
  ['Helena Cristina Vasconcelos', 'F'], ['Altair Nascimento Cruz', 'M'], ['Zilda Fonseca Nogueira', 'F'], ['Waldemar Siqueira Neto', 'M'],
  ['Lourdes Teixeira Campos', 'F'], ['Raimundo Nonato Barros', 'M'], ['Benedita Ramos Siqueira', 'F'], ['Francisco de Assis Moura', 'M'],
  ['Rita de Cássia Azevedo', 'F'], ['Luiz Gonzaga Teles', 'M'], ['Conceição Marques Duarte', 'F'], ['Horácio Medeiros Sá', 'M'],
  ['Dirce Oliveira Machado', 'F'], ['Expedito Ferreira Lima', 'M'], ['Eunice Guimarães Lopes', 'F'], ['Natanael Brito Cunha', 'M'],
  ['Alzira Pereira Quintana', 'F'], ['Ademar Vilela Santos', 'M'], ['Marlene Costa Brandão', 'F'], ['Pedro Paulo Machado', 'M'],
  ['Nair Santana Figueiredo', 'F'], ['Eduardo Tavares Lins', 'M'], ['Olga Bittencourt Reis', 'F'], ['Álvaro Henrique Dutra', 'M'],
  ['Yolanda Cavalcanti', 'F'], ['Domingos Salles Pinto', 'M'], ['Sebastiana Lima Torres', 'F'], ['Joaquim Fagundes Reis', 'M'],
  ['Antonieta Viana Mello', 'F'], ['Valdir Mendonça Ayres', 'M'], ['Irene Bastos Carvalho', 'F'], ['Rubens Castilho Prata', 'M'],
  ['Lídia Moraes Andrade', 'F'], ['Cecília Freitas Rangel', 'F'], ['Judith Salgado Peixoto', 'F'], ['Carmem Lúcia Dantas', 'F'],
  ['Maria das Dores Silva', 'F'],
]

const FAMILY_FIRST = ['Renato', 'Cláudia', 'Fábio', 'Sandra', 'Marcelo', 'Adriana', 'Rodrigo', 'Simone', 'Leandro', 'Patrícia', 'Gustavo', 'Vera']
const WINGS = ['Ala Ipê', 'Ala Jacarandá', 'Ala Girassol']

const particles = new Set(['da', 'de', 'do', 'das', 'dos', 'D’Arc'])
const surnameOf = (name: string) => {
  const p = name.split(' ')
  return p[p.length - 1]
}

function buildPatient(raw: [string, 'F' | 'M'], i: number): Patient {
  const [name, sex] = raw
  const first = name.split(' ')[0]
  const treatment = `${sex === 'F' ? 'Dona' : 'Seu'} ${first}`
  const year = 1930 + ((i * 7) % 27)
  const month = (i * 5) % 12
  const day = 1 + ((i * 11) % 27)
  const birthDate = new Date(year, month, day).toISOString()
  const adm = new Date(2016 + (i % 10), (i * 3) % 12, 1 + ((i * 7) % 26))
  if (i >= 47) adm.setFullYear(2026, 8 - (i - 47), 5 + (i - 47))
  const wingIdx = Math.floor(i / 18)
  const j = i % 18
  const room = String((wingIdx + 1) * 100 + Math.floor(j / 2) + 1)
  const bed = j % 2 ? 'B' : 'A'

  let status: PatientStatus = 'estavel'
  if (i % 11 === 3) status = 'observacao'
  if (i % 17 === 5) status = 'cuidado_especial'
  if (i === 9) status = 'hospital'

  const tags: PatientTag[] = []
  if (i % 4 === 1) tags.push('diabetes')
  if (i % 3 !== 0) tags.push('hipertensao')
  if (i >= 47) tags.push('novo_morador')
  if (i % 13 === 7) tags.push('sem_registro_recente')

  const alerts: PatientAlert[] = []
  if (i % 6 === 0) alerts.push({ id: 'al', label: 'Alergia registrada: dipirona', kind: 'alergia', detail: 'Informação cadastrada pela instituição. Confirme na ficha original.' })
  if (i % 3 === 1) alerts.push({ id: 'mo', label: 'Risco de queda: acompanhar deambulação', kind: 'mobilidade' })
  if (i % 5 === 2) alerts.push({ id: 'ali', label: 'Dieta pastosa conforme nutrição', kind: 'alimentacao' })
  if (i % 7 === 4) alerts.push({ id: 'co', label: 'Prefere ser chamado(a) pelo primeiro nome', kind: 'comportamento' })
  if (i % 9 === 2) alerts.push({ id: 'ou', label: 'Usa óculos e aparelho auditivo', kind: 'outro' })

  const surname = surnameOf(name)
  const fam1 = FAMILY_FIRST[i % FAMILY_FIRST.length]
  const contacts: Contact[] = [
    { name: `${fam1} ${particles.has(surname) ? '' : surname}`.trim(), relation: sex === 'F' ? (i % 2 ? 'Filho' : 'Filha') : i % 2 ? 'Filha' : 'Filho', phone: `(11) 9${String(4000 + ((i * 137) % 5999)).padStart(4, '0')}-${String(1000 + ((i * 251) % 8999))}`, primary: true },
  ]
  if (i % 3 !== 2) contacts.push({ name: FAMILY_FIRST[(i + 5) % FAMILY_FIRST.length] + ' ' + surname, relation: i % 2 ? 'Sobrinha' : 'Neto', phone: `(11) 9${String(5000 + ((i * 97) % 4999)).padStart(4, '0')}-${String(2000 + ((i * 173) % 7999))}` })

  const device = i % 3 === 1 ? 'Andador' : i % 8 === 4 ? 'Cadeira de rodas' : i % 5 === 0 ? 'Bengala' : 'Sem dispositivo de apoio'
  const careData: CareDataGroup[] = [
    {
      id: 'identificacao',
      title: 'Identificação assistencial',
      fields: [
        { label: 'Data de acolhimento', value: adm.toLocaleDateString('pt-BR') },
        { label: 'Procedência', value: i % 2 ? 'Residência familiar' : 'Outra instituição' },
        { label: 'Estado civil', value: sex === 'F' ? (i % 3 ? 'Viúva' : 'Casada') : i % 3 ? 'Viúvo' : 'Casado' },
        { label: 'Responsável legal', value: contacts[0].name },
      ],
    },
    {
      id: 'mobilidade',
      title: 'Mobilidade e autonomia',
      fields: [
        { label: 'Deambulação', value: device === 'Cadeira de rodas' ? 'Locomove-se em cadeira de rodas' : 'Deambula com supervisão' },
        { label: 'Dispositivo de apoio', value: device },
        { label: 'Banho', value: i % 4 === 0 ? 'Autônomo(a), com supervisão' : 'Com auxílio da equipe' },
        { label: 'Transferências', value: device === 'Cadeira de rodas' ? 'Auxílio de duas pessoas' : 'Auxílio de uma pessoa' },
      ],
    },
    {
      id: 'alimentacao',
      title: 'Alimentação e hidratação',
      fields: [
        { label: 'Tipo de dieta', value: i % 5 === 2 ? 'Pastosa (conforme nutrição)' : 'Geral (conforme nutrição)' },
        { label: 'Aceitação habitual', value: i % 6 === 3 ? 'Parcial, estimular' : 'Boa' },
        { label: 'Preferências', value: ['Café com leite', 'Frutas picadas', 'Sopa no jantar', 'Chá de camomila'][i % 4] },
        { label: 'Restrições informadas', value: i % 6 === 0 ? 'Ver alertas do cadastro' : 'Nenhuma informada' },
      ],
    },
    {
      id: 'rotina',
      title: 'Rotina, comunicação e preferências',
      fields: [
        { label: 'Sono', value: i % 4 === 2 ? 'Costuma acordar durante a madrugada' : 'Dorme bem, acorda por volta das 6h' },
        { label: 'Comunicação', value: i % 9 === 2 ? 'Fala pausada, usa aparelho auditivo' : 'Comunica-se bem' },
        { label: 'Atividades preferidas', value: ['Roda de música', 'Jardinagem', 'Bingo', 'Leitura', 'Missa na capela'][i % 5] },
        { label: 'Observações da equipe', value: 'Campo configurável pela instituição.' },
      ],
    },
  ]

  return {
    id: `p${String(i + 1).padStart(2, '0')}`,
    code: `LIV-${String(100 + i * 3 + (i % 4)).padStart(4, '0')}`,
    name,
    treatment,
    sex,
    birthDate,
    admissionDate: adm.toISOString(),
    wing: WINGS[wingIdx],
    room,
    bed,
    status,
    alerts,
    contacts,
    careData,
    tags,
  }
}

/** Maria das Dores Silva (82 anos, Quarto 12 – Leito A) é o caso de exemplo da aba Atendimentos. */
export const DEMO_ATEND_PATIENT = 'p53'
export const PATIENTS: Patient[] = RAW.map(buildPatient).map((p) =>
  p.id === DEMO_ATEND_PATIENT
    ? { ...p, birthDate: new Date(1944, 2, 14).toISOString(), admissionDate: new Date(2023, 4, 8).toISOString(), wing: 'Ala Ipê', room: '12', bed: 'A', status: 'estavel', tags: p.tags.filter((t) => t !== 'novo_morador') }
    : p,
)
export const getPatient = (id?: string) => PATIENTS.find((p) => p.id === id)

export const STATUS_LABEL: Record<PatientStatus, string> = {
  estavel: 'Rotina estável',
  observacao: 'Em observação',
  cuidado_especial: 'Cuidado especial',
  hospital: 'Em internação hospitalar',
}
export const WING_LIST = WINGS
