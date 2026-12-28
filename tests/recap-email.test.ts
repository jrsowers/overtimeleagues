import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PGlite } from '@electric-sql/pglite'
import { testDb } from './support/db'
import { DEMO_RECAPS } from '@/content/demo-recaps'
import { recapEmail } from '@/lib/email/recap-email'
import { approvedEmail, deniedEmail, requestEmail, updateEmail } from '@/lib/email/note-email'
import { sendEmail } from '@/lib/email/resend'
import { civilHour, emailDue } from '@/lib/email/send-recaps'
import { BlockSchema, type RecapBlock } from '@/lib/recap/blocks'
import { literal, plain, spans } from '@/lib/recap/rich'

const games: RecapBlock = {
    type: 'games',
    games: [{ home: 'JAX', away: 'BUF', home_score: 24, away_score: 27, ot: true }],
  },
  table: RecapBlock = {
    type: 'table',
    rows: ['A*B*C', 'Second', 'Third', 'Fourth'].map((name, i) => ({
      rank: i + 1,
      name,
      manager: 'M',
      round: 1,
      total: 100 - i,
      move: null,
    })),
  },
  body = (n: number) =>
    DEMO_RECAPS[n].body.map((b) =>
      b.type === 'scores' ? games : b.type === 'standings' ? table : BlockSchema.parse(b),
    ),
  mail = (over = {}) =>
    recapEmail({
      site: 'https://example.test',
      league: { slug: 'lg', name: 'Us & <Them>' },
      recap: { round: 2, title: DEMO_RECAPS[1].title, summary: DEMO_RECAPS[1].summary, body: body(1), ...over },
      token: 'tok',
    })

describe('recap text', () => {
  it('reads bold and italic, and leaves everything else alone', () => {
    expect(spans('a **b c** d *e*!')).toEqual([
      { text: 'a ' },
      { text: 'b c', bold: true },
      { text: ' d ' },
      { text: 'e', italic: true },
      { text: '!' },
    ])
    expect(plain('2 * 3 * 4')).toBe('2 * 3 * 4')
    expect(plain(`**${literal('A*B*C')}** won`)).toBe('A∗B∗C won')
  })
})

describe('the recap email', () => {
  it('uses the headline as the subject, names the round, and links to the recap before the story starts', () => {
    const m = mail()
    expect(m.subject).toBe(DEMO_RECAPS[1].title)
    expect(m.text).toContain('Divisional recap by Blitz Kensington')
    expect(m.html.indexOf('/l/lg/recaps/2')).toBeLessThan(m.html.indexOf('What’s up'))
    // The preview line comes first, so inboxes show it beside the subject.
    expect(m.html.indexOf('Riley kicks the door in')).toBeLessThan(m.html.indexOf('<h1'))
  })
  it('carries the whole story with no tables or pictures', () => {
    for (const n of [0, 1, 2, 3]) {
      const m = mail({ body: body(n) })
      expect(m.html).not.toMatch(/<table|<img/)
      expect(m.html).not.toContain('**')
      expect(m.text).not.toContain('**')
      for (const b of body(n)) if (b.type === 'paragraph') expect(m.text).toContain(plain(b.text))
      expect(m.text).toContain('- BUF 27, JAX 24 (overtime)')
      expect(m.text).toContain('3. Third')
      expect(m.text).not.toContain('Fourth (M)')
    }
  })
  it('cannot be broken by a league or manager who types HTML', () => {
    const m = mail({ commissioner_note: '<script>x</script>' })
    expect(m.html).not.toContain('<script>')
    expect(m.html).toContain('Us &amp; &lt;Them&gt;')
  })
  it('always offers a way out', () => {
    const m = mail()
    expect(m.html).toContain('https://example.test/email/tok')
    expect(m.text).toContain('https://example.test/email/tok')
    expect(m.headers['List-Unsubscribe']).toBe('<https://example.test/api/email/stop/tok>')
  })
})

describe('when recaps are emailed', () => {
  const noon = new Date('2027-01-12T17:00:00Z'),
    ago = (h: number) => new Date(noon.getTime() - h * 3_600_000).toISOString()
  it('holds an automatic recap for three hours, and sends a written one at once', () => {
    expect(emailDue({ source: 'auto', published_at: ago(1) }, noon)).toBe(false)
    expect(emailDue({ source: 'auto', published_at: ago(4) }, noon)).toBe(true)
    expect(emailDue({ source: 'written', published_at: ago(0) }, noon)).toBe(true)
  })
  it('never sends old news, or anything overnight', () => {
    expect(emailDue({ source: 'written', published_at: ago(73) }, noon)).toBe(false)
    expect(civilHour(new Date('2027-01-12T08:00:00Z'))).toBe(false)
    expect(civilHour(new Date('2027-01-13T02:30:00Z'))).toBe(false)
  })
})

describe('talking to Resend', () => {
  const reply = (status: number, body: unknown) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(body), { status })),
    )
  beforeEach(() => vi.stubEnv('RESEND_API_KEY', 'test'))
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
  it('stops for a spent quota, but not for one bad address', async () => {
    reply(429, { name: 'daily_quota_exceeded' })
    expect(await sendEmail('a@example.test', mail(), 'k')).toEqual({
      ok: false,
      stop: true,
      error: '429 daily_quota_exceeded',
    })
    reply(422, { name: 'validation_error' })
    expect(await sendEmail('a@example.test', mail(), 'k')).toMatchObject({ ok: false, stop: false })
    reply(200, { id: 'x' })
    expect(await sendEmail('a@example.test', mail(), 'k')).toEqual({ ok: true, id: 'x' })
  })
})

describe('a message from the League Manager', () => {
  const m = updateEmail({
    site: 'https://example.test',
    league: { slug: 'lg', name: 'Us & <Them>' },
    update: {
      subject: 'Pay <b>up</b>',
      body: 'One\ntwo\n\n<script>alert(1)</script>',
      author_name: 'Olly "O" Example',
      reply_to: 'olly@example.test',
    },
    fromManager: true,
    token: 'tok',
  })
  it('says who wrote it, escapes what they typed, and offers a way out', () => {
    expect(m.subject).toBe('Us & <Them>: Pay <b>up</b>')
    expect(m.from).toContain('Overtime Leagues')
    expect(m.reply_to).toBe('olly@example.test')
    expect(m.html).toContain('One<br>two')
    expect(m.html).not.toMatch(/<script|<b>/)
    expect(m.text).toContain('From Olly "O" Example, your League Manager')
    expect(m.text).toContain('https://example.test/email/tok')
    expect(m.headers['List-Unsubscribe']).toBe('<https://example.test/api/email/stop/tok>')
  })
  it('tells an approved person their league is ready, and what is missing', () => {
    const to = { name: '<i>Al</i>', email: 'al@example.test', league_name: 'Us & <i>Them</i>', money: 'paid' },
      a = approvedEmail('https://example.test', { ...to, pay_by: ['venmo', 'zelle', 'cash'] })
    expect(a.html).toContain('https://example.test/dashboard')
    expect(a.text).toContain('Us & <i>Them</i> is set up')
    expect(a.text).toContain('add your Venmo and Zelle details')
    expect(approvedEmail('https://example.test', { ...to, pay_by: ['cash'] }).text).not.toContain('League Settings')
    expect(a.html).not.toContain('<i>')
  })
  it('puts the whole request in front of the Super Admin, with both answers and no Reply-To', () => {
    const r = {
        name: 'Al <b>Example</b>',
        email: 'al@example.test',
        proof: 'https://example.test/?a=1&b="2"\n<a href="https://evil.test">Approve Request</a>',
        heard: 'A flyer',
        league_name: 'The Office',
        teams: 12,
        money: 'paid',
        fee_cents: 2000,
        pay_by: ['venmo', 'other'],
        pay_other: 'Beer',
        team_name: 'Al’s Pals',
        signed_in: false,
      },
      m = requestEmail('https://example.test', r, 'tok')
    expect(m.subject).toBe('New League Request From Al <b>Example</b>')
    expect(m.reply_to).toBeUndefined()
    for (const part of [
      'al@example.test (not confirmed yet)',
      r.proof,
      'Heard about us: A flyer',
      'League name: The Office',
      'Number of teams: 12',
      'Free or paid: Paid',
      '$20 ($240 estimated prize pool)',
      'Ways to pay: Venmo, Beer',
      'Yes, as Al’s Pals',
    ])
      expect(m.text).toContain(part)
    expect([...m.html.matchAll(/href="([^"]*)"/g)].map((x) => x[1])).toEqual([
      'https://example.test/request/tok?do=approve',
      'https://example.test/request/tok?do=deny',
    ])
    expect(m.html).not.toMatch(/<b>|evil\.test">/)
  })
  it('turns someone down kindly, and says how to try again', () => {
    const d = deniedEmail('https://example.test', { name: 'Al Example' })
    expect(d.text).toContain('Hi Al,')
    expect(d.text).toContain('https://example.test/start')
  })
})

describe('claim_recap_emails', () => {
  let db: PGlite, recap: string
  const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows,
    claim = async () =>
      (await q<{ r: { email: string }[] }>('select claim_recap_emails($1) r', [recap]))[0].r.map((x) => x.email).sort()
  beforeAll(async () => {
    ;({ db } = await testDb())
    await db.exec(`
      insert into auth.users (email) values ('a@example.test'), ('b@example.test'), ('off@example.test');
      insert into profiles (id) select id from auth.users;
      insert into leagues (slug, name, year, commissioner_id, invite_code)
        select 'test', 'Test', 2026, id, 'x' from auth.users where email = 'a@example.test';
      insert into entries (league_id, user_id, manager_name, team_name, recap_emails)
        select l.id, u.id, 'M', u.email, u.email <> 'off@example.test' from leagues l, auth.users u;
      insert into entries (league_id, manager_name, team_name) select id, 'No account', 'No account' from leagues;
      insert into recaps (league_id, round, title, summary, body) select id, 1, 'Title', 's', '[]' from leagues;`)
    recap = (await q<{ id: string }>('select id from recaps'))[0].id
  })
  it('hands each person out once, skipping anyone who opted out or has no account', async () => {
    expect(await claim()).toEqual(['a@example.test', 'b@example.test'])
    expect(await claim()).toEqual([])
  })
  it('offers a send that never reported back again, but never one that arrived', async () => {
    await db.exec(`update recap_emails set claimed_at = now() - interval '30 minutes';
      update recap_emails set sent_at = now() where entry_id = (select id from entries where team_name = 'a@example.test')`)
    expect(await claim()).toEqual(['b@example.test'])
    await db.exec(`update recap_emails set claimed_at = now() - interval '30 minutes', attempts = 4`)
    expect(await claim()).toEqual([])
  })
  it('is closed to the browser', async () => {
    await expect(
      db.transaction(async (t) => {
        await t.exec('set local role authenticated')
        await t.query('select claim_recap_emails($1)', [recap])
      }),
    ).rejects.toThrow(/permission denied/)
  })
})
