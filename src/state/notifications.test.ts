import { describe, expect, it } from 'vitest'
import { notificationPath } from './notifications'

describe('notifica??es', () => {
  it('direciona notificações do Grupo 3 às rotas do frontend', () => {
    expect(notificationPath('/agenda/agendamentos/a1')).toBe('/agenda/a1')
    expect(notificationPath('/tarefas/t1')).toBe('/equipe/tarefas/t1')
    expect(notificationPath('/odontologia/pendencias?ciclo=2030-1')).toBe('/medicina/odontologia?ciclo=2030-1')
    expect(notificationPath('//externo.example')).toBe('/')
  })
})
