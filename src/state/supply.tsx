import { useCallback, useMemo } from 'react'
import { useStoreRaw, type StoreData } from './store'
import { uid } from '@/lib/format'
import { fefoLots, inRange, lotExpiry, sumQty, itemLabel } from '@/lib/supply'
import type { AdminStatus, Equipment, ImportLog, InventoryLine, MovementType, Prescription, PurchaseRequest, Sensor, StockItem, StockLocation, StockMovement, TempAlert, TempReading } from '@/lib/supply-types'

/**
 * Regras de negócio dos módulos de farmácia, estoque e temperatura, SIMULADAS no frontend.
 * Cada ação equivale a um endpoint da futura API (POST/PATCH) e deve ser revalidada no servidor:
 * saldo nunca negativo, lote vencido bloqueado para saída, dupla conferência de controlados e histórico imutável.
 * Nada é gravado em armazenamento do navegador: ao recarregar, os dados voltam ao estado demonstrativo.
 */
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }
const fail = (error: string) => ({ ok: false as const, error })

type Apply<T> = (d: StoreData) => { next: StoreData; out: T } | { error: string }

export function useSupply() {
  const { data, setData } = useStoreRaw()

  const run = useCallback(
    <T extends object>(fn: Apply<T>): Result<T> => {
      const r = fn(data)
      if ('error' in r) return fail(r.error)
      setData(r.next)
      return { ok: true, ...r.out }
    },
    [data, setData],
  )

  return useMemo(() => {
    const itemOf = (d: StoreData, id: string) => d.stockItems.find((i) => i.id === id)

    /** Aplica variação de saldo em um lote e registra a movimentação (histórico imutável). */
    function applyDelta(d: StoreData, p: { itemId: string; lotId: string; delta: number; type: MovementType; reason: string; byId: string; document?: string; patientId?: string; note?: string; at?: string }) {
      const item = itemOf(d, p.itemId)!
      const items = d.stockItems.map((i) => (i.id !== p.itemId ? i : { ...i, lots: i.lots.map((l) => (l.id === p.lotId ? { ...l, qty: l.qty + p.delta } : l)) }))
      const after = items.find((i) => i.id === p.itemId)!
      const mv: StockMovement = { id: uid('mv'), itemId: p.itemId, lotId: p.lotId, type: p.type, delta: p.delta, balanceAfter: sumQty(after), reason: p.reason, document: p.document, patientId: p.patientId, byId: p.byId, at: p.at ?? new Date().toISOString(), note: p.note }
      void item
      return { items, mv }
    }

    return {
      /* ---------- Itens ---------- */
      saveItem: (input: Omit<StockItem, 'id' | 'active' | 'lots'> & { id?: string }) =>
        run<{ id: string }>((d) => {
          if (input.name.trim().length < 2) return { error: 'Informe o nome do item.' }
          if (!(input.minQty >= 0)) return { error: 'O estoque mínimo deve ser zero ou maior.' }
          const dup = d.stockItems.find((i) => i.id !== input.id && i.name.trim().toLowerCase() === input.name.trim().toLowerCase() && (i.strength ?? '') === (input.strength ?? ''))
          if (dup) return { error: 'Já existe um item com este nome e concentração.' }
          if (input.id) return { next: { ...d, stockItems: d.stockItems.map((i) => (i.id === input.id ? { ...i, ...input, id: i.id, lots: i.lots, active: i.active } : i)) }, out: { id: input.id } }
          const id = uid(input.kind === 'medicamento' ? 'm' : 'i')
          return { next: { ...d, stockItems: [...d.stockItems, { ...input, id, active: true, lots: [] }] }, out: { id } }
        }),
      setItemActive: (id: string, active: boolean) =>
        run<object>((d) => {
          const it = itemOf(d, id)
          if (!it) return { error: 'Item não encontrado.' }
          if (!active && sumQty(it) > 0) return { error: 'Zere o saldo (saída, descarte ou ajuste) antes de inativar o item.' }
          return { next: { ...d, stockItems: d.stockItems.map((i) => (i.id === id ? { ...i, active } : i)) }, out: {} }
        }),

      /* ---------- Movimentações ---------- */
      registerMovement: (p: { itemId: string; type: MovementType; qty: number; lotId?: string; newLot?: { code: string; expiry: string; supplier?: string }; reason: string; document?: string; patientId?: string; note?: string; byId: string; checkerId?: string; direction?: 'mais' | 'menos' }) =>
        run<object>((d) => {
          const item = itemOf(d, p.itemId)
          if (!item) return { error: 'Selecione o item.' }
          if (!item.active) return { error: 'Este item está inativo.' }
          if (!Number.isInteger(p.qty) || p.qty <= 0) return { error: 'Informe uma quantidade inteira maior que zero.' }
          if (!p.reason.trim()) return { error: 'Informe o motivo da movimentação.' }
          if (p.type !== 'entrada' && item.controlled && (!p.checkerId || p.checkerId === p.byId)) return { error: 'Medicamento controlado exige conferência de um segundo profissional.' }
          if (p.type === 'ajuste' && (p.note ?? '').trim().length < 8) return { error: 'Explique o ajuste no campo de observação (mín. 8 caracteres).' }
          let cur = d
          if (p.type === 'entrada') {
            let lotId = p.lotId
            if (!lotId) {
              const nl = p.newLot
              if (!nl || !nl.code.trim() || !nl.expiry) return { error: 'Informe o lote e a validade da entrada.' }
              if (lotExpiry({ expiry: nl.expiry }) === 'vencido') return { error: 'Não é possível dar entrada em lote já vencido.' }
              const exists = item.lots.find((l) => l.code.toLowerCase() === nl.code.trim().toLowerCase())
              if (exists) lotId = exists.id
              else {
                lotId = uid('lot')
                cur = { ...cur, stockItems: cur.stockItems.map((i) => (i.id === item.id ? { ...i, lots: [...i.lots, { id: lotId!, code: nl.code.trim(), expiry: nl.expiry, qty: 0, supplier: nl.supplier, receivedAt: new Date().toISOString() }] } : i)) }
              }
            }
            const { items, mv } = applyDelta(cur, { itemId: item.id, lotId, delta: p.qty, type: 'entrada', reason: p.reason, byId: p.byId, document: p.document, note: p.note })
            return { next: { ...cur, stockItems: items, movements: [mv, ...cur.movements] }, out: {} }
          }
          const lot = item.lots.find((l) => l.id === p.lotId)
          if (!lot) return { error: 'Selecione o lote.' }
          const delta = p.type === 'ajuste' ? (p.direction === 'mais' ? p.qty : -p.qty) : -p.qty
          if (delta < 0 && -delta > lot.qty) return { error: `Saldo insuficiente no lote ${lot.code}: ${lot.qty} ${item.unit}(s).` }
          if (p.type === 'saida' && lotExpiry(lot) === 'vencido') return { error: 'Lote vencido: use "Descarte" para retirá-lo do estoque.' }
          const { items, mv } = applyDelta(cur, { itemId: item.id, lotId: lot.id, delta, type: p.type, reason: p.reason, byId: p.byId, document: p.document, patientId: p.patientId, note: p.note })
          return { next: { ...cur, stockItems: items, movements: [mv, ...cur.movements] }, out: {} }
        }),

      /* ---------- Dispensação (E04) ---------- */
      dispense: (p: { patientId: string; itemId: string; qty: number; prescriptionId?: string; byId: string; checkerId?: string; note?: string }) =>
        run<{ lots: string[] }>((d) => {
          const item = itemOf(d, p.itemId)
          if (!item) return { error: 'Selecione o medicamento.' }
          if (!p.patientId) return { error: 'Selecione o morador.' }
          if (!Number.isInteger(p.qty) || p.qty <= 0) return { error: 'Informe uma quantidade inteira maior que zero.' }
          if (item.controlled && (!p.checkerId || p.checkerId === p.byId)) return { error: 'Medicamento controlado exige conferência de um segundo profissional.' }
          const rx = p.prescriptionId ? d.prescriptions.find((x) => x.id === p.prescriptionId) : undefined
          if (p.prescriptionId && (!rx || rx.status !== 'ativa')) return { error: 'A prescrição selecionada não está ativa.' }
          const lots = fefoLots(item)
          const avail = lots.reduce((s, l) => s + l.qty, 0)
          if (avail < p.qty) return { error: `Saldo utilizável insuficiente: ${avail} ${item.unit}(s) em lotes dentro da validade.` }
          let left = p.qty
          let cur = d
          const used: string[] = []
          const disp = []
          for (const l of lots) {
            if (left <= 0) break
            const take = Math.min(left, l.qty)
            left -= take
            used.push(l.code)
            const { items, mv } = applyDelta(cur, { itemId: item.id, lotId: l.id, delta: -take, type: 'saida', reason: 'Dispensação', byId: p.byId, patientId: p.patientId, note: p.note })
            cur = { ...cur, stockItems: items, movements: [mv, ...cur.movements] }
            disp.push({ id: uid('dp'), patientId: p.patientId, itemId: item.id, lotId: l.id, qty: take, prescriptionId: p.prescriptionId, byId: p.byId, checkerId: p.checkerId, at: new Date().toISOString(), note: p.note })
          }
          return { next: { ...cur, dispensations: [...disp, ...cur.dispensations] }, out: { lots: used } }
        }),

      /* ---------- Prescrições e administração (E04) ---------- */
      savePrescription: (p: Omit<Prescription, 'id' | 'createdAt' | 'status'>) =>
        run<{ id: string }>((d) => {
          const item = itemOf(d, p.itemId)
          if (!p.patientId) return { error: 'Selecione o morador.' }
          if (!item || item.kind !== 'medicamento') return { error: 'Selecione um medicamento do catálogo.' }
          if (!p.dose.trim()) return { error: 'Informe a dose conforme a prescrição.' }
          if (p.times.length === 0) return { error: 'Informe ao menos um horário.' }
          if (p.endDate && p.endDate < p.startDate) return { error: 'O término não pode ser anterior ao início.' }
          const dup = d.prescriptions.find((x) => x.patientId === p.patientId && x.itemId === p.itemId && x.status === 'ativa')
          if (dup) return { error: 'Já existe prescrição ativa deste medicamento para este morador. Encerre ou suspenda a anterior primeiro.' }
          const id = uid('rx')
          return { next: { ...d, prescriptions: [{ ...p, id, status: 'ativa', createdAt: new Date().toISOString() }, ...d.prescriptions] }, out: { id } }
        }),
      setPrescriptionStatus: (id: string, status: Prescription['status'], reason: string) =>
        run<object>((d) => {
          if (status !== 'ativa' && reason.trim().length < 5) return { error: 'Informe o motivo (mín. 5 caracteres).' }
          return { next: { ...d, prescriptions: d.prescriptions.map((x) => (x.id === id ? { ...x, status, statusReason: status === 'ativa' ? undefined : reason.trim() } : x)) }, out: {} }
        }),
      recordAdministration: (p: { prescriptionId: string; scheduledAt: string; status: AdminStatus; reason?: string; byId: string; checkerId?: string }) =>
        run<object>((d) => {
          const rx = d.prescriptions.find((x) => x.id === p.prescriptionId)
          if (!rx || rx.status !== 'ativa') return { error: 'Prescrição não está ativa.' }
          if (d.administrations.some((a) => a.prescriptionId === p.prescriptionId && a.scheduledAt === p.scheduledAt)) return { error: 'Este horário já tem registro. Registros são imutáveis.' }
          if (p.status !== 'administrada' && (p.reason ?? '').trim().length < 5) return { error: 'Informe o motivo (mín. 5 caracteres).' }
          const item = itemOf(d, rx.itemId)
          if (p.status === 'administrada' && item?.controlled && (!p.checkerId || p.checkerId === p.byId)) return { error: 'Medicamento controlado exige conferência de um segundo profissional.' }
          return { next: { ...d, administrations: [{ id: uid('ad'), prescriptionId: rx.id, patientId: rx.patientId, itemId: rx.itemId, scheduledAt: p.scheduledAt, status: p.status, reason: p.reason?.trim() || undefined, byId: p.byId, checkerId: p.checkerId, at: new Date().toISOString() }, ...d.administrations] }, out: {} }
        }),

      /* ---------- Reposição ---------- */
      requestPurchase: (p: { itemId: string; qty: number; note?: string; byId: string }) =>
        run<object>((d) => {
          if (!itemOf(d, p.itemId)) return { error: 'Selecione o item.' }
          if (!Number.isInteger(p.qty) || p.qty <= 0) return { error: 'Informe uma quantidade inteira maior que zero.' }
          if (d.purchases.some((x) => x.itemId === p.itemId && (x.status === 'solicitada' || x.status === 'aprovada'))) return { error: 'Já existe solicitação em andamento para este item.' }
          return { next: { ...d, purchases: [{ id: uid('pr'), itemId: p.itemId, qty: p.qty, status: 'solicitada', requestedById: p.byId, at: new Date().toISOString(), note: p.note?.trim() || undefined } satisfies PurchaseRequest, ...d.purchases] }, out: {} }
        }),
      decidePurchase: (id: string, status: PurchaseRequest['status'], byId: string) =>
        run<object>((d) => ({ next: { ...d, purchases: d.purchases.map((x) => (x.id === id ? { ...x, status, decidedById: byId } : x)) }, out: {} })),

      /* ---------- Inventário ---------- */
      startInventory: (p: { title: string; location: StockLocation | 'Todos'; byId: string }) =>
        run<{ id: string }>((d) => {
          if (p.title.trim().length < 3) return { error: 'Dê um título à contagem.' }
          if (d.inventories.some((i) => i.status === 'em_andamento' && i.location === p.location)) return { error: 'Já existe contagem em andamento para este local.' }
          const lines: InventoryLine[] = d.stockItems.filter((i) => i.active && (p.location === 'Todos' || i.location === p.location)).flatMap((i) => i.lots.filter((l) => l.qty > 0).map((l) => ({ itemId: i.id, lotId: l.id, systemQty: l.qty, countedQty: null })))
          if (lines.length === 0) return { error: 'Não há lotes com saldo neste local.' }
          const id = uid('inv')
          return { next: { ...d, inventories: [{ id, title: p.title.trim(), location: p.location, startedAt: new Date().toISOString(), status: 'em_andamento', byId: p.byId, lines }, ...d.inventories] }, out: { id } }
        }),
      setCount: (invId: string, idx: number, counted: number | null, justification?: string) =>
        run<object>((d) => ({ next: { ...d, inventories: d.inventories.map((inv) => (inv.id !== invId || inv.status !== 'em_andamento' ? inv : { ...inv, lines: inv.lines.map((l, i) => (i === idx ? { ...l, countedQty: counted, justification } : l)) })) }, out: {} })),
      closeInventory: (invId: string, byId: string) =>
        run<{ adjusted: number }>((d) => {
          const inv = d.inventories.find((i) => i.id === invId)
          if (!inv || inv.status !== 'em_andamento') return { error: 'Contagem não está em andamento.' }
          if (inv.lines.some((l) => l.countedQty === null)) return { error: 'Conte todos os lotes antes de concluir.' }
          const diffs = inv.lines.filter((l) => l.countedQty !== l.systemQty)
          if (diffs.some((l) => (l.justification ?? '').trim().length < 5)) return { error: 'Justifique cada divergência (mín. 5 caracteres).' }
          let cur = d
          for (const l of diffs) {
            const lot = itemOf(cur, l.itemId)?.lots.find((x) => x.id === l.lotId)
            if (!lot) continue
            const { items, mv } = applyDelta(cur, { itemId: l.itemId, lotId: l.lotId, delta: (l.countedQty as number) - lot.qty, type: 'ajuste', reason: `Inventário: ${inv.title}`, byId, note: l.justification })
            cur = { ...cur, stockItems: items, movements: [mv, ...cur.movements] }
          }
          return { next: { ...cur, inventories: cur.inventories.map((i) => (i.id === invId ? { ...i, status: 'concluida', closedAt: new Date().toISOString() } : i)) }, out: { adjusted: diffs.length } }
        }),
      cancelInventory: (invId: string) => run<object>((d) => ({ next: { ...d, inventories: d.inventories.filter((i) => i.id !== invId || i.status !== 'em_andamento') }, out: {} })),

      /* ---------- Temperatura (E06) ---------- */
      saveEquipment: (p: Omit<Equipment, 'id' | 'active'> & { id?: string }) =>
        run<{ id: string }>((d) => {
          if (p.name.trim().length < 3) return { error: 'Informe o nome do equipamento.' }
          if (!Number.isFinite(p.minC) || !Number.isFinite(p.maxC)) return { error: 'Informe a faixa mínima e máxima.' }
          if (p.minC >= p.maxC) return { error: 'A temperatura mínima deve ser menor que a máxima.' }
          if (p.id) return { next: { ...d, equipment: d.equipment.map((e) => (e.id === p.id ? { ...e, ...p, id: e.id, active: e.active } : e)) }, out: { id: p.id } }
          const id = uid('eq')
          return { next: { ...d, equipment: [...d.equipment, { ...p, id, active: true }] }, out: { id } }
        }),
      setEquipmentActive: (id: string, active: boolean) => run<object>((d) => ({ next: { ...d, equipment: d.equipment.map((e) => (e.id === id ? { ...e, active } : e)) }, out: {} })),
      recordReading: (p: { equipmentId: string; valueC: number; at?: string; source: TempReading['source']; byId?: string; note?: string }) =>
        run<{ outOfRange: boolean; alertId?: string }>((d) => {
          const eq = d.equipment.find((e) => e.id === p.equipmentId)
          if (!eq) return { error: 'Selecione o equipamento.' }
          if (!Number.isFinite(p.valueC) || p.valueC < -60 || p.valueC > 80) return { error: 'Valor de temperatura inválido.' }
          const at = p.at ?? new Date().toISOString()
          if (+new Date(at) > Date.now() + 60000) return { error: 'A data/hora da leitura não pode estar no futuro.' }
          const out = !inRange(p.valueC, eq)
          if (out && p.source === 'manual' && (p.note ?? '').trim().length < 5) return { error: 'Leitura fora da faixa configurada: descreva a observação (mín. 5 caracteres).' }
          const rd: TempReading = { id: uid('rd'), equipmentId: eq.id, at, valueC: p.valueC, source: p.source, byId: p.byId, note: p.note?.trim() || undefined }
          let alerts = d.tempAlerts
          let alertId: string | undefined
          if (out && !alerts.some((a) => a.equipmentId === eq.id && a.status !== 'resolvido')) {
            const al: TempAlert = { id: uid('ta'), equipmentId: eq.id, readingId: rd.id, at, valueC: p.valueC, minC: eq.minC, maxC: eq.maxC, status: 'aberto' }
            alertId = al.id
            alerts = [al, ...alerts]
          }
          const sensors = p.source === 'sensor' && eq.sensorId ? d.sensors.map((s) => (s.id === eq.sensorId ? { ...s, lastSeenAt: at } : s)) : d.sensors
          return { next: { ...d, readings: [rd, ...d.readings], tempAlerts: alerts, sensors }, out: { outOfRange: out, alertId } }
        }),
      ackAlert: (id: string, byId: string) => run<object>((d) => ({ next: { ...d, tempAlerts: d.tempAlerts.map((a) => (a.id === id && a.status === 'aberto' ? { ...a, status: 'reconhecido', ackById: byId, ackAt: new Date().toISOString() } : a)) }, out: {} })),
      resolveAlert: (id: string, byId: string, action: string) =>
        run<object>((d) => {
          if (action.trim().length < 15) return { error: 'Descreva a ação corretiva realizada (mín. 15 caracteres).' }
          return { next: { ...d, tempAlerts: d.tempAlerts.map((a) => (a.id === id && a.status !== 'resolvido' ? { ...a, status: 'resolvido', ackById: a.ackById ?? byId, ackAt: a.ackAt ?? new Date().toISOString(), resolvedById: byId, resolvedAt: new Date().toISOString(), action: action.trim() } : a)) }, out: {} }
        }),

      /* ---------- Sensores (E15 parcial) ---------- */
      saveSensor: (p: Omit<Sensor, 'id' | 'active' | 'lastSeenAt' | 'battery'> & { id?: string }) =>
        run<{ id: string }>((d) => {
          if (p.label.trim().length < 3) return { error: 'Informe um nome para o sensor.' }
          if (!p.serial.trim()) return { error: 'Informe o número de série.' }
          if (d.sensors.some((s) => s.id !== p.id && s.serial.toLowerCase() === p.serial.trim().toLowerCase())) return { error: 'Já existe sensor com este número de série.' }
          if (!(p.intervalMin >= 1 && p.intervalMin <= 1440)) return { error: 'Intervalo deve estar entre 1 e 1440 minutos.' }
          const id = p.id ?? uid('sn')
          let sensors = p.id ? d.sensors.map((s) => (s.id === id ? { ...s, ...p, id, serial: p.serial.trim(), label: p.label.trim() } : s)) : [...d.sensors, { ...p, id, serial: p.serial.trim(), label: p.label.trim(), active: true } as Sensor]
          let equipment = d.equipment.map((e) => (e.sensorId === id && e.id !== p.equipmentId ? { ...e, sensorId: undefined } : e))
          if (p.equipmentId) {
            equipment = equipment.map((e) => (e.id === p.equipmentId ? { ...e, sensorId: id } : e))
            sensors = sensors.map((s) => (s.id !== id && s.equipmentId === p.equipmentId ? { ...s, equipmentId: undefined } : s))
          }
          return { next: { ...d, sensors, equipment }, out: { id } }
        }),
      setSensorActive: (id: string, active: boolean) => run<object>((d) => ({ next: { ...d, sensors: d.sensors.map((s) => (s.id === id ? { ...s, active } : s)) }, out: {} })),

      /* ---------- Importação (E15 parcial) ---------- */
      commitImport: (p: { kind: ImportLog['kind']; filename: string; byId: string; total: number; errors: string[]; items?: Omit<StockItem, 'id' | 'active'>[]; readings?: { equipmentId: string; at: string; valueC: number }[] }) =>
        run<{ imported: number }>((d) => {
          let cur = d
          let imported = 0
          if (p.kind === 'estoque') {
            for (const it of p.items ?? []) {
              if (cur.stockItems.some((x) => x.name.toLowerCase() === it.name.toLowerCase() && (x.strength ?? '') === (it.strength ?? ''))) {
                p.errors.push(`${it.name}: já existe no cadastro e foi ignorado`)
                continue
              }
              cur = { ...cur, stockItems: [...cur.stockItems, { ...it, id: uid(it.kind === 'medicamento' ? 'm' : 'i'), active: true }] }
              imported++
            }
          } else {
            const fresh = (p.readings ?? []).filter((r) => !cur.readings.some((x) => x.equipmentId === r.equipmentId && x.at === r.at))
            const rds: TempReading[] = fresh.map((r) => ({ id: uid('rd'), equipmentId: r.equipmentId, at: r.at, valueC: r.valueC, source: 'importacao', byId: p.byId }))
            imported = rds.length
            let alerts = cur.tempAlerts
            for (const rd of rds.sort((a, b) => a.at.localeCompare(b.at))) {
              const eq = cur.equipment.find((e) => e.id === rd.equipmentId)!
              if (!inRange(rd.valueC, eq) && !alerts.some((a) => a.equipmentId === eq.id && a.status !== 'resolvido')) alerts = [{ id: uid('ta'), equipmentId: eq.id, readingId: rd.id, at: rd.at, valueC: rd.valueC, minC: eq.minC, maxC: eq.maxC, status: 'aberto' }, ...alerts]
            }
            cur = { ...cur, readings: [...rds, ...cur.readings], tempAlerts: alerts }
          }
          const log: ImportLog = { id: uid('im'), kind: p.kind, filename: p.filename, at: new Date().toISOString(), byId: p.byId, total: p.total, imported, rejected: p.total - imported, errors: p.errors }
          return { next: { ...cur, imports: [log, ...cur.imports] }, out: { imported } }
        }),
      itemLabel,
    }
  }, [run])
}
