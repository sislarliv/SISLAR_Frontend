const pad = (n: number) => String(n).padStart(2, '0')

export const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`

export function toDate(v: string | Date) {
  return v instanceof Date ? v : new Date(v)
}
export function formatDate(v: string | Date) {
  const d = toDate(v)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}
export function formatTime(v: string | Date) {
  const d = toDate(v)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export function formatDateTime(v: string | Date) {
  return `${formatDate(v)} às ${formatTime(v)}`
}
export function formatShortDate(v: string | Date) {
  const d = toDate(v)
  const m = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][d.getMonth()]
  return `${pad(d.getDate())} ${m}`
}
const WEEK = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
export const weekday = (v: string | Date) => WEEK[toDate(v).getDay()]

export function startOfDay(v: string | Date) {
  const d = new Date(toDate(v))
  d.setHours(0, 0, 0, 0)
  return d
}
export function diffDays(a: string | Date, b: string | Date = new Date()) {
  return Math.round((startOfDay(a).getTime() - startOfDay(b).getTime()) / 86400000)
}
/** "Hoje", "Ontem" ou "segunda-feira, 28 set" */
export function dayLabel(v: string | Date) {
  const n = diffDays(v)
  if (n === 0) return 'Hoje'
  if (n === -1) return 'Ontem'
  return `${weekday(v)}, ${formatShortDate(v)}`
}
export function relativeTime(v: string | Date) {
  const ms = Date.now() - toDate(v).getTime()
  const min = Math.round(ms / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  if (d === 1) return 'ontem'
  if (d < 30) return `há ${d} dias`
  return formatDate(v)
}
export function ageFrom(birth: string) {
  const b = new Date(birth)
  const n = new Date()
  let a = n.getFullYear() - b.getFullYear()
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--
  return a
}
export function initials(name: string) {
  const parts = name.replace(/^(Dr\.|Dra\.)\s*/i, '').split(' ').filter((p) => p.length > 2 || /^[A-Z]/.test(p))
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase()
}
export const todayInput = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export const nowTimeInput = () => {
  const d = new Date()
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
/** Junta campos <input type=date> + <input type=time> em ISO */
export function toISO(date: string, time: string) {
  return new Date(`${date}T${time || '00:00'}:00`).toISOString()
}
export function dateInputOffset(days: number) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function formatBytes(kb: number) {
  return kb >= 1024 ? `${(kb / 1024).toFixed(1).replace('.', ',')} MB` : `${kb} KB`
}
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
