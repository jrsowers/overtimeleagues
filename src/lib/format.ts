/** Shared display formatting. Kickoffs are always shown in Eastern time, with the zone named. */
const TZ = 'America/New_York'
const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o })
export const fmtDateTime = (iso: string) =>
  f({
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(new Date(iso))
export const fmtDate = (iso: string) => f({ month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(iso))
export const fmtKickoff = (iso: string) =>
  f({ weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(new Date(iso))
export const pts = (n: number | null | undefined) => (n === null || n === undefined ? '–' : n.toFixed(1))
export const money = (cents: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100)

/** A `datetime-local` value and back, read as Eastern time like every other time on the site. */
export function toEasternInput(iso: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((x) => [x.type, x.value]),
  )
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}
export function fromEasternInput(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null
  // Eastern is UTC-5 or UTC-4: exactly one of them reads back as what was typed.
  for (const z of ['-05:00', '-04:00']) {
    const d = new Date(`${local}:00${z}`)
    if (!Number.isNaN(d.getTime()) && toEasternInput(d.toISOString()) === local) return d.toISOString()
  }
  return null
}
