import { useMemo } from 'react'
import { useStoreRaw, useSupplyRefresh } from './store'
import { errorMessage } from '@/lib/api'
import { fefoLots, itemLabel, lotExpiry, sumQty } from '@/lib/supply'
import { staffName } from '@/data/staff'
import { supplyApi } from '@/services/supply'
import { uid } from '@/lib/format'
import type { AdminStatus, Equipment, ImportLog, Inventory, InventoryLine, MovementType, Prescription, PurchaseRequest, Sensor, StockItem, StockLocation, TempReading } from '@/lib/supply-types'

/**
 * Ações dos módulos de farmácia, estoque e temperatura — todas gravam na API real e,
 * depois de gravar, recarregam o módulo para a tela mostrar o que está no servidor.
 * As validações aqui são só de preenchimento; as regras de negócio (saldo, lote vencido,
 * faixa de temperatura, imutabilidade) são aplicadas pela API.
 */
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }
const fail = (error: string) => ({ ok: false as const, error })
/** Funcionalidades que ainda não têm rota na API */
export const NOT_IN_API = 'Esta ação ainda não existe na API do SISLAR.'
/** Texto curto para botões bloqueados por falta de rota na API */
export const API_GAP = 'Ainda não disponível na API do SISLAR'

async function attempt<T extends object>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, ...(await fn()) }
  } catch (e) {
    return fail(errorMessage(e))
  }
}
const today = () => new Date().toISOString().slice(0, 10)

export function useSupply() {
  const { data, setData } = useStoreRaw()
  const refresh = useSupplyRefresh()

  return useMemo(() => {
    const itemOf = (id: string) => data.stockItems.find((i) => i.id === id)
    const checkerNote = (checkerId?: string, note?: string) => [checkerId ? `Conferido por ${staffName(checkerId)}` : '', note?.trim() ?? ''].filter(Boolean).join(' · ') || undefined

    return {
      /* ---------- Itens ---------- */
      saveItem: async (input: Omit<StockItem, 'id' | 'active' | 'lots'> & { id?: string }): Promise<Result<{ id: string }>> => {
        if (input.name.trim().length < 2) return fail('Informe o nome do item.')
        if (!(input.minQty >= 0)) return fail('O estoque mínimo deve ser zero ou maior.')
        if (input.id) return fail(`${NOT_IN_API} (edição de item cadastrado)`)
        return attempt(async () => {
          const r =
            input.kind === 'medicamento'
              ? await supplyApi.createMedicine({
                  name: input.name.trim(),
                  activeIngredient: (input.activeIngredient ?? input.name).trim(),
                  form: (input.form ?? '').trim(),
                  strength: (input.strength ?? '').trim(),
                  unit: input.unit,
                  minQty: input.minQty,
                  location: input.location,
                  coldChain: !!input.coldChain,
                  controlled: !!input.controlled,
                })
              : await supplyApi.createItem({ name: input.name.trim(), category: input.kind, unit: input.unit, minQty: input.minQty, location: input.location })
          await refresh('estoque', 'farmacia')
          return { id: r.id }
        })
      },
      setItemActive: async (_id: string, _active: boolean): Promise<Result> => fail(`${NOT_IN_API} (ativar/inativar item)`),

      /* ---------- Movimentações ---------- */
      registerMovement: async (p: { itemId: string; type: MovementType; qty: number; lotId?: string; newLot?: { code: string; expiry: string; supplier?: string }; reason: string; document?: string; patientId?: string; note?: string; byId: string; checkerId?: string; direction?: 'mais' | 'menos' }): Promise<Result> => {
        const item = itemOf(p.itemId)
        if (!item) return fail('Selecione o item.')
        if (!Number.isInteger(p.qty) || p.qty <= 0) return fail('Informe uma quantidade inteira maior que zero.')
        if (p.reason.trim().length < 3) return fail('Informe o motivo da movimentação (mín. 3 caracteres).')
        if (p.type !== 'entrada' && item.controlled && (!p.checkerId || p.checkerId === p.byId)) return fail('Medicamento controlado exige conferência de um segundo profissional.')
        const reason = [p.reason.trim(), p.document ? `Doc. ${p.document}` : '', checkerNote(p.checkerId) ?? ''].filter(Boolean).join(' · ').slice(0, 200)
        return attempt(async () => {
          if (p.type === 'entrada' && !p.lotId) {
            const nl = p.newLot
            if (!nl || !nl.code.trim()) throw new Error('Informe o lote da entrada.')
            if (nl.expiry && lotExpiry({ expiry: nl.expiry }) === 'vencido') throw new Error('Não é possível dar entrada em lote já vencido.')
            const existing = item.lots.find((l) => l.code.toLowerCase() === nl.code.trim().toLowerCase())
            if (existing) await supplyApi.move({ loteId: existing.id, type: 'entrada', qty: p.qty, reason })
            else if (item.kind === 'medicamento') await supplyApi.addMedicineLot(item.id, { code: nl.code.trim(), expiry: nl.expiry || null, qty: p.qty, supplier: (nl.supplier ?? '').trim() || 'Não informado' })
            else throw new Error(`${NOT_IN_API} (novo lote para item que não é medicamento — use um lote existente)`)
          } else if (p.type === 'ajuste') {
            const lot = item.lots.find((l) => l.id === p.lotId)
            if (!lot) throw new Error('Selecione o lote.')
            const counted = p.direction === 'mais' ? lot.qty + p.qty : lot.qty - p.qty
            if (counted < 0) throw new Error(`Saldo insuficiente no lote ${lot.code}: ${lot.qty} ${item.unit}(s).`)
            // A API faz ajuste por inventário: a contagem informada gera a movimentação de ajuste.
            await supplyApi.inventory({ titulo: `Ajuste: ${p.reason.trim()}`.slice(0, 160), lines: [{ loteId: lot.id, quantidadeContada: counted, justificativa: (p.note ?? p.reason).trim().slice(0, 500) }] })
          } else {
            if (!p.lotId) throw new Error('Selecione o lote.')
            await supplyApi.move({ loteId: p.lotId, type: p.type, qty: p.qty, reason })
          }
          await refresh('estoque', 'farmacia')
          return {}
        })
      },

      /* ---------- Dispensação (E04) ---------- */
      dispense: async (p: { patientId: string; itemId: string; qty: number; prescriptionId?: string; byId: string; checkerId?: string; note?: string }): Promise<Result<{ lots: string[] }>> => {
        const item = itemOf(p.itemId)
        if (!item) return fail('Selecione o medicamento.')
        if (!p.patientId) return fail('Selecione o morador.')
        if (!Number.isInteger(p.qty) || p.qty <= 0) return fail('Informe uma quantidade inteira maior que zero.')
        if (item.controlled && (!p.checkerId || p.checkerId === p.byId)) return fail('Medicamento controlado exige conferência de um segundo profissional.')
        // FEFO: primeiro o lote que vence primeiro; a API valida saldo e validade de cada lote.
        let left = p.qty
        const plan: { lotId: string; code: string; qty: number }[] = []
        for (const l of fefoLots(item)) {
          if (left <= 0) break
          const take = Math.min(left, l.qty)
          plan.push({ lotId: l.id, code: l.code, qty: take })
          left -= take
        }
        if (left > 0) return fail(`Saldo utilizável insuficiente: faltam ${left} ${item.unit}(s) em lotes dentro da validade.`)
        return attempt(async () => {
          for (const step of plan) await supplyApi.dispense({ lotId: step.lotId, patientId: p.patientId, qty: step.qty, itemPrescricaoId: p.prescriptionId, notes: checkerNote(p.checkerId, p.note) })
          await refresh('farmacia', 'estoque')
          return { lots: plan.map((s) => s.code) }
        })
      },

      /* ---------- Prescrições e administração (E04) ---------- */
      savePrescription: async (p: Omit<Prescription, 'id' | 'createdAt' | 'status'>): Promise<Result<{ id: string }>> => {
        const item = itemOf(p.itemId)
        if (!p.patientId) return fail('Selecione o morador.')
        if (!item || item.kind !== 'medicamento') return fail('Selecione um medicamento do catálogo.')
        if (!p.dose.trim()) return fail('Informe a dose conforme a prescrição.')
        if (p.times.length === 0) return fail('Informe ao menos um horário.')
        if (p.endDate && p.endDate < p.startDate) return fail('O término não pode ser anterior ao início.')
        return attempt(async () => {
          const r = await supplyApi.createPrescription({
            patientId: p.patientId,
            startDate: p.startDate,
            endDate: p.endDate || null,
            itens: [{ produtoId: p.itemId, dose: p.dose.trim(), unidadesPorDose: p.unitsPerDose || 1, via: p.route, instrucoes: p.notes?.trim() || null, horarios: p.times }],
          })
          await refresh('farmacia')
          return { id: r.id }
        })
      },
      setPrescriptionStatus: async (id: string, status: Prescription['status'], reason: string): Promise<Result> => {
        if (status !== 'ativa' && reason.trim().length < 5) return fail('Informe o motivo (mín. 5 caracteres).')
        const rx = data.prescriptions.find((x) => x.id === id)
        if (!rx?.rxId) return fail('Prescrição não encontrada.')
        return attempt(async () => {
          await supplyApi.setPrescriptionStatus(rx.rxId!, { status, motivo: reason.trim() || 'Reativada' })
          await refresh('farmacia')
          return {}
        })
      },
      recordAdministration: async (p: { prescriptionId: string; scheduledAt: string; status: AdminStatus; reason?: string; byId: string; checkerId?: string }): Promise<Result> => {
        const rx = data.prescriptions.find((x) => x.id === p.prescriptionId)
        if (!rx || rx.status !== 'ativa') return fail('Prescrição não está ativa.')
        if (p.status !== 'administrada' && (p.reason ?? '').trim().length < 5) return fail('Informe o motivo (mín. 5 caracteres).')
        const item = itemOf(rx.itemId)
        if (p.status === 'administrada' && item?.controlled && (!p.checkerId || p.checkerId === p.byId)) return fail('Medicamento controlado exige conferência de um segundo profissional.')
        return attempt(async () => {
          await supplyApi.administer({
            itemPrescricaoId: rx.id,
            scheduledAt: p.scheduledAt,
            status: p.status,
            quantidade: p.status === 'administrada' ? rx.unitsPerDose || 1 : undefined,
            motivo: p.status === 'administrada' ? checkerNote(p.checkerId) : [p.reason?.trim(), checkerNote(p.checkerId)].filter(Boolean).join(' · '),
          })
          await refresh('farmacia')
          return {}
        })
      },

      /* ---------- Reposição (sem rota na API) ---------- */
      requestPurchase: async (_p: { itemId: string; qty: number; note?: string; byId: string }): Promise<Result> => fail(`${NOT_IN_API} (solicitação de compra)`),
      decidePurchase: async (_id: string, _status: PurchaseRequest['status'], _byId: string): Promise<Result> => fail(`${NOT_IN_API} (solicitação de compra)`),

      /* ---------- Inventário ----------
       * A contagem em andamento é um rascunho na tela; ao concluir, vai inteira para POST /api/estoque/inventarios,
       * que grava a contagem e gera os ajustes de saldo. */
      startInventory: async (p: { title: string; location: StockLocation | 'Todos'; byId: string }): Promise<Result<{ id: string }>> => {
        if (p.title.trim().length < 3) return fail('Dê um título à contagem.')
        if (data.inventories.some((i) => i.status === 'em_andamento' && i.location === p.location)) return fail('Já existe contagem em andamento para este local.')
        const lines: InventoryLine[] = data.stockItems
          .filter((i) => i.active && (p.location === 'Todos' || i.location === p.location))
          .flatMap((i) => i.lots.filter((l) => l.qty > 0).map((l) => ({ itemId: i.id, lotId: l.id, systemQty: l.qty, countedQty: null })))
        if (lines.length === 0) return fail('Não há lotes com saldo neste local.')
        const id = uid('inv')
        const inv: Inventory = { id, title: p.title.trim(), location: p.location, startedAt: new Date().toISOString(), status: 'em_andamento', byId: p.byId, lines }
        setData((d) => ({ ...d, inventories: [inv, ...d.inventories] }))
        return { ok: true, id }
      },
      setCount: async (invId: string, idx: number, counted: number | null, justification?: string): Promise<Result> => {
        setData((d) => ({ ...d, inventories: d.inventories.map((inv) => (inv.id !== invId || inv.status !== 'em_andamento' ? inv : { ...inv, lines: inv.lines.map((l, i) => (i === idx ? { ...l, countedQty: counted, justification } : l)) })) }))
        return { ok: true }
      },
      closeInventory: async (invId: string, _byId: string): Promise<Result<{ adjusted: number }>> => {
        const inv = data.inventories.find((i) => i.id === invId)
        if (!inv || inv.status !== 'em_andamento') return fail('Contagem não está em andamento.')
        if (inv.lines.some((l) => l.countedQty === null)) return fail('Conte todos os lotes antes de concluir.')
        const diffs = inv.lines.filter((l) => l.countedQty !== l.systemQty)
        if (diffs.some((l) => (l.justification ?? '').trim().length < 5)) return fail('Justifique cada divergência (mín. 5 caracteres).')
        return attempt(async () => {
          await supplyApi.inventory({ titulo: inv.title, lines: inv.lines.map((l) => ({ loteId: l.lotId, quantidadeContada: l.countedQty as number, justificativa: l.justification?.trim() || undefined })) })
          setData((d) => ({ ...d, inventories: d.inventories.map((i) => (i.id === invId ? { ...i, status: 'concluida', closedAt: new Date().toISOString() } : i)) }))
          await refresh('estoque', 'farmacia')
          return { adjusted: diffs.length }
        })
      },
      cancelInventory: async (invId: string): Promise<Result> => {
        setData((d) => ({ ...d, inventories: d.inventories.filter((i) => i.id !== invId || i.status !== 'em_andamento') }))
        return { ok: true }
      },

      /* ---------- Temperatura (E06) ---------- */
      saveEquipment: async (p: Omit<Equipment, 'id' | 'active'> & { id?: string }): Promise<Result<{ id: string }>> => {
        if (p.name.trim().length < 3) return fail('Informe o nome do equipamento.')
        if (!Number.isFinite(p.minC) || !Number.isFinite(p.maxC)) return fail('Informe a faixa mínima e máxima.')
        if (p.minC >= p.maxC) return fail('A temperatura mínima deve ser menor que a máxima.')
        if (p.id) return fail(`${NOT_IN_API} (edição de equipamento)`)
        return attempt(async () => {
          const r = await supplyApi.createEquipment({ name: p.name.trim(), location: p.location.trim(), kind: p.kind, minTemp: p.minC, maxTemp: p.maxC, content: p.contents.trim() || undefined })
          await refresh('temperatura')
          return { id: r.id }
        })
      },
      setEquipmentActive: async (_id: string, _active: boolean): Promise<Result> => fail(`${NOT_IN_API} (ativar/inativar equipamento)`),
      recordReading: async (p: { equipmentId: string; valueC: number; at?: string; source: TempReading['source']; byId?: string; note?: string }): Promise<Result<{ outOfRange: boolean; alertId?: string }>> => {
        const eq = data.equipment.find((e) => e.id === p.equipmentId)
        if (!eq) return fail('Selecione o equipamento.')
        if (!Number.isFinite(p.valueC)) return fail('Valor de temperatura inválido.')
        return attempt(async () => {
          const r = await supplyApi.reading({ equipmentId: eq.id, sensorId: p.source === 'sensor' ? eq.sensorId : undefined, value: p.valueC, at: p.at, note: p.note?.trim() || undefined })
          await refresh('temperatura')
          return { outOfRange: !!r.alert, alertId: r.alert?.id }
        })
      },
      ackAlert: async (id: string, byId: string, reason?: string): Promise<Result> =>
        attempt(async () => {
          await supplyApi.ackAlert(id, (reason?.trim() || `Ocorrência reconhecida por ${staffName(byId)}`).slice(0, 500))
          await refresh('temperatura')
          return {}
        }),
      resolveAlert: async (id: string, byId: string, action: string): Promise<Result> => {
        if (action.trim().length < 15) return fail('Descreva a ação corretiva realizada (mín. 15 caracteres).')
        const al = data.tempAlerts.find((a) => a.id === id)
        return attempt(async () => {
          if (al?.status === 'aberto') await supplyApi.ackAlert(id, `Ocorrência reconhecida por ${staffName(byId)}`)
          await supplyApi.alertAction(id, action.trim())
          await supplyApi.resolveAlert(id, action.trim())
          await refresh('temperatura')
          return {}
        })
      },

      /* ---------- Sensores (E15 parcial) ---------- */
      saveSensor: async (p: Omit<Sensor, 'id' | 'active' | 'lastSeenAt' | 'battery'> & { id?: string }): Promise<Result<{ id: string }>> => {
        if (p.label.trim().length < 3) return fail('Informe um nome para o sensor.')
        if (p.id) return fail(`${NOT_IN_API} (edição de sensor)`)
        if (!p.equipmentId) return fail('Na API, todo sensor precisa estar vinculado a um equipamento.')
        if (!(p.intervalMin >= 1 && p.intervalMin <= 1440)) return fail('Intervalo deve estar entre 1 e 1440 minutos.')
        return attempt(async () => {
          const r = await supplyApi.addSensor(p.equipmentId!, { code: (p.serial.trim() || p.label.trim()).slice(0, 80), protocol: p.protocol, intervalMinutes: p.intervalMin })
          await refresh('temperatura')
          return { id: r.id }
        })
      },
      setSensorActive: async (_id: string, _active: boolean): Promise<Result> => fail(`${NOT_IN_API} (ativar/inativar sensor)`),

      /* ---------- Importação (E15 parcial): cada linha válida vira uma chamada à API ---------- */
      commitImport: async (p: { kind: ImportLog['kind']; filename: string; byId: string; total: number; errors: string[]; items?: Omit<StockItem, 'id' | 'active'>[]; readings?: { equipmentId: string; at: string; valueC: number }[] }): Promise<Result<{ imported: number }>> => {
        let imported = 0
        const errors = [...p.errors]
        if (p.kind === 'estoque') {
          for (const it of p.items ?? []) {
            try {
              const lot = it.lots[0]
              if (it.kind === 'medicamento') {
                const med = await supplyApi.createMedicine({ name: it.name, activeIngredient: it.activeIngredient ?? it.name, form: it.form ?? 'Não informado', strength: it.strength ?? '-', unit: it.unit, minQty: it.minQty, location: it.location, coldChain: !!it.coldChain, controlled: !!it.controlled })
                if (lot && lot.qty > 0) await supplyApi.addMedicineLot(med.id, { code: lot.code, expiry: lot.expiry || null, qty: lot.qty, supplier: lot.supplier || 'Importação' })
              } else {
                await supplyApi.createItem({ name: it.name, category: it.kind, unit: it.unit, minQty: it.minQty, location: it.location, qty: lot?.qty, lotCode: lot?.code, expiry: lot?.expiry || null })
              }
              imported++
            } catch (e) {
              errors.push(`${itemLabel(it)}: ${errorMessage(e)}`)
            }
          }
          await refresh('estoque', 'farmacia')
        } else {
          for (const r of p.readings ?? []) {
            try {
              await supplyApi.reading({ equipmentId: r.equipmentId, value: r.valueC, at: r.at, note: `Importado de ${p.filename}` })
              imported++
            } catch (e) {
              errors.push(`${r.at}: ${errorMessage(e)}`)
            }
          }
          await refresh('temperatura')
        }
        // O histórico de importações ainda não existe na API: fica registrado apenas nesta sessão.
        const log: ImportLog = { id: uid('im'), kind: p.kind, filename: p.filename, at: new Date().toISOString(), byId: p.byId, total: p.total, imported, rejected: p.total - imported, errors }
        setData((d) => ({ ...d, imports: [log, ...d.imports] }))
        return { ok: true, imported }
      },
      itemLabel,
      sumQty,
      today,
    }
  }, [data, setData, refresh])
}
