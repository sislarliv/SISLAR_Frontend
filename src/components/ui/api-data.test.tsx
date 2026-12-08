import { renderToStaticMarkup } from 'react-dom/server'
import { describe,expect,it } from 'vitest'
import { ApiError } from '@/lib/api'
import { Failure,Value } from './api-data'

describe('respostas e navegação', () => {
  it('exibe os detalhes de um conflito sem divulgar identificadores internos', () => {
    const html = renderToStaticMarkup(<Failure error={new ApiError(409, 'Horário ocupado', {
      conflitos: [{ agendamentoId: 'id-interno', inicio: '2030-03-12T17:00:00.000Z', profissional: { nome: 'Profissional de teste' } }],
    })} />)
    expect(html).toContain('Horário ocupado')
    expect(html).toContain('Profissional de teste')
    expect(html).not.toContain('id-interno')
  })

  it('mostra a mensagem de validação do campo e omite texto clínico nulo', () => {
    expect(renderToStaticMarkup(<Failure error={new ApiError(422, 'Dados inválidos', [{ path: 'local', message: 'Informe o local.' }])} />)).toContain('Informe o local.')
    expect(renderToStaticMarkup(<Value value={{ observacoes: null, status: 'agendado' }} />)).not.toContain('Observações')
  })
})
