/**
 * Ingest. Every write is an upsert on provider IDs, so running twice changes
 * nothing. A provider failure leaves the last good data in place.
 */
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { JsonValue } from '@/types/json'
import { confirmedField, fetchOdds, fetchRound, fetchSeeds, type Game } from '@/lib/providers/espn'
import { fetchPlayers, fetchRoundStats, fetchSeasonStats } from '@/lib/providers/sleeper'
import { LOCK_LEAD_MS, ROUNDS } from '@/lib/season/config'
import { scorePlayer } from '@/lib/scoring/rules'
import { scoreSeason } from '@/lib/scoring/season'
import type { Position } from '@/lib/season/config'

export type Db = SupabaseClient<Database>
export function ok<T>(r: { data: T; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`)
  return r.data
}
export async function upsertAll<T>(
  rows: T[],
  write: (chunk: T[]) => PromiseLike<{ error: { message: string } | null }>,
  what: string,
) {
  for (let i = 0; i < rows.length; i += 400) {
    const { error } = await write(rows.slice(i, i + 400))
    if (error) throw new Error(`${what}: ${error.message}`)
  }
}
/** PostgREST caps a response at 1000 rows; page so a long list is never silently cut short. */
export async function readAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  what: string,
): Promise<T[]> {
  const out: T[] = []
  for (let from = 0; ; from += 1000) {
    const rows = ok(await page(from, from + 999), what) ?? []
    out.push(...rows)
    if (rows.length < 1000) return out
  }
}

/** Long id lists overflow the web address they travel in, so ask in batches and gather the answers. */
export async function inBatches<T>(ids: string[], read: (ids: string[]) => Promise<T[]>): Promise<T[]> {
  const out: T[] = []
  for (let i = 0; i < ids.length; i += 100) out.push(...(await read(ids.slice(i, i + 100))))
  return out
}

export async function syncGames(db: Db, year: number): Promise<Game[]> {
  const games = (await Promise.all(ROUNDS.map((r) => fetchRound(year, r.round)))).flat()
  const now = new Date().toISOString()
  const prev = new Map(
    (
      ok(await db.from('games').select('id, final_at, venue, venue_city, odds').eq('year', year), 'games read') ?? []
    ).map((g) => [g.id, g]),
  )
  // Odds are a nicety, so a failure here is ignored, and whatever was saved before stays.
  const late = new Map(
    await Promise.all(
      games
        .filter((g) => !g.odds && !prev.get(g.id)?.odds && g.home && g.away && g.state !== 'pre')
        .map(async (g) => [g.id, await fetchOdds(g).catch(() => null)] as const),
    ),
  )
  await upsertAll(
    games.map((g) => ({
      id: g.id,
      round: g.round,
      kickoff: g.kickoff,
      home: g.home,
      away: g.away,
      home_score: g.home_score,
      away_score: g.away_score,
      state: g.state,
      detail: g.detail,
      winner: g.winner,
      year,
      updated_at: now,
      final_at: g.state === 'post' ? (prev.get(g.id)?.final_at ?? now) : null,
      venue: g.venue ?? prev.get(g.id)?.venue ?? null,
      venue_city: g.venue_city ?? prev.get(g.id)?.venue_city ?? null,
      odds: (g.odds ?? late.get(g.id) ?? prev.get(g.id)?.odds ?? null) as JsonValue | null,
    })),
    (c) => db.from('games').upsert(c),
    'games',
  )
  return games
}

/** Locks in the 14 teams once ESPN publishes the bracket, then keeps first kickoff current until it happens. */
export async function syncField(db: Db, year: number, games: Game[]) {
  const season = ok(await db.from('seasons').select('*').eq('year', year).single(), 'season')!
  const wildCard = games.filter((g) => g.round === 1)
  let teams = season.teams_set_at !== null
  if (!teams) {
    const field = confirmedField(await fetchSeeds(year), wildCard)
    if (!field) return { teams: false, firstKickoff: null }
    await upsertAll(
      field.map((t) => ({ ...t, year })),
      (c) => db.from('playoff_teams').upsert(c),
      'teams',
    )
    teams = true
  }
  // ESPN posts midnight placeholders until kickoff times are announced; a lock built on one would close rosters early.
  // Rosters go public at the lock, so a game postponed after that must not reopen them.
  const lockPassed =
      season.teams_set_at !== null &&
      season.first_kickoff !== null &&
      Date.now() >= new Date(season.first_kickoff).getTime() - LOCK_LEAD_MS,
    started = lockPassed || wildCard.some((g) => g.state !== 'pre')
  const firstKickoff = started
    ? season.first_kickoff
    : wildCard.length === 6 && wildCard.every((g) => g.timeConfirmed)
      ? wildCard.map((g) => g.kickoff).sort()[0]
      : season.first_kickoff
  return { teams, firstKickoff }
}

export async function syncPlayers(db: Db, year: number) {
  const teams = new Set(
    (ok(await db.from('playoff_teams').select('team').eq('year', year), 'teams') ?? []).map((t) => t.team),
  )
  if (!teams.size) return 0
  const [players, season, existing] = await Promise.all([
    fetchPlayers(),
    fetchSeasonStats(year),
    readAll(
      (a, b) => db.from('players').select('player_id').eq('year', year).order('player_id').range(a, b),
      'players read',
    ),
  ])
  const played = new Map(season.filter((s) => s.position).map((s) => [s.player_id, s.stats]))
  const now = new Date().toISOString()
  // Depth chart or production: enough to drop practice-squad noise without hiding anyone draftable.
  const rows = players
    .filter((p) => teams.has(p.team) && (p.position === 'DEF' || played.has(p.player_id) || (p.depth ?? 99) <= 3))
    .map((p) => ({
      year,
      player_id: p.player_id,
      full_name: p.full_name,
      position: p.position,
      team: p.team,
      injury_status: p.injury_status,
      season_points: scoreSeason(p.position, played.get(p.player_id) ?? {}),
      season_stats: (played.get(p.player_id) ?? {}) as JsonValue,
      available: true,
      updated_at: now,
    }))
  // A near-empty answer is a provider fault, not a mass release of players.
  if (rows.length < teams.size * 10) throw new Error(`player list too small: ${rows.length}`)
  await upsertAll(rows, (c) => db.from('players').upsert(c), 'players')
  const current = new Set(rows.map((r) => r.player_id)),
    gone = existing.map((e) => e.player_id).filter((id) => !current.has(id))
  if (gone.length)
    ok(await db.from('players').update({ available: false }).eq('year', year).in('player_id', gone), 'players retire')
  return rows.length
}

export async function syncStats(db: Db, year: number, rounds: number[]) {
  const pool = new Map(
    (
      await readAll(
        (a, b) => db.from('players').select('player_id, position').eq('year', year).order('player_id').range(a, b),
        'pool',
      )
    ).map((p) => [p.player_id, p.position as Position]),
  )
  const now = new Date().toISOString()
  let n = 0
  for (const round of rounds) {
    const lines = (await fetchRoundStats(year, round)).filter((l) => pool.has(l.player_id))
    await upsertAll(
      lines.map((l) => ({
        year,
        round,
        player_id: l.player_id,
        stats: l.stats as JsonValue,
        points: scorePlayer(pool.get(l.player_id)!, l.stats),
        appeared: l.appeared,
        updated_at: now,
      })),
      (c) => db.from('player_stats').upsert(c),
      'stats',
    )
    n += lines.length
  }
  return n
}

export async function runSync(db: Db, year: number, kind: 'live' | 'routine') {
  const detail: Record<string, JsonValue> = {},
    errors: string[] = []
  const step = async <T>(name: string, fn: () => Promise<T>): Promise<T | null> => {
    try {
      const r = await fn()
      if (typeof r === 'number') detail[name] = r
      return r
    } catch (e) {
      errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`)
      return null
    }
  }
  const games = await step('games', () => syncGames(db, year))
  if (games) {
    detail.games = games.length
    if (kind === 'routine') {
      const field = await step('field', () => syncField(db, year, games))
      if (field?.teams) {
        // Open the roster builder only after its player pool exists.
        const count = await step('players', () => syncPlayers(db, year))
        const season = ok(await db.from('seasons').select('teams_set_at').eq('year', year).single(), 'season')!
        await step('season', async () => {
          ok(
            await db
              .from('seasons')
              .update({
                first_kickoff: field.firstKickoff,
                ...(count && !season.teams_set_at ? { teams_set_at: new Date().toISOString() } : {}),
              })
              .eq('year', year),
            'season update',
          )
        })
      }
    }
    const started = [...new Set(games.filter((g) => g.state !== 'pre').map((g) => g.round))].sort()
    // Live: just the round being played. Routine: the last two, to pick up stat corrections.
    const rounds = kind === 'live' ? started.slice(-1) : started.slice(-2)
    if (rounds.length) await step('stats', () => syncStats(db, year, rounds))
  }
  const success = errors.length === 0
  if (!success) detail.errors = errors
  await db.from('sync_runs').insert({ kind, ok: success, detail })
  return { ok: success, kind, detail }
}
