import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assumeEmergency, createEmergency, forwardEmergency, registerEmergencyEvent, resolveEmergency, toEmergency, toEmergencyEvent, type CreateEmergencyInput } from './emergencies'

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  })
}

const fetchMock = vi.fn<typeof fetch>()

describe('emergency service', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('creates an emergency with the documented fields and maps the response', async () => {
    const body: CreateEmergencyInput = {
      patientId: 'p10',
      type: 'queda',
      severity: 'alta',
      location: 'Refeitório',
      description: 'Idoso caiu próximo às mesas e relata dor no braço.',
    }
    fetchMock.mockResolvedValue(jsonResponse({
      id: 'emg-123',
      ...body,
      status: 'aberta',
      triggeredAt: '2026-12-11T20:10:00.000Z',
      triggeredBy: { id: 's09', name: 'Aline Barros' },
      events: [],
    }))

    const result = await createEmergency(body, { triggeredAt: 'fallback-time', triggeredBy: 'Fallback User' })

    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/emergencias$/)
    expect(request?.method).toBe('POST')
    expect(JSON.parse(String(request?.body))).toEqual(body)
    expect(result).toMatchObject({
      id: 'emg-123',
      patientId: 'p10',
      status: 'aberta',
      openedAt: '2026-12-11T20:10:00.000Z',
      openedBy: 'Aline Barros',
    })
  })

  it('allows opening an emergency without a patient association', async () => {
    const body: CreateEmergencyInput = {
      type: 'mal_estar',
      severity: 'moderada',
      location: 'Refeitório',
      description: 'Pessoa apresentou mal-estar durante o almoço.',
    }
    fetchMock.mockResolvedValue(jsonResponse({
      id: 'emg-124',
      ...body,
      status: 'aberta',
      triggeredAt: '2026-12-11T20:10:00.000Z',
    }))

    const result = await createEmergency(body, { triggeredAt: 'fallback-time', triggeredBy: 'Aline Barros' })

    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual(body)
    expect(result.patientId).toBe('')
  })

  it('posts selected emergency events to the event route', async () => {
    const body = { type: 'samu' as const, description: 'SAMU (192) acionado.' }
    fetchMock.mockResolvedValue(jsonResponse({ id: 'evt-1', ...body }))

    await registerEmergencyEvent('emg/123', body)

    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/emergencias\/emg%2F123\/eventos$/)
    expect(request?.method).toBe('POST')
    expect(JSON.parse(String(request?.body))).toEqual(body)
  })

  it('assumes an emergency with a bodyless PATCH', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}))

    await assumeEmergency('emg-123')

    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/emergencias\/emg-123\/assumir$/)
    expect(request?.method).toBe('PATCH')
    expect(request?.body).toBeUndefined()
  })

  it('forwards an emergency with the documented fields', async () => {
    const body = { destination: 'Hospital Central', description: 'Encaminhado para avaliação.' }
    fetchMock.mockResolvedValue(jsonResponse({}))

    await forwardEmergency('emg-123', body)

    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/emergencias\/emg-123\/encaminhar$/)
    expect(request?.method).toBe('PATCH')
    expect(JSON.parse(String(request?.body))).toEqual(body)
  })

  it('resolves an emergency with the documented fields', async () => {
    const body = { outcome: 'Estabilizado', closureSummary: 'Avaliado e liberado pela equipe médica.' }
    fetchMock.mockResolvedValue(jsonResponse({}))

    await resolveEmergency('emg-123', body)

    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/emergencias\/emg-123\/resolver$/)
    expect(request?.method).toBe('PATCH')
    expect(JSON.parse(String(request?.body))).toEqual(body)
  })

  it('maps API patient, outcome, and event author details for display', () => {
    const emergency = toEmergency({
      id: 'emg-125',
      patient: { id: 'patient-10', name: 'Maria Souza' },
      type: 'queda',
      severity: 'alta',
      location: 'Refeitório',
      description: 'Queda próxima às mesas.',
      status: 'resolvida',
      outcome: 'Estabilizado',
    })
    const event = toEmergencyEvent({
      id: 'evt-2',
      type: 'samu',
      description: 'SAMU acionado.',
      occurredAt: '2026-12-11T20:10:00.000Z',
      author: { name: 'Aline Barros' },
    })

    expect(emergency).toMatchObject({ patientId: 'patient-10', patientName: 'Maria Souza', outcome: 'estabilizado' })
    expect(event).toMatchObject({ at: '2026-12-11T20:10:00.000Z', by: 'Aline Barros', kind: 'samu' })
  })

  it('formats timeline metadata instead of exposing raw JSON and status keys', () => {
    const forwarded = toEmergencyEvent({
      id: 'evt-forward',
      type: 'encaminhar',
      description: 'Encaminhado em paz',
      metadata: { destination: 'Hospital Castelo de Lisboa' },
    })
    const assumed = toEmergencyEvent({
      id: 'evt-assume',
      type: 'assumir',
      description: 'Atendimento assumido.',
      metadata: { statusNovo: 'em_atendimento', statusAnterior: 'aberta' },
    })
    const opened = toEmergencyEvent({
      id: 'evt-open',
      type: 'acionamento',
      description: 'Ocorreu uma queda',
      metadata: { location: 'Sala 2', severity: 'moderada' },
    })

    expect(forwarded.text).toBe('Encaminhado em paz. Destino: Hospital Castelo de Lisboa.')
    expect(assumed.text).toBe('Atendimento assumido.')
    expect(opened.text).toBe('Ocorreu uma queda. Local: Sala 2 · Gravidade: Moderada.')
  })
})
