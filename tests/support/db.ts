/** The real migration running in an embedded Postgres, loaded with the finished 2025 postseason. */
import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import season from '../fixtures/season-2025.json'

export async function testDb(year = 2026) {
  const db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, email_confirmed_at timestamptz default now());`)
  // Everything except the scheduler, which needs extensions the embedded Postgres does not have.
  for (const f of readdirSync('supabase/migrations')
    .filter((f) => !f.includes('scheduled_sync'))
    .sort())
    await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'))
  const kick = new Date(Date.now() + 10 * 86_400_000).toISOString()
  await db.query(`insert into seasons (year, first_kickoff, teams_set_at) values ($1, $2, now())`, [year, kick])
  const load = (table: string, cols: string, rows: unknown[]) =>
    db.query(
      `insert into ${table} (year, ${cols}) select $1, ${cols} from jsonb_populate_recordset(null::${table}, $2)`,
      [year, JSON.stringify(rows)],
    )
  await load('playoff_teams', 'team, name, nickname, conference, seed, has_bye', season.playoff_teams)
  await load(
    'players',
    'player_id, full_name, position, team, season_points, season_stats, available',
    season.players.map((p) => ({ ...p, available: true })),
  )
  return { db, year, season }
}

/** A roster that obeys every rule: sixteen slots across all fourteen teams. */
export function legalRoster(): { slot: string; player_id: string }[] {
  const slots = [
      'QB1',
      'QB2',
      'RB1',
      'RB2',
      'RB3',
      'RB4',
      'WR1',
      'WR2',
      'WR3',
      'WR4',
      'TE1',
      'TE2',
      'K1',
      'K2',
      'DEF1',
      'DEF2',
    ],
    teams = season.playoff_teams.map((t) => t.team)
  const used = new Set<string>()
  return slots.map((slot, i) => {
    const pos = slot.replace(/\d/, ''),
      team = teams[i % 14],
      p = season.players
        .filter((x) => x.team === team && x.position === pos && !used.has(x.player_id))
        .sort((a, b) => b.season_points - a.season_points)[0]
    used.add(p.player_id)
    return { slot, player_id: p.player_id }
  })
}
