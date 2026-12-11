import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cancelVisit, checkInVisit, checkOutVisit, createVisit, markVisitNoShow, rescheduleVisit, toVisitHistoryItem, type ApiVisit, type ApiVisitHistoryEvent, type CreateVisitInput } from './visits'

function jsonResponse(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  })
}

const fetchMock = vi.fn<typeof fetch>()

describe('createVisit', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each([
    ['agendada', 'agendada'],
    ['avulsa', 'presente'],
  ] as const)('posts a %s visit with the API contract', async (visitType, status) => {
    const body: CreateVisitInput = {
      patientId: 'p01',
      visitorName: 'João da Silva',
      relation: 'Filho(a)',
      visitType,
      visitStartAt: '2026-12-11T17:00:00.000Z',
      visitEndAt: '2026-12-11T18:00:00.000Z',
      companions: 1,
      notes: 'Visita de teste',
    }
    fetchMock.mockResolvedValue(
      jsonResponse({
        id: 'visit-1',
        ...body,
        patient: { id: 'p01', name: 'Maria da Silva' },
        status,
        document: null,
        phone: null,
        checkInAt: visitType === 'avulsa' ? '2026-12-11T17:00:00.000Z' : null,
        checkOutAt: null,
        cancelReason: null,
      }),
    )

    const result = await createVisit(body)

    const [url, request] = fetchMock.mock.calls[0] ?? []
    expect(String(url)).toMatch(/\/api\/visitas$/)
    expect(request?.method).toBe('POST')
    expect(JSON.parse(String(request?.body))).toEqual(body)
    expect(result.id).toBe('visit-1')
    expect(result.visitType).toBe(visitType)
    expect(result.status).toBe(status)
  })
})

describe('toVisitHistoryItem', () => {
  it('maps API audit events into the visit timeline shape', () => {
    const event: ApiVisitHistoryEvent = {
      id: 'evt-123',
      visitId: 'vis-456',
      actorId: 's09',
      action: 'checked_in',
      details: { statusAnterior: 'agendada', statusNovo: 'presente' },
      createdAt: '2026-12-11T19:20:00.000Z',
      actor: { id: 's09', name: 'Aline Barros' },
    }

    expect(toVisitHistoryItem(event)).toEqual({
      id: 'evt-123',
      at: '2026-12-11T19:20:00.000Z',
      by: 'Aline Barros',
      text: 'Entrada registrada. Situação alterada de Agendada para Na instituição.',
    })
  })

  describe('visit action endpoints', () => {
    beforeEach(() => {
      vi.stubGlobal('fetch', fetchMock)
      fetchMock.mockReset()
      fetchMock.mockResolvedValue(jsonResponse({
        id: 'visit-1',
        patientId: 'p01',
        visitorName: 'João da Silva',
        relation: 'Filho(a)',
        document: null,
        phone: null,
        companions: 0,
        visitType: 'agendada',
        status: 'agendada',
        visitStartAt: '2026-12-11T17:00:00.000Z',
        visitEndAt: '2026-12-11T18:00:00.000Z',
        checkInAt: null,
        checkOutAt: null,
        notes: null,
        cancelReason: null,
      } satisfies ApiVisit))
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    async function expectPatch(path: string, body?: unknown) {
      const [url, request] = fetchMock.mock.calls[0] ?? []
      expect(String(url)).toMatch(new RegExp(`/api/visitas/visit-1/${path}$`))
      expect(request?.method).toBe('PATCH')
      if (body === undefined) expect(request?.body).toBeUndefined()
      else expect(JSON.parse(String(request?.body))).toEqual(body)
    }

    it('sends entry and exit without request bodies', async () => {
      await checkInVisit('visit-1')
      await expectPatch('check-in')

      fetchMock.mockClear()
      await checkOutVisit('visit-1')
      await expectPatch('check-out')
    })

    it('sends the documented reschedule and reason payloads', async () => {
      const schedule = { visitStartAt: '2026-12-12T17:00:00.000Z', visitEndAt: '2026-12-12T18:00:00.000Z' }
      await rescheduleVisit('visit-1', schedule)
      await expectPatch('reschedule', schedule)

      fetchMock.mockClear()
      await markVisitNoShow('visit-1', 'Visitante ausente')
      await expectPatch('no-show', { reason: 'Visitante ausente' })

      fetchMock.mockClear()
      await cancelVisit('visit-1', 'Visita cancelada pela família')
      await expectPatch('cancel', { reason: 'Visita cancelada pela família' })
    })
  })

  it('uses natural Portuguese for absence reasons and scheduled visits', () => {
    const base: ApiVisitHistoryEvent = {
      id: 'evt-124',
      visitId: 'vis-456',
      actorId: 's09',
      action: 'no_show',
      details: {
        reason: 'Esteve ausente',
        statusNovo: 'nao_compareceu',
        statusAnterior: 'agendada',
      },
      createdAt: '2026-12-11T19:20:00.000Z',
      actor: { id: 's09', name: 'Aline Barros' },
    }

    expect(toVisitHistoryItem(base).text).toBe('Visitante não compareceu. Situação alterada de Agendada para Não compareceu. Motivo: Esteve ausente.')
    expect(toVisitHistoryItem({
      ...base,
      action: 'scheduled',
      details: { visitType: 'agendada', statusNovo: 'agendada' },
    }).text).toBe('Visita agendada.')
  })
})
