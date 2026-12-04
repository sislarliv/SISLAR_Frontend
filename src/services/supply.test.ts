// Runtime validation coverage for temperature alert loading and permission fallback.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadTemperatura } from './supply'

const equipment = {
  id: 'equipment-1',
  name: 'Geladeira de teste',
  location: 'Farmácia',
  kind: 'geladeira',
  content: null,
  minTemp: 2,
  maxTemp: 8,
  active: true,
  lastValue: 5,
  sensors: [],
}

const detail = {
  ...equipment,
  readings: [],
  alerts: [
    {
      id: 'alert-1',
      situacao: 'reconhecida',
      motivoReconhecimento: 'Conferida',
      motivoResolucao: null,
      medidoEm: '2026-12-04T10:00:00.000Z',
      temperaturaC: 9,
    },
  ],
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const fetchMock = vi.fn<typeof fetch>()

function mockTemperatureRequests(alertResponse: Response) {
  const responses = [
    jsonResponse({ data: [equipment] }),
    jsonResponse(detail),
    alertResponse,
  ]
  fetchMock.mockImplementation(async () => {
    const response = responses.shift()
    if (!response) throw new Error('Unexpected extra API request')
    return response
  })
}

describe('loadTemperatura alert requests', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses the alert list returned by the API', async () => {
    mockTemperatureRequests(
      jsonResponse({
        data: [
          {
            id: 'alert-1',
            situacao: 'aberta',
            equipamentoId: 'equipment-1',
            medidoEm: '2026-12-04T10:00:00.000Z',
            temperaturaC: 9,
            limiteMinimoC: 2,
            limiteMaximoC: 8,
          },
        ],
      }),
    )

    const result = await loadTemperatura()

    expect(result.tempAlerts).toHaveLength(1)
    expect(result.tempAlerts[0]?.status).toBe('aberto')
  })

  it('falls back to equipment alerts only when the list is forbidden', async () => {
    mockTemperatureRequests(
      jsonResponse({ error: { message: 'Forbidden' } }, 403),
    )

    const result = await loadTemperatura()

    expect(result.tempAlerts).toHaveLength(1)
    expect(result.tempAlerts[0]?.status).toBe('reconhecido')
    expect(result.tempAlerts[0]?.maxC).toBe(8)
  })

  it('surfaces server errors instead of treating them as missing permissions', async () => {
    mockTemperatureRequests(
      jsonResponse({ error: { message: 'Internal server error' } }, 500),
    )

    await expect(loadTemperatura()).rejects.toMatchObject({ status: 500 })
  })
})
