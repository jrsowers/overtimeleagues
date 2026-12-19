/** The scheduler pings every minute; this decides whether anything is worth doing. Pure. */
import type { GameRow } from '@/lib/season/status'

export type SyncAction = 'LIVE' | 'ROUTINE' | 'IDLE'
export interface CadenceInput {
  now: Date
  games: Pick<GameRow, 'state' | 'kickoff' | 'final_at'>[]
  lastLive: Date | null
  lastRoutine: Date | null
}
const MIN = 60_000
const since = (d: Date | null, now: Date) => (d ? now.getTime() - d.getTime() : Infinity)

export function decideSync({ now, games, lastLive, lastRoutine }: CadenceInput): {
  action: SyncAction
  reason: string
} {
  const live = games.some((g) => {
    const k = new Date(g.kickoff).getTime(),
      t = now.getTime()
    if (g.state === 'in') return true
    if (g.state === 'pre') return t >= k - 5 * MIN && t <= k + 6 * 60 * MIN
    // Providers keep settling stats after the whistle.
    return Boolean(g.final_at) && t - new Date(g.final_at!).getTime() < 45 * MIN
  })
  if (live)
    return since(lastLive, now) >= 50_000
      ? { action: 'LIVE', reason: 'game in progress or just finished' }
      : { action: 'IDLE', reason: 'live sync just ran' }
  // January and February are the postseason. The rest of the year, just keep the season record honest.
  const m = now.getUTCMonth(),
    every = m <= 1 ? 30 * MIN : 12 * 60 * MIN
  return since(lastRoutine, now) >= every
    ? { action: 'ROUTINE', reason: 'routine refresh due' }
    : { action: 'IDLE', reason: 'nothing due' }
}
