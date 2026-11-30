import { createContext, useCallback, useContext, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import type { AppNotification, CarePlan, DocumentItem, Evolution, Occurrence, Pae, PaeTemplate, Pop, VitalRecord } from '@/lib/types'
import { SEED_CAREPLANS, SEED_DOCUMENTS, SEED_EVOLUTIONS, SEED_OCCURRENCES, SEED_VITALS } from '@/data/seed'
import { SEED_PAES, SEED_PAE_TEMPLATES } from '@/data/pae'
import { SEED_POPS } from '@/data/pop'
import { SEED_NOTIFICATIONS } from '@/data/notifications'
import type { Administration, Dispensation, Equipment, ImportLog, Inventory, Prescription, PurchaseRequest, Sensor, StockItem, StockMovement, TempAlert, TempReading } from '@/lib/supply-types'
import { SEED_ADMINS, SEED_DISPENSATIONS, SEED_EQUIPMENT, SEED_IMPORTS, SEED_INVENTORIES, SEED_ITEMS, SEED_MOVEMENTS, SEED_PRESCRIPTIONS, SEED_PURCHASES, SEED_READINGS, SEED_SENSORS, SEED_TEMP_ALERTS } from '@/data/supply'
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

const Ctx = createContext<{ data: StoreData; setData: Dispatch<SetStateAction<StoreData>> } | null>(null)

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
    stockItems: SEED_ITEMS,
    movements: SEED_MOVEMENTS,
    dispensations: SEED_DISPENSATIONS,
    prescriptions: SEED_PRESCRIPTIONS,
    administrations: SEED_ADMINS,
    purchases: SEED_PURCHASES,
    inventories: SEED_INVENTORIES,
    equipment: SEED_EQUIPMENT,
    readings: SEED_READINGS,
    tempAlerts: SEED_TEMP_ALERTS,
    sensors: SEED_SENSORS,
    imports: SEED_IMPORTS,
    events: SEED_EVENTS,
    manualReports: [],
    elders: SEED_ELDERS,
    rooms: SEED_ROOMS,
    visits: SEED_VISITS,
    emergencies: SEED_EMERGENCIES,
  })
  const value = useMemo(() => ({ data, setData }), [data])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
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
