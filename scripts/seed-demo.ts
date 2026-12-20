/**
 * Loads the finished 2025 postseason and a league of fictional teams, so every
 * screen can be seen with real data before the 2026 bracket exists.
 *   npm run seed:demo        safe to re-run
 */
import { createClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { JsonValue } from '@/types/json'
import { confirmedField, fetchSeeds } from '@/lib/providers/espn'
import { fetchRoundStats, fetchSeasonStats } from '@/lib/providers/sleeper'
import { ok, syncGames, syncStats, upsertAll } from '@/lib/sync/run'
import type { Stats } from '@/lib/scoring/rules'
import { scoreSeason } from '@/lib/scoring/season'
import { SLOTS, slotPosition, type Position } from '@/lib/season/config'
import { checkRoster } from '@/lib/roster/validate'
import { publishRecaps } from '@/lib/recap/publish'
import { publishWritten } from '@/lib/recap/written'
import { DEMO_RECAPS } from '@/content/demo-recaps'

const YEAR = 2025
const CAST = [
  ['Goal Line Stand', 'Morgan Ellery'],
  ['Sudden Death', 'Riley Castellan'],
  ['The Two-Minute Warnings', 'Casey Thornbury'],
  ['Frozen Tundra', 'Avery Lindqvist'],
  ['Hail Mary Poppins', 'Quinn Abernathy'],
  ['Fourth and Forever', 'Jordan Vasquez-Reed'],
  ['Wild Card Bandits', 'Taylor Okonedo'],
  ['Pick Six Pack', 'Drew Halvorsen'],
  ['Victory Formation', 'Sam Pemberton'],
  ['Blitz Happens', 'Jamie Kowalczyk'],
  ['The Long Snappers', 'Reese Donnelly'],
  ['Wide Right', 'Parker Nakamura'],
]
const PAID_VIA = ['Venmo', 'Zelle', 'Cash', 'PayPal']
let seed = 2025
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296
  return seed / 4294967296
}
const shuffle = <T>(a: T[]) => {
  const b = [...a]
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}

async function main() {
  const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  })
  ok(await db.from('seasons').upsert({ year: YEAR, is_replay: true }), 'season')
  ok(await db.from('seasons').upsert({ year: 2026 }, { ignoreDuplicates: true }), 'season 2026')
  const games = await syncGames(db, YEAR),
    wc = games.filter((g) => g.round === 1),
    field = confirmedField(await fetchSeeds(YEAR), wc)
  if (!field) throw new Error('could not confirm the 2025 field')
  await upsertAll(
    field.map((t) => ({ ...t, year: YEAR })),
    (c) => db.from('playoff_teams').upsert(c),
    'teams',
  )
  ok(
    await db
      .from('seasons')
      .update({ first_kickoff: wc.map((g) => g.kickoff).sort()[0], teams_set_at: wc.map((g) => g.kickoff).sort()[0] })
      .eq('year', YEAR),
    'season',
  )

  const [reg, ...post] = await Promise.all([
    fetchSeasonStats(YEAR),
    ...[1, 2, 3, 4].map((r) => fetchRoundStats(YEAR, r)),
  ])
  const inField = new Set(field.map((t) => t.team)),
    season = new Map(reg.map((s) => [s.player_id, s.stats]))
  // Teams come from postseason box scores: today's player list has since moved on.
  const pool = new Map<
    string,
    {
      player_id: string
      full_name: string
      position: Position
      team: string
      season_points: number
      season_stats: Stats
    }
  >()
  for (const l of post.flat())
    if (l.position && l.team && inField.has(l.team) && !pool.has(l.player_id))
      pool.set(l.player_id, {
        player_id: l.player_id,
        full_name: l.full_name,
        position: l.position,
        team: l.team,
        season_points: scoreSeason(l.position, season.get(l.player_id) ?? {}),
        season_stats: season.get(l.player_id) ?? {},
      })
  await upsertAll(
    [...pool.values()].map((p) => ({ ...p, season_stats: p.season_stats as JsonValue, year: YEAR })),
    (c) => db.from('players').upsert(c),
    'players',
  )
  console.log('games', games.length, 'players', pool.size, 'stat lines', await syncStats(db, YEAR, [1, 2, 3, 4]))

  const league = ok(
    await db
      .from('leagues')
      .upsert(
        {
          slug: 'demo',
          name: 'The Replay League',
          year: YEAR,
          invite_code: `demo-closed-${crypto.randomUUID()}`,
          visibility: 'public',
          entry_fee_cents: 2000,
          finalized_at: '2026-02-09T05:00:00Z',
        },
        { onConflict: 'slug' },
      )
      .select()
      .single(),
    'league',
  )!
  const best = (team: string, pos: Position) =>
    [...pool.values()]
      .filter((p) => p.team === team && p.position === pos)
      .sort((a, b) => b.season_points - a.season_points)
  for (const [team_name, manager_name] of CAST) {
    let top: { picks: { slot: string; player_id: string }[]; value: number } | null = null
    const taste = new Map(field.map((t) => [t.team, 0.6 + rnd() * 0.8]))
    for (let i = 0; i < 400; i++) {
      const extras = shuffle(field).slice(0, 2),
        teams = shuffle([...field, ...extras])
      let value = 0
      const used = new Set<string>()
      const picks = SLOTS.map((slot, k) => {
        const opts = best(teams[k].team, slotPosition(slot)).filter((p) => !used.has(p.player_id)),
          p = opts[rnd() < 0.85 ? 0 : 1] ?? opts[0]
        used.add(p?.player_id ?? '')
        // Defenses sit this out: the hand-written sample recaps are about the rosters picked without them.
        value +=
          (p?.position === 'DEF' ? 0 : (p?.season_points ?? 0)) *
          taste.get(teams[k].team)! *
          (p?.position === 'QB' ? 0.7 : 1)
        return { slot, player_id: p?.player_id ?? '' }
      })
      if ((!top || value > top.value) && checkRoster(picks, pool, field).valid) top = { picks, value }
    }
    if (!top) throw new Error(`no valid roster for ${team_name}`)
    const e = ok(
      await db
        .from('entries')
        .upsert(
          {
            league_id: league.id,
            team_name,
            manager_name,
            submitted_at: '2026-01-10T18:00:00Z',
            paid: true,
            paid_at: '2026-01-09T17:00:00Z',
            paid_via: PAID_VIA[CAST.findIndex(([t]) => t === team_name) % PAID_VIA.length],
            draft: top.picks as unknown as JsonValue,
          },
          { onConflict: 'league_id,team_name' },
        )
        .select('id')
        .single(),
      'entry',
    )!
    ok(await db.from('entry_players').delete().eq('entry_id', e.id), 'clear')
    ok(await db.from('entry_players').insert(top.picks.map((p) => ({ ...p, entry_id: e.id, year: YEAR }))), 'picks')
  }
  // The automatic version first, then Blitz's own words over the top, as a real league would get them.
  console.log('recaps', await publishRecaps(db, league.id))
  for (const [i, draft] of DEMO_RECAPS.entries()) await publishWritten(db, league, i + 1, draft)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
