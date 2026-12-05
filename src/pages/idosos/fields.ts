import { field } from '@/components/ui/api-form'

export const personField = field('idosoId', 'Idoso', { source: '/idosos', searchable: true, permissions: ['modulo.idosos', 'prontuario.view'], query: { active: true }, required: true })
