/** Which round, if any, is waiting for a hand-written recap. Pure. */
import { roundComplete, type GameRow } from '@/lib/season/status'

/** Recaps are never emailed after this long, so there is no hurry to write one later. */
const STALE_MS = 72 * 3_600_000

export function roundToWrite(games: GameRow[], recaps: { round: number; source: string }[], now: Date): number | null {
  const round = [4, 3, 2, 1].find((r) => roundComplete(r, games))
  if (!round || recaps.some((r) => r.round === round && r.source === 'written')) return null
  const ended = games.filter((g) => g.round === round).map((g) => (g.final_at ? new Date(g.final_at).getTime() : NaN)),
    age = now.getTime() - Math.max(...ended)
  return age < STALE_MS ? round : null
}
