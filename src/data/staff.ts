import type { Staff } from '@/lib/types'

/** Equipe demonstrativa. Em produção: GET /api/profissionais */
const STAFF_SEED: Staff[] = [
  { id: 's01', name: 'Marta Oliveira Lima', roleLabel: 'Administradora', sector: 'Administração', profile: 'admin', profiles: ['admin'], email: 'marta.lima@lardoirmaovelho.example', demo: true },
  { id: 's02', name: 'Ricardo Almeida Teixeira', roleLabel: 'Gestor assistencial', sector: 'Coordenação assistencial', profile: 'gestor', profiles: ['gestor', 'enfermagem'], email: 'ricardo.teixeira@lardoirmaovelho.example', demo: true },
  { id: 's03', name: 'Carla Beatriz Nunes', roleLabel: 'Enfermeira responsável técnica', sector: 'Enfermagem', profile: 'enfermagem', profiles: ['enfermagem'], council: 'COREN-SP 000.123 (fictício)', email: 'carla.nunes@lardoirmaovelho.example', demo: true },
  { id: 's04', name: 'Joana Paiva Rocha', roleLabel: 'Técnica de enfermagem', sector: 'Enfermagem', profile: 'tecnico', profiles: ['tecnico'], council: 'COREN-SP 000.456 (fictício)', email: 'joana.rocha@lardoirmaovelho.example', demo: true },
  { id: 's05', name: 'Dr. Paulo Ferraz Neto', roleLabel: 'Médico geriatra', sector: 'Atendimento médico', profile: 'medico', profiles: ['medico'], council: 'CRM-SP 000.789 (fictício)', email: 'paulo.ferraz@lardoirmaovelho.example', demo: true },
  { id: 's06', name: 'Renata Gouveia', roleLabel: 'Fisioterapeuta', sector: 'Fisioterapia', profile: 'fisioterapia', profiles: ['fisioterapia'], council: 'CREFITO-3 000.321 (fictício)', email: 'renata.gouveia@lardoirmaovelho.example', demo: true },
  { id: 's07', name: 'Dra. Luciana Prado', roleLabel: 'Cirurgiã-dentista', sector: 'Odontologia', profile: 'odontologia', profiles: ['odontologia'], council: 'CRO-SP 000.654 (fictício)', email: 'luciana.prado@lardoirmaovelho.example', demo: true },
  { id: 's08', name: 'Tiago Menezes', roleLabel: 'Farmacêutico', sector: 'Farmácia', profile: 'farmacia', profiles: ['farmacia'], council: 'CRF-SP 000.987 (fictício)', email: 'tiago.menezes@lardoirmaovelho.example', demo: true },
  { id: 's09', name: 'Aline Barros', roleLabel: 'Recepcionista', sector: 'Recepção', profile: 'recepcao', profiles: ['recepcao'], email: 'aline.barros@lardoirmaovelho.example', demo: true },
  { id: 's10', name: 'Sérgio Camargo', roleLabel: 'Responsável pelo almoxarifado', sector: 'Estoque', profile: 'estoque', profiles: ['estoque'], email: 'sergio.camargo@lardoirmaovelho.example', demo: true },
  { id: 's11', name: 'Helena Duarte', roleLabel: 'Voluntária', sector: 'Voluntariado', profile: 'voluntario', profiles: ['voluntario'], email: 'helena.duarte@lardoirmaovelho.example', demo: true },
  { id: 's12', name: 'Marcos Vinícius Teles', roleLabel: 'Enfermeiro', sector: 'Enfermagem', profile: 'enfermagem', profiles: ['enfermagem'], council: 'COREN-SP 000.234 (fictício)', email: 'marcos.teles@lardoirmaovelho.example', demo: false },
  { id: 's13', name: 'Patrícia Souza Lacerda', roleLabel: 'Técnica de enfermagem', sector: 'Enfermagem', profile: 'tecnico', profiles: ['tecnico'], council: 'COREN-SP 000.567 (fictício)', email: 'patricia.lacerda@lardoirmaovelho.example', demo: false },
  { id: 's14', name: 'Rosângela Pires', roleLabel: 'Técnica de enfermagem', sector: 'Enfermagem', profile: 'tecnico', profiles: ['tecnico'], council: 'COREN-SP 000.678 (fictício)', email: 'rosangela.pires@lardoirmaovelho.example', demo: false },
  { id: 's15', name: 'Eliane Santos', roleLabel: 'Cuidadora de idosos', sector: 'Cuidados diários', profile: 'tecnico', profiles: ['tecnico'], email: 'eliane.santos@lardoirmaovelho.example', demo: false },
  { id: 's16', name: 'Dra. Beatriz Camargo', roleLabel: 'Psicóloga', sector: 'Psicologia', profile: 'medico', profiles: ['medico'], council: 'CRP-06 000.111 (fictício)', email: 'beatriz.camargo@lardoirmaovelho.example', demo: false },
  { id: 's17', name: 'Fernanda Lopes', roleLabel: 'Nutricionista', sector: 'Nutrição', profile: 'medico', profiles: ['medico'], council: 'CRN-3 000.222 (fictício)', email: 'fernanda.lopes@lardoirmaovelho.example', demo: false },
]

export const STAFF: Staff[] = STAFF_SEED
export const getStaff = (id: string) => STAFF.find((s) => s.id === id)
export const staffName = (id: string) => getStaff(id)?.name ?? 'Profissional não identificado'
/** Profissionais que registram no prontuário (enfermagem e cuidados) */
export const NURSING_STAFF = STAFF.filter((s) => s.profiles.some((p) => p === 'enfermagem' || p === 'tecnico'))
export const ASSISTENTIAL_STAFF = STAFF.filter((s) => s.profiles.some((p) => ['enfermagem', 'tecnico', 'medico', 'fisioterapia', 'gestor'].includes(p)))
