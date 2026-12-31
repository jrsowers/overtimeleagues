import { beforeAll, describe, expect, it } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { legalRoster, testDb } from './support/db'

let db: PGlite, league: string, entry: string, owner: string, player: string
const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows
const submit = (picks: unknown, actor = player) =>
  db.query('select submit_roster($1, $2, $3)', [entry, actor, JSON.stringify(picks)])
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
  })
  it('accepts a legal roster, and replaces it on resubmission', async () => {
    await submit(legalRoster())
    await submit(legalRoster())
    expect(await q('select * from entry_players')).toHaveLength(16)
  })
  it('closes an hour before kickoff, for everyone', async () => {
    await db.exec(`update seasons set first_kickoff = now() + interval '61 minutes'`)
    await submit(legalRoster())
    await db.exec(`update seasons set first_kickoff = now() + interval '59 minutes'`)
    await expect(submit(legalRoster())).rejects.toThrow('LOCKED')
    await expect(submit(legalRoster(), owner)).rejects.toThrow('NOT_ALLOWED')
  })
  it('refuses while the field is not set, and after the league is final', async () => {
    await db.exec(`update seasons set teams_set_at = null, first_kickoff = now() + interval '9 days'`)
    await expect(submit(legalRoster())).rejects.toThrow('NOT_OPEN')
    await db.exec(`update seasons set teams_set_at = now(); update leagues set finalized_at = now()`)
    await expect(submit(legalRoster())).rejects.toThrow('LEAGUE_FINAL')
  })
})
describe('once a league starts', () => {
  const start = () =>
    db.exec(`update leagues set finalized_at = null; update seasons set teams_set_at = now(), first_kickoff = now()`)
  it('nothing about it can change, even with full access to the tables', async () => {
    await start()
    for (const change of [
      `name = 'Mine now'`,
      `entry_fee_cents = 5000`,
      `prize_split = '{100}'`,
      `lock_at = now() + interval '1 day'`,
      `lock_at = null, max_teams = 50`,
      `joining_open = false`,
      `payment_methods = '[{"type":"venmo","value":"someone-else"}]'`,
      `payment_note = 'Pay me instead'`,
    ])
      await expect(db.query(`update leagues set ${change}`), change).rejects.toThrow('LOCKED')
    await expect(db.query('delete from leagues')).rejects.toThrow('LOCKED')
    await expect(db.query('delete from entries')).rejects.toThrow('LOCKED')
    await expect(db.query(`delete from entry_players where slot = 'QB1'`)).rejects.toThrow('LOCKED')
    await expect(db.query(`update entry_players set player_id = player_id`)).rejects.toThrow('LOCKED')
    await expect(
      db.query(`insert into entries (league_id, manager_name, team_name) values ($1, 'L', 'Latecomer')`, [league]),
    ).rejects.toThrow('LOCKED')
  })
  it('a payment can be added late but never taken back, and names stay put', async () => {
    await db.exec('update entries set paid = true')
    await expect(db.query('update entries set paid = false')).rejects.toThrow('LOCKED')
    await expect(db.query(`update entries set team_name = 'Other'`)).rejects.toThrow('LOCKED')
    await expect(db.query('update entries set submitted_at = null')).rejects.toThrow('LOCKED')
    await db.exec('update entries set recap_emails = false, user_id = user_id')
  })
  it('messages, payments and the final whistle still work', async () => {
    await db.exec(
      `update leagues set announcement = 'Good luck', finalized_at = now(); update entries set paid = true; update leagues set finalized_at = null`,
    )
  })
  it('an earlier deadline counts, and a finished season can still be reloaded', async () => {
    await db.exec(`update seasons set first_kickoff = now() + interval '5 days'`)
    await db.exec(`update leagues set lock_at = clock_timestamp() + interval '50 milliseconds'`)
    await new Promise((r) => setTimeout(r, 80))
    await expect(db.query('update leagues set lock_at = null')).rejects.toThrow('LOCKED')
    await db.exec(
      `update seasons set is_replay = true; update leagues set lock_at = null; update seasons set is_replay = false`,
    )
  })
})
describe('join_league', () => {
  const join = async (email: string, team: string, code = 'x') => {
    const [{ id }] = await q<{ id: string }>(
      `insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id`,
      [email],
    )
    await db.query('insert into profiles (id) values ($1) on conflict do nothing', [id])
    await db.query('select join_league($1, $2, $3, $4)', [code, id, 'Some One', team])
    return id
  }
  it('lets people in once, and turns away bad links, copied names and a full league', async () => {
    await expect(join('a@example.test', 'A', 'wrong')).rejects.toThrow('NO_INVITE')
    await expect(join('a@example.test', 'p')).rejects.toThrow('entries_team_name_ci')
    await db.exec('update leagues set max_teams = 2')
    await join('a@example.test', 'A')
    await join('a@example.test', 'A again')
    expect(await q('select * from entries')).toHaveLength(2)
    await expect(join('b@example.test', 'B')).rejects.toThrow('FULL')
    // With no limit of its own, a league still stops at fifty.
    await expect(db.exec('update leagues set max_teams = 51')).rejects.toThrow('max_teams')
    await db.exec(`update leagues set max_teams = null;
      insert into entries (league_id, manager_name, team_name) select l.id, 'Filler', 'Filler ' || n
        from leagues l, generate_series(1, 50 - (select count(*) from entries)) n`)
    await expect(join('b@example.test', 'B')).rejects.toThrow('FULL')
    await db.exec(`delete from entries where manager_name = 'Filler'`)
    await db.exec('update leagues set max_teams = null, joining_open = false')
    await expect(join('b@example.test', 'B')).rejects.toThrow('PAUSED')
    await db.exec('update leagues set joining_open = true')
  })
  it('keeps out someone who was removed, and everyone after the start', async () => {
    const [{ user_id }] = await q<{ user_id: string }>(`delete from entries where team_name = 'A' returning user_id`)
    await db.query('insert into removed_members (league_id, user_id) values ($1, $2)', [league, user_id])
    await expect(join('a@example.test', 'A')).rejects.toThrow('REMOVED')
    await db.exec('update seasons set first_kickoff = now()')
    await expect(join('b@example.test', 'B')).rejects.toThrow('LOCKED')
    await db.exec(`update seasons set first_kickoff = now() + interval '5 days'`)
  })
  it('deals each team a character for good, and passes on only the ones left behind', async () => {
    const worn = async () =>
      Object.fromEntries(
        (
          await q<{ team_name: string; mascot: number }>(
            'select team_name, mascot from entries where league_id = $1 order by mascot',
            [league],
          )
        ).map((e) => [e.team_name, e.mascot]),
      )
    await db.exec('begin')
    for (const t of ['C', 'D', 'E']) await join(`${t}@example.test`, t)
    expect(await worn()).toEqual({ P: 0, C: 1, D: 2, E: 3 })
    await db.exec(`delete from entries where team_name = 'C'`)
    expect(await worn()).toEqual({ P: 0, D: 2, E: 3 })
    await join('f@example.test', 'F')
    await join('g@example.test', 'G')
    expect(await worn()).toEqual({ P: 0, F: 1, D: 2, E: 3, G: 4 })
    // Several in one go, as the demo is loaded, and nobody can pick their own.
    await db.exec(`insert into entries (league_id, manager_name, team_name, mascot)
      select id, 'Filler', 'Filler ' || n, 0 from leagues, generate_series(1, 45) n`)
    expect(Object.values(await worn())).toEqual(Array.from({ length: 50 }, (_, i) => i))
    await db.exec('rollback')
  })
  it('a league can be deleted before it starts, with everything in it', async () => {
    await db.exec('begin; delete from leagues')
    expect(await q('select * from entry_players')).toHaveLength(0)
    await db.exec('rollback')
  })
})
describe('five leagues at most', () => {
  const person = async (email: string) => {
      const [{ id }] = await q<{ id: string }>('insert into auth.users (email) values ($1) returning id', [email])
      await db.query('insert into profiles (id) values ($1)', [id])
      return id
    },
    start = (n: number, who: string | null, year = 2026) =>
      db.query(
        `insert into leagues (slug, name, year, commissioner_id, invite_code) values ($1, 'Capped', $2, $3, $1)`,
        [`cap-${n}`, year, who],
      )
  it('runs five and joins five, and each has its own limit', async () => {
    const boss = await person('boss@example.test'),
      fan = await person('fan@example.test')
    for (const n of [1, 2, 3, 4, 5]) await start(n, boss)
    await expect(start(6, boss)).rejects.toThrow('TOO_MANY_RUN')
    await start(6, null)
    const join = (n: number, who: string) =>
      db.query('select join_league($1, $2, $3, $4)', [`cap-${n}`, who, 'Some One', `Team ${who.slice(0, 8)}`])
    for (const n of [1, 2, 3, 4, 5]) {
      await join(n, fan)
      await join(n, boss)
    }
    await expect(join(6, fan)).rejects.toThrow('TOO_MANY_JOINED')
    // Opening a link to a league you are already in is not a sixth league.
    await join(5, fan)
    await db.exec(`delete from leagues where slug = 'cap-1'`)
    await join(6, fan)
  })
  it('needs an account with an email address', async () => {
    const [{ id }] = await q<{ id: string }>('insert into auth.users (email) values (null) returning id')
    await db.query('insert into profiles (id) values ($1)', [id])
    await expect(db.query(`select join_league('cap-2', $1, 'No Mail', 'No Mail')`, [id])).rejects.toThrow('NO_EMAIL')
    await db.exec(`delete from leagues where slug like 'cap-%'`)
  })
})
describe('claim_update_emails', () => {
  const claim = async (cap: number) =>
      (await q<{ c: { entry_id: string; update_id: string }[] }>('select claim_update_emails($1) as c', [cap]))[0].c,
    league = async (slug: string, teams: number) => {
      const [{ id }] = await q<{ id: string }>(
        `insert into leagues (slug, name, year, invite_code) values ($1, 'Mail', 2026, $1) returning id`,
        [slug],
      )
      for (let i = 0; i < teams; i++) await join(slug, `${slug}-${i}@example.test`)
      return id
    },
    join = async (slug: string, email: string) => {
      const [{ id }] = await q<{ id: string }>(
          `insert into auth.users (email) values ($1) on conflict do nothing returning id`,
          [email],
        ),
        who = id
      await db.query('insert into profiles (id) values ($1)', [who])
      await db.query('select join_league($1, $2, $3, $4)', [slug, who, 'Some One', email.slice(0, 30)])
      return who
    },
    post = (id: string) =>
      db.query(`insert into league_updates (league_id, subject, body) values ($1, 'Hi', 'Hi')`, [id])

  it('never passes the daily limit, shares it between leagues, and skips people who joined later', async () => {
    const big = await league('mail-big', 8),
      small = await league('mail-small', 2)
    await post(big)
    await post(small)
    const late = await join('mail-small', 'late@example.test')
    // This clock ticks in milliseconds, so make "later" plain.
    await db.query(`update entries set created_at = now() + interval '1 second' where user_id = $1`, [late])
    const first = await claim(6),
      of = async (slug: string) =>
        (
          await q<{ id: string }>('select e.id from entries e join leagues l on l.id = e.league_id where slug = $1', [
            slug,
          ])
        ).map((e) => e.id),
      little = await of('mail-small')
    expect(first).toHaveLength(6)
    expect(first.filter((p) => little.includes(p.entry_id))).toHaveLength(2)
    // Claimed but not yet sent already counts, so a second run at the same moment gets nothing.
    expect(await claim(6)).toHaveLength(0)
    await db.exec('update update_emails set sent_at = now()')
    expect(await claim(6)).toHaveLength(0)
    // Deleting a league doesn't hand its emails back.
    await db.exec(`delete from leagues where slug = 'mail-small'`)
    expect(await claim(6)).toHaveLength(0)
    await db.exec(`update update_emails set sent_at = now() - interval '25 hours'`)
    expect(await claim(6)).toHaveLength(4)
    await db.exec(`update update_emails set sent_at = now() - interval '25 hours'`)
    expect(await claim(6)).toHaveLength(0)
    await db.exec(`delete from leagues where slug = 'mail-big'`)
  })
})
describe('allow_try', () => {
  it('counts tries, stops at the limit and starts over', async () => {
    const go = async (key = 'k') => (await q<{ ok: boolean }>(`select allow_try($1, 2, 60) ok`, [key]))[0].ok
    expect([await go(), await go(), await go(), await go('other')]).toEqual([true, true, false, true])
    await db.exec(`update rate_limits set resets_at = now()`)
    expect(await go()).toBe(true)
  })
  it('clears out old counts, as the privacy policy says', async () => {
    await db.exec(
      `insert into rate_limits (key, resets_at) values ('old', now() - interval '2 days'), ('recent', now() - interval '2 hours')`,
    )
    await db.query(`select allow_try('someone', 5, 60)`)
    const keys = (await q<{ key: string }>(`select key from rate_limits`)).map((r) => r.key)
    expect(keys).toContain('recent')
    expect(keys).not.toContain('old')
  })
})
describe('visit counts', () => {
  const count = (ad: string, steps: string[]) => db.query(`select count_visit($1, $2)`, [ad, JSON.stringify(steps)]),
    totals = async () => (await q<{ r: Record<string, unknown>[] }>(`select admin_visits() r`))[0].r
  it('adds up each ad and step, and forgets after 90 days', async () => {
    await count('f1', ['visit', 'builder'])
    await count('f1', ['visit'])
    await count('', ['visit'])
    await db.exec(`insert into visit_counts (day, ad, step, n) values (current_date - 100, 'ancient', 'visit', 9)`)
    expect(await totals()).toEqual([
      { ad: 'f1', visit: 2, builder: 1, score: 0, form: 0, asked: 0 },
      { ad: '', visit: 1, builder: 0, score: 0, form: 0, asked: 0 },
    ])
  })
  it('refuses a step or a name it does not know, and lumps made-up ads together', async () => {
    await expect(count('f1', ['paid'])).rejects.toThrow('violates check')
    await expect(count('<b>', ['visit'])).rejects.toThrow('violates check')
    for (let i = 0; i < 110; i++) await count(`junk-${i}`, ['visit'])
    const rows = await totals()
    expect(rows.length).toBeLessThanOrEqual(101)
    expect(rows.find((r) => r.ad === 'other')).toMatchObject({ visit: 12 })
    await count('f1', ['visit'])
    expect((await totals()).find((r) => r.ad === 'f1')).toMatchObject({ visit: 3 })
    await db.exec(`delete from visit_counts`)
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
      await expect(db.query(`select join_league('x', null, 'x', 'x')`)).rejects.toThrow('permission denied')
      await expect(db.query(`select allow_try('x', 1, 1)`)).rejects.toThrow('permission denied')
      await expect(db.query(`select count_visit('x', '[]')`)).rejects.toThrow('permission denied')
      await expect(db.query(`select admin_visits()`)).rejects.toThrow('permission denied')
      await expect(db.query('select admin_leagues(2026)')).rejects.toThrow('permission denied')
      await expect(db.query('select super_admin_emails()')).rejects.toThrow('permission denied')
      await expect(db.query('select * from league_requests')).rejects.toThrow('permission denied')
      await expect(db.query('update profiles set is_super_admin = true')).rejects.toThrow('permission denied')
      await db.exec('reset role')
    }
  })
})
