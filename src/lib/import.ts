import type { Equipment, ItemKind, StockItem, StockLocation } from './supply-types'
import { ITEM_KIND_LABEL } from './supply'

/** Importação de planilhas CSV (E15, parcial). Tudo é validado no navegador antes de qualquer gravação; o backend deverá repetir as validações. */

export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^﻿/, '')
  const first = clean.split(/\r?\n/, 1)[0] ?? ''
  const delim = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i]
    if (q) {
      if (c === '"' && clean[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') q = false
      else cell += c
    } else if (c === '"') q = true
    else if (c === delim) {
      row.push(cell.trim())
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++
      row.push(cell.trim())
      if (row.some((x) => x !== '')) rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  row.push(cell.trim())
  if (row.some((x) => x !== '')) rows.push(row)
  return rows
}

const strip = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, '_')

export function parseDate(v: string): string | null {
  const t = v.trim()
  let y: number, m: number, d: number
  let mm = t.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (mm) [y, m, d] = [+mm[1], +mm[2], +mm[3]]
  else if ((mm = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/))) [d, m, y] = [+mm[1], +mm[2], +mm[3]]
  else return null
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}
export function parseDateTime(v: string): string | null {
  const m = v.trim().match(/^(\S+)(?:[ T](\d{1,2}):(\d{2}))?$/)
  if (!m) return null
  const date = parseDate(m[1])
  if (!date) return null
  const h = m[2] ? +m[2] : 0
  const min = m[3] ? +m[3] : 0
  if (h > 23 || min > 59) return null
  const [y, mo, d] = date.split('-').map(Number)
  return new Date(y, mo - 1, d, h, min, 0, 0).toISOString()
}
export const parseNumber = (v: string) => {
  const t = v.trim().replace(/\s/g, '')
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return null
  return Number(t.replace(',', '.'))
}

export interface ImportRow<T> {
  line: number
  errors: string[]
  data?: T
}

export const STOCK_TEMPLATE = 'nome;categoria;unidade;estoque_minimo;local;concentracao;controlado;lote;validade;quantidade\nDipirona sódica;medicamento;comprimido;200;Farmácia;500 mg;nao;DP2601;31/12/2027;300\nLuva de procedimento P;epi;caixa;20;Almoxarifado central;;nao;LU2602;30/06/2028;40\n'
export const TEMP_TEMPLATE = 'equipamento;data_hora;temperatura\nGeladeira de medicamentos;01/10/2026 08:00;4,8\nFreezer da cozinha 01;01/10/2026 08:00;-19,2\n'

const KINDS = Object.entries(ITEM_KIND_LABEL).map(([k, l]) => [k as ItemKind, strip(k), strip(l)] as const)
const LOCATIONS: StockLocation[] = ['Farmácia', 'Almoxarifado central', 'Posto de enfermagem', 'Cozinha']

function headerIndex(head: string[], required: string[]) {
  const norm = head.map(strip)
  const idx: Record<string, number> = {}
  norm.forEach((h, i) => (idx[h] = i))
  const missing = required.filter((r) => !(r in idx))
  return { idx, missing }
}

export type StockImportItem = Omit<StockItem, 'id' | 'active'>

export function validateStockCsv(text: string): { fatal?: string; rows: ImportRow<{ item: StockImportItem }>[]; items: StockImportItem[] } {
  const table = parseCsv(text)
  if (table.length < 2) return { fatal: 'O arquivo precisa ter o cabeçalho e ao menos uma linha de dados.', rows: [], items: [] }
  const { idx, missing } = headerIndex(table[0], ['nome', 'categoria', 'unidade', 'estoque_minimo', 'local', 'lote', 'validade', 'quantidade'])
  if (missing.length) return { fatal: `Colunas obrigatórias ausentes: ${missing.join(', ')}.`, rows: [], items: [] }
  const get = (r: string[], k: string) => (idx[k] !== undefined ? (r[idx[k]] ?? '') : '')
  const rows: ImportRow<{ item: StockImportItem }>[] = []
  const map = new Map<string, StockImportItem>()
  table.slice(1).forEach((r, i) => {
    const line = i + 2
    const errors: string[] = []
    const name = get(r, 'nome')
    if (!name) errors.push('nome ausente')
    const kind = KINDS.find(([, k, l]) => k === strip(get(r, 'categoria')) || l === strip(get(r, 'categoria')))?.[0]
    if (!kind) errors.push(`categoria "${get(r, 'categoria')}" desconhecida`)
    const unit = get(r, 'unidade')
    if (!unit) errors.push('unidade ausente')
    const min = parseNumber(get(r, 'estoque_minimo'))
    if (min === null || min < 0) errors.push('estoque mínimo não numérico')
    const loc = LOCATIONS.find((l) => strip(l) === strip(get(r, 'local')))
    if (!loc) errors.push(`local "${get(r, 'local')}" desconhecido`)
    const lotCode = get(r, 'lote')
    if (!lotCode) errors.push('lote ausente')
    const expiry = parseDate(get(r, 'validade'))
    if (!expiry) errors.push('validade inválida (use DD/MM/AAAA)')
    const qty = parseNumber(get(r, 'quantidade'))
    if (qty === null || qty < 0 || !Number.isInteger(qty)) errors.push('quantidade deve ser inteiro maior ou igual a zero')
    if (errors.length || !kind || !loc || !expiry || qty === null || min === null) return rows.push({ line, errors })
    const strength = get(r, 'concentracao') || undefined
    const key = `${strip(name)}|${strip(strength ?? '')}`
    let item = map.get(key)
    if (!item) {
      item = { name, kind, unit, minQty: min, location: loc, lots: [], strength, controlled: /^(s|sim|1|true)$/i.test(strip(get(r, 'controlado'))) || undefined }
      map.set(key, item)
    }
    if (item.lots.some((l) => strip(l.code) === strip(lotCode))) {
      rows.push({ line, errors: [`lote ${lotCode} repetido para ${name}`] })
      return
    }
    item.lots.push({ id: `imp-${line}`, code: lotCode, expiry, qty, receivedAt: new Date().toISOString() })
    rows.push({ line, errors: [], data: { item } })
  })
  return { rows, items: [...map.values()] }
}

export interface TempImportRow {
  equipmentId: string
  at: string
  valueC: number
}
export function validateTempCsv(text: string, equipment: Equipment[]): { fatal?: string; rows: ImportRow<TempImportRow>[] } {
  const table = parseCsv(text)
  if (table.length < 2) return { fatal: 'O arquivo precisa ter o cabeçalho e ao menos uma linha de dados.', rows: [] }
  const { idx, missing } = headerIndex(table[0], ['equipamento', 'data_hora', 'temperatura'])
  if (missing.length) return { fatal: `Colunas obrigatórias ausentes: ${missing.join(', ')}.`, rows: [] }
  const seen = new Set<string>()
  const rows = table.slice(1).map((r, i): ImportRow<TempImportRow> => {
    const line = i + 2
    const errors: string[] = []
    const eq = equipment.find((e) => strip(e.name) === strip(r[idx.equipamento] ?? '') || e.id === (r[idx.equipamento] ?? ''))
    if (!eq) errors.push(`equipamento "${r[idx.equipamento] ?? ''}" não cadastrado`)
    const at = parseDateTime(r[idx.data_hora] ?? '')
    if (!at) errors.push('data/hora inválida (use DD/MM/AAAA HH:mm)')
    else if (+new Date(at) > Date.now()) errors.push('data/hora no futuro')
    const v = parseNumber(r[idx.temperatura] ?? '')
    if (v === null || v < -60 || v > 80) errors.push('temperatura inválida')
    if (errors.length || !eq || !at || v === null) return { line, errors }
    const k = `${eq.id}|${at}`
    if (seen.has(k)) return { line, errors: ['leitura duplicada no arquivo'] }
    seen.add(k)
    return { line, errors: [], data: { equipmentId: eq.id, at, valueC: v } }
  })
  return { rows }
}
