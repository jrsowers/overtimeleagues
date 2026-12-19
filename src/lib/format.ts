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
