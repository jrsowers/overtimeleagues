import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { legalRoster, testDb } from './support/db'

let db: PGlite, league: string, entry: string, owner: string, player: string
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows
const submit = (picks: unknown, actor = player, override = false) =>
  db.query('select submit_roster($1, $2, $3, $4)', [entry, actor, JSON.stringify(picks), override])
const swap = (i: number, id: string) => legalRoster().map((p, k) => (k === i ? { ...p, player_id: id } : p))

beforeAll(async () => {
  ;({ db } = await testDb())
  const [a, b] = await q<{ id: string }>(
    `insert into auth.users (email) values ('owner@example.test'), ('player@example.test') returning id`,
  )
  owner = a.id
  player = b.id
  await db.query('insert into profiles (id) values ($1), ($2)', [owner, player])
  league = (
    await q<{ id: string }>(
      `insert into leagues (slug, name, year, commissioner_id, invite_code) values ('test', 'Test', 2026, $1, 'x') returning id`,
      [owner],
    )
  )[0].id
  entry = (
    await q<{ id: string }>(
      `insert into entries (league_id, user_id, manager_name, team_name) values ($1, $2, 'P', 'P') returning id`,
      [league, player],
    )
  )[0].id
})

describe('submit_roster', () => {
  it('rejects every kind of illegal roster and stores nothing', async () => {
    const r = legalRoster(),
      third = (
        await q<{ player_id: string }>(
          `select player_id from players where position = 'WR' and team = (select team from players where player_id = $1) and player_id <> all($2) limit 1`,
          [r[0].player_id, r.map((p) => p.player_id)],
        )
      )[0].player_id
    await expect(submit(r.slice(1))).rejects.toThrow('INCOMPLETE')
    await expect(submit([...r.slice(1), r[1]])).rejects.toThrow('INCOMPLETE')
    await expect(submit(swap(1, r[0].player_id))).rejects.toThrow('DUPLICATE_PLAYER')
    await expect(submit(swap(0, 'nobody'))).rejects.toThrow('UNKNOWN_PLAYER')
    await expect(
      submit(r.map((p, i) => ({ ...p, player_id: r[i === 0 ? 2 : i === 2 ? 0 : i].player_id }))),
    ).rejects.toThrow('WRONG_POSITION')
    await expect(submit(swap(7, third))).rejects.toThrow('TEAM_COUNT')
    expect(await q('select * from entry_players')).toHaveLength(0)
  })
  it('only takes a roster from the person who owns it', async () => {
    await expect(submit(legalRoster(), owner)).rejects.toThrow('NOT_ALLOWED')
    await expect(submit(legalRoster(), null as unknown as string)).rejects.toThrow('NOT_ALLOWED')
    await expect(submit(legalRoster(), player, true)).rejects.toThrow('NOT_ALLOWED')
  })
  it('accepts a legal roster, and replaces it on resubmission', async () => {
    await submit(legalRoster())
    await submit(legalRoster())
    expect(await q('select * from entry_players')).toHaveLength(16)
  })
  it('closes an hour before kickoff, except for a commissioner correction', async () => {
    await db.exec(`update seasons set first_kickoff = now() + interval '61 minutes'`)
    await submit(legalRoster())
    await db.exec(`update seasons set first_kickoff = now() + interval '59 minutes'`)
    await expect(submit(legalRoster())).rejects.toThrow('LOCKED')
    await submit(legalRoster(), owner, true)
    expect(await q(`select * from audit_log where action = 'roster.override'`)).toHaveLength(1)
  })
  it('refuses while the field is not set, and after the league is final', async () => {
    await db.exec(`update seasons set teams_set_at = null, first_kickoff = now() + interval '9 days'`)
    await expect(submit(legalRoster())).rejects.toThrow('NOT_OPEN')
    await db.exec(`update seasons set teams_set_at = now(); update leagues set finalized_at = now()`)
    await expect(submit(legalRoster())).rejects.toThrow('LEAGUE_FINAL')
  })
})
describe('browser keys', () => {
  it('can read and call nothing', async () => {
    const tables = await q<{ tablename: string }>(`select tablename from pg_tables where schemaname = 'public'`)
    expect(tables.length).toBeGreaterThan(10)
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`)
      for (const { tablename } of tables)
        await expect(db.query(`select * from public.${tablename}`), `${role} ${tablename}`).rejects.toThrow(
          'permission denied',
        )
      await expect(submit(legalRoster())).rejects.toThrow('permission denied')
      await db.exec('reset role')
    }
  })
})
