export const INSTITUTION_ZONE = 'America/Sao_Paulo'

export function institutionLocal(instant: Date | string, timeZone = INSTITUTION_ZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(instant))
  const get = (type: string) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

export function institutionInstant(local: string, timeZone = INSTITUTION_ZONE) {
  const wallTime = Date.parse(`${local}:00Z`)
  let instant = wallTime
  for (let attempt = 0; attempt < 3; attempt++) {
    const rendered = institutionLocal(new Date(instant), timeZone)
    if (rendered === local) return new Date(instant).toISOString()
    instant += wallTime - Date.parse(`${rendered}:00Z`)
  }
  throw new Error('Este horário local não existe no fuso da instituição.')
}

export const today = (zone?: string) => institutionLocal(new Date(), zone).slice(0, 10)

export function displayInstant(instant: string, timeZone = INSTITUTION_ZONE) {
  return new Intl.DateTimeFormat('pt-BR', { timeZone, dateStyle: 'short', timeStyle: 'short' }).format(new Date(instant))
}
