import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import type { AppNotification, CarePlan, DocumentItem, Evolution, Occurrence, Pae, PaeTemplate, Pop, VitalRecord } from '@/lib/types'
import { SEED_CAREPLANS, SEED_DOCUMENTS, SEED_EVOLUTIONS, SEED_OCCURRENCES, SEED_VITALS } from '@/data/seed'
import { SEED_PAES, SEED_PAE_TEMPLATES } from '@/data/pae'
import { SEED_POPS } from '@/data/pop'
import { SEED_NOTIFICATIONS } from '@/data/notifications'
import type { Administration, Dispensation, Equipment, ImportLog, Inventory, Prescription, PurchaseRequest, Sensor, StockItem, StockMovement, TempAlert, TempReading } from '@/lib/supply-types'
import { loadEstoque, loadFarmacia, loadTemperatura, mergeItems } from '@/services/supply'
import { errorMessage } from '@/lib/api'
import type { InstitutionalEvent } from '@/data/events'
import { SEED_EVENTS } from '@/data/events'
import type { ManualReport } from '@/data/reports'
import type { Visit } from '@/data/visits'
import { SEED_VISITS } from '@/data/visits'
import type { Emergency } from '@/data/emergencies'
import { SEED_EMERGENCIES } from '@/data/emergencies'
import type { ElderRecord, RoomRecord } from '@/data/elders'
import { SEED_ELDERS, SEED_ROOMS } from '@/data/elders'

/**
 * Estado local de PROTOTIPAÇÃO. Cada coleção equivale a um recurso da futura API REST
 * (GET/POST/PATCH). Não há persistência: ao recarregar a página os dados voltam ao estado demonstrativo.
 * Para integrar o backend, substitua `useCollection` por hooks de serviço com a mesma forma.
 */
export interface StoreData {
  evolutions: Evolution[]
  vitals: VitalRecord[]
  occurrences: Occurrence[]
  documents: DocumentItem[]
  carePlans: CarePlan[]
  paes: Pae[]
  paeTemplates: PaeTemplate[]
  pops: Pop[]
  notifications: AppNotification[]
  stockItems: StockItem[]
  movements: StockMovement[]
  dispensations: Dispensation[]
  prescriptions: Prescription[]
  administrations: Administration[]
  purchases: PurchaseRequest[]
  inventories: Inventory[]
  equipment: Equipment[]
  readings: TempReading[]
  tempAlerts: TempAlert[]
  sensors: Sensor[]
  imports: ImportLog[]
  events: InstitutionalEvent[]
  manualReports: ManualReport[]
  elders: ElderRecord[]
  rooms: RoomRecord[]
  visits: Visit[]
  emergencies: Emergency[]
}
type Key = keyof StoreData

/** Módulos do Grupo 2 lidos da API */
export type SupplyModule = 'farmacia' | 'estoque' | 'temperatura'
type ModuleState = { status: 'idle' | 'loading' | 'ready' | 'error'; error?: string }
interface SupplyCtl {
  modules: Record<SupplyModule, ModuleState>
  /** Busca (ou rebusca, com `force`) os dados de um módulo na API */
  load: (m: SupplyModule, force?: boolean) => Promise<void>
}

const Ctx = createContext<{ data: StoreData; setData: Dispatch<SetStateAction<StoreData>>; supply: SupplyCtl } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<StoreData>({
    evolutions: SEED_EVOLUTIONS,
    vitals: SEED_VITALS,
    occurrences: SEED_OCCURRENCES,
    documents: SEED_DOCUMENTS,
    carePlans: SEED_CAREPLANS,
    paes: SEED_PAES,
    paeTemplates: SEED_PAE_TEMPLATES,
    pops: SEED_POPS,
    notifications: SEED_NOTIFICATIONS,
    stockItems: [],
    movements: [],
    dispensations: [],
    prescriptions: [],
    administrations: [],
    purchases: [],
    inventories: [],
    equipment: [],
    readings: [],
    tempAlerts: [],
    sensors: [],
    imports: [],
    events: SEED_EVENTS,
    manualReports: [],
    elders: SEED_ELDERS,
    rooms: SEED_ROOMS,
    visits: SEED_VISITS,
    emergencies: SEED_EMERGENCIES,
  })
  const [modules, setModules] = useState<Record<SupplyModule, ModuleState>>({ farmacia: { status: 'idle' }, estoque: { status: 'idle' }, temperatura: { status: 'idle' } })
  const modRef = useRef(modules)
  modRef.current = modules
  /** Itens vindos de cada fonte, para mesclar cadastro geral + dados de medicamentos */
  const sources = useRef<{ general: StockItem[]; meds: StockItem[] }>({ general: [], meds: [] })

  const inflight = useRef(new Set<SupplyModule>())
  const load = useCallback(async (m: SupplyModule, force = false) => {
    const cur = modRef.current[m].status
    if (inflight.current.has(m) || (!force && cur === 'ready')) return
    inflight.current.add(m)
    setModules((s) => ({ ...s, [m]: { status: 'loading' } }))
    try {
      if (m === 'farmacia') {
        const r = await loadFarmacia()
        sources.current.meds = r.meds
        setData((d) => ({ ...d, stockItems: mergeItems(sources.current.general, r.meds), prescriptions: r.prescriptions, administrations: r.administrations, dispensations: r.dispensations }))
      } else if (m === 'estoque') {
        const r = await loadEstoque()
        sources.current.general = r.items
        setData((d) => ({ ...d, stockItems: mergeItems(r.items, sources.current.meds), movements: r.movements }))
      } else {
        const r = await loadTemperatura()
        setData((d) => ({ ...d, ...r }))
      }
      setModules((s) => ({ ...s, [m]: { status: 'ready' } }))
    } catch (e) {
      setModules((s) => ({ ...s, [m]: { status: 'error', error: errorMessage(e) } }))
    } finally {
      inflight.current.delete(m)
    }
  }, [])

  const value = useMemo(() => ({ data, setData, supply: { modules, load } }), [data, modules, load])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

/**
 * Carrega da API os módulos indicados e devolve o estado no formato que as telas já usam.
 *   const { status, retry } = useSupplyLoad('farmacia')
 */
export function useSupplyLoad(...mods: SupplyModule[]): { status: 'loading' | 'ready' | 'error'; error?: string; retry: () => void } {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider ausente')
  const { modules, load } = c.supply
  const key = mods.join(',')
  useEffect(() => {
    for (const m of mods) void load(m)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, load])
  const states = mods.map((m) => modules[m])
  const failed = states.find((s) => s.status === 'error')
  const status = failed ? 'error' : states.every((s) => s.status === 'ready') ? 'ready' : 'loading'
  const retry = useCallback(() => {
    for (const m of mods) void load(m, true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, load])
  return { status, error: failed?.error, retry }
}

/** Recarrega módulos depois de gravar algo (a tela passa a refletir o que está na API). */
export function useSupplyRefresh() {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider ausente')
  const { load } = c.supply
  return useCallback((...mods: SupplyModule[]) => Promise.all(mods.map((m) => load(m, true))).then(() => undefined), [load])
}

/** `const [evolutions, setEvolutions] = useCollection('evolutions')` — setter aceita valor ou função, como useState. */
export function useCollection<K extends Key>(key: K): [StoreData[K], (u: StoreData[K] | ((prev: StoreData[K]) => StoreData[K])) => void] {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider ausente')
  const set = useCallback(
    (u: StoreData[K] | ((prev: StoreData[K]) => StoreData[K])) =>
      c.setData((d) => ({ ...d, [key]: typeof u === 'function' ? (u as (p: StoreData[K]) => StoreData[K])(d[key]) : u })),
    [c, key],
  )
  return [c.data[key], set]
}

const byDateDesc = <T extends { at: string }>(list: T[]) => [...list].sort((a, b) => +new Date(b.at) - +new Date(a.at))

/** Tudo do prontuário de um idoso, já ordenado do mais recente para o mais antigo. */
export function usePatientRecords(patientId: string | undefined) {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider ausente')
  const { data } = c
  return useMemo(
    () => ({
      evolutions: byDateDesc(data.evolutions.filter((e) => e.patientId === patientId)),
      vitals: byDateDesc(data.vitals.filter((e) => e.patientId === patientId)),
      occurrences: byDateDesc(data.occurrences.filter((e) => e.patientId === patientId)),
      documents: byDateDesc(data.documents.filter((e) => e.patientId === patientId)),
      carePlans: data.carePlans.filter((e) => e.patientId === patientId),
      paes: data.paes.filter((e) => e.patientId === patientId),
    }),
    [data, patientId],
  )
}

/** Acesso atômico ao estado para ações que tocam várias coleções (ver state/supply.ts). */
export function useStoreRaw() {
  const c = useContext(Ctx)
  if (!c) throw new Error('StoreProvider ausente')
  return c
}
