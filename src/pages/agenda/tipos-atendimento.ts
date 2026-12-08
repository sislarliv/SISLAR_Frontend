import type { ApiRecord } from '@/lib/types'
import { field, numberField, selectField, checkField, textField } from '@/components/ui/api-form'
import { categories } from './shared'

export const typeFields = [field('nome', 'Nome', { required: true }), selectField('categoria', 'Categoria', categories, true), textField('descricao', 'Descrição'), numberField('duracaoPadraoMin', 'Duração padrão (min)', 5, 720, true), numberField('toleranciaRealizacaoMin', 'Tolerância de realização (min)', 0, 1440, true), checkField('exigeMotivoCancelamento', 'Exigir motivo ao cancelar'), checkField('exigeMotivoReagendamento', 'Exigir motivo ao reagendar'), checkField('permiteSobreposicao', 'Permitir sobreposição'), field('lembretes', 'Antecedências em minutos, separadas por vírgula (vazio usa o padrão, 0 desativa)')]

export const typeBody = ({ lembretes, ...body }: ApiRecord) => ({ ...body, antecedenciasLembreteMin: lembretes === '0' ? [] : lembretes ? String(lembretes).split(',').map((value) => Number(value.trim())) : null })
