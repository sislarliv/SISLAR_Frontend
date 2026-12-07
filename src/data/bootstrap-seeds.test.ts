import { describe, expect, it, vi } from 'vitest'

describe('startup data seeds', () => {
  it('does not require a patient directory during application import', async () => {
    vi.resetModules()

    const { SEED_VISITS } = await import('./visits')
    const { SEED_EMERGENCIES } = await import('./emergencies')

    expect(SEED_VISITS).toEqual([])
    expect(SEED_EMERGENCIES).toEqual([])
  })

  it('does not create visits when API patients have no contacts', async () => {
    vi.resetModules()
    const { setPatientDirectory } = await import('./patients')
    setPatientDirectory([
      {
        id: 'patient-1',
        code: 'LIV-0001',
        name: 'Paciente de teste',
        treatment: 'Paciente de teste',
        sex: 'F',
        birthDate: '1940-01-01',
        admissionDate: '2020-01-01',
        wing: 'A',
        room: '1',
        bed: '1',
        status: 'estavel',
        alerts: [],
        contacts: [],
        careData: [],
        tags: [],
      },
    ])

    const { SEED_VISITS } = await import('./visits')

    expect(SEED_VISITS).toEqual([])
  })
})
