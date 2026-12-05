import { describe, expect, it } from 'vitest'
import { displayInstant, institutionInstant, institutionLocal } from './institution-time'

describe('fuso institucional', () => {
  it('mantém a hora civil da instituição com navegador em outro fuso', () => {
    const appointment = '2030-03-12T17:00:00.000Z'
    expect(institutionLocal(appointment, 'Asia/Tokyo')).toBe('2030-03-13T02:00')
    expect(institutionLocal(appointment)).toBe('2030-03-12T14:00')
    expect(displayInstant(appointment)).toContain('14:00')
    expect(institutionInstant('2030-03-12T14:00')).toBe(appointment)
  })

  it('rejeita horário inexistente em uma transição de fuso', () => {
    expect(() => institutionInstant('2026-03-08T02:30', 'America/New_York')).toThrow('não existe')
  })
})
