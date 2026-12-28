import { expect, test, type Browser, type Page } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'
import { sendRecapEmails } from '@/lib/email/send-recaps'
import { sendUpdateEmails } from '@/lib/email/send-updates'
import type { Db } from '@/lib/sync/run'
import season from '../fixtures/season-2025.json'
import { auditFn } from '../support/audit'
import { legalRoster } from '../support/db'

const sql = async (q: string) => {
  const r = await fetch('http://127.0.0.1:54399/__sql', { method: 'POST', body: q })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}
const name = (id: string) => season.players.find((p) => p.player_id === id)!.full_name
async function person(browser: Browser, email: string, start = '/') {
  const page = await (await browser.newContext()).newPage()
  await page.goto(start === '/' ? '/login' : start)
  if (start !== '/') await page.getByRole('link', { name: 'Continue with email' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Email me a link' }).click()
  await page.getByLabel('Or enter the code').fill('246810')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL((u) => !u.pathname.startsWith('/login'))
  return page
}
const SIZES = [
  [320, 720, true],
  [390, 844, true],
  [768, 1024, true],
  [1024, 768, false],
  [1440, 900, false],
] as const
/** No sideways scrolling, nothing off screen, every control big enough to tap. */
async function audit(browser: Browser, page: Page, paths: string[]) {
  const state = await page.context().storageState(),
    problems: string[] = []
  await Promise.all(
    SIZES.map(async ([width, height, touch]) => {
      const c = await browser.newContext({
          storageState: state,
          viewport: { width, height },
          hasTouch: touch,
          reducedMotion: 'reduce',
        }),
        p = await c.newPage()
      for (const path of paths) {
        const at = `${path} at ${width}px`,
          status = (await p.goto(path, { waitUntil: 'networkidle' }))?.status() ?? 0
        if (status >= 400) problems.push(`${at}: HTTP ${status}`)
        await p.evaluate(() => document.fonts.ready)
        const skip = p.getByRole('button', { name: 'Skip' })
        if (await skip.isVisible()) await skip.click()
        // SHOTS=1 keeps a phone and a desktop picture of every page, for looking at by eye.
        if (process.env.SHOTS && (width === 390 || width === 1440))
          await p.screenshot({ path: `test-results/shots/${path.replace(/\W+/g, '-')}-${width}.png`, fullPage: true })
        const r = await p.evaluate(auditFn, { minTap: touch ? 44 : 24 })
        for (const o of r.overflows) problems.push(`${at}: off screen: ${o.selector} "${o.text}"`)
        for (const t of r.smallTapTargets) problems.push(`${at}: ${t.w}x${t.h} target: ${t.selector} "${t.text}"`)
        if (r.docScrollWidth > r.viewportWidth + 1) problems.push(`${at}: scrolls sideways`)
      }
      await c.close()
    }),
  )
  expect([...new Set(problems)]).toEqual([])
}
async function build(page: Page, ids: string[]) {
  for (const id of ids) {
    const p = season.players.find((x) => x.player_id === id)!
    await page
      .getByRole('button', { name: new RegExp(`^${p.position}\\b`) })
      .first()
      .click()
    await page.getByPlaceholder('Search by player or team').fill(p.full_name)
    await page.getByRole('button', { name: `Add ${p.full_name}`, exact: true }).click()
  }
  await page.getByPlaceholder('Search by player or team').fill('')
}

test.describe.configure({ mode: 'serial' })
let admin: Page, owner: Page, player: Page, freeloader: Page, league: string, second: string, invite: string
const roster = legalRoster()

test('the homepage saves a name and email once, and says so', async ({ browser }) => {
  const p = await (await browser.newContext()).newPage()
  const join = async (name: string, email: string) => {
    await p.goto('/')
    await p.getByLabel('Name').fill(name)
    await p.getByLabel('Email').fill(email)
    await p.getByRole('button', { name: 'Notify me' }).click()
  }
  await join('Fan One', 'Fan@Example.test')
  await expect(p.getByText('You’re on the list.')).toBeVisible()
  await join('Someone Else', 'fan@example.test')
  await expect(p.getByText('You’re on the list.')).toBeVisible()
  expect(await sql('select name, email from signups')).toEqual([{ name: 'Fan One', email: 'fan@example.test' }])
  await expect(p.getByRole('link', { name: 'See a league in action' })).toHaveCount(0)
  // A script fills in every box, including the one people never see.
  await p.goto('/')
  await p.getByLabel('Name').fill('Bot')
  await p.getByLabel('Email').fill('bot@example.test')
  await p.locator('input[name=website]').evaluate((e: HTMLInputElement) => (e.value = 'https://spam.example'))
  await p.getByRole('button', { name: 'Notify me' }).click()
  await expect(p.getByText('You’re on the list.')).toBeVisible()
  expect(await sql('select * from signups')).toHaveLength(1)
})
test('starting a league takes a request, and only the Super Admin can approve it', async ({ browser }) => {
  owner = await person(browser, 'owner@example.test')
  await owner.goto('/leagues/new')
  await expect(owner).toHaveURL(/\/start$/)
  const p = await (await browser.newContext()).newPage(),
    ask = async (email: string, link: string) => {
      await p.goto('/')
      await p.getByRole('link', { name: 'Request to start an Overtime League' }).click()
      await p.getByLabel('Your name').fill('Olly <b>Example</b>')
      await p.getByLabel('Email').fill(email)
      await p.getByLabel('A link that shows who you are').fill(link)
      await p.getByLabel('How many teams do you expect?').fill('12')
      await p.getByLabel('Yes, there’s an entry fee').check()
      await p.getByLabel('Who’s playing?').fill('The office')
      await p.getByRole('button', { name: 'Send my request' }).click()
    }
  await ask('Owner@Example.test', 'javascript:alert(1)')
  await expect(p.getByText('Paste the full address of the page')).toBeVisible()
  await p.screenshot({ path: 'test-results/request.png', fullPage: true })
  await p.getByLabel('A link that shows who you are').fill('instagram.com/olly')
  await p.getByRole('button', { name: 'Send my request' }).click()
  await expect(p.getByText('Your request is in.')).toBeVisible()
  // Someone else can't rewrite a request that is waiting.
  await ask('owner@example.test', 'https://evil.example/')
  await expect(p.getByText('Your request is in.')).toBeVisible()
  expect(await sql('select email, link, teams, paid, status from league_requests')).toEqual([
    { email: 'owner@example.test', link: 'https://instagram.com/olly', teams: 12, paid: true, status: 'pending' },
  ])
  await ask('nobody@example.test', 'example.com')
  await expect(p.getByText('Your request is in.')).toBeVisible()
  await owner.goto('/start')
  await expect(owner.getByText('Your request is in.')).toBeVisible()
  // Only the address's proven owner can correct a request that is waiting.
  const key = () => sql(`select review_token from league_requests where email = 'owner@example.test'`),
    [first] = await key()
  await owner.getByText('Send it again with different details').click()
  await owner.getByLabel('Your name').fill('Olly <b>Example</b>')
  await owner.getByLabel('A link that shows who you are').fill('instagram.com/olly.example')
  await owner.getByLabel('How many teams do you expect?').fill('12')
  await owner.getByLabel('Yes, there’s an entry fee').check()
  await owner.getByRole('button', { name: 'Send my request' }).click()
  await expect
    .poll(() => sql(`select link, signed_in from league_requests where email = 'owner@example.test'`))
    .toEqual([{ link: 'https://instagram.com/olly.example', signed_in: true }])
  expect((await key())[0].review_token).not.toBe(first.review_token)

  // The page doesn't exist for anyone else, signed in or not.
  expect((await owner.goto('/admin'))?.status()).toBe(404)
  expect((await owner.goto('/admin/signups'))?.status()).toBe(404)
  await p.goto('/admin')
  await expect(p).toHaveURL(/\/login/)
  admin = await person(browser, 'admin@example.test')
  await sql(
    `update profiles set is_super_admin = true where id = (select id from auth.users where email = 'admin@example.test')`,
  )
  // The homepage is the same signed in or out. Leagues live on the dashboard.
  await admin.goto('/')
  await expect(admin.getByText('The season ends.')).toBeVisible()
  await expect(admin.getByRole('link', { name: 'Sign in' })).toHaveCount(0)
  await admin.getByRole('link', { name: 'My dashboard' }).click()
  await expect(admin).toHaveURL(/\/dashboard$/)
  await p.goto('/dashboard')
  await expect(p).toHaveURL(/\/login\?next=%2Fdashboard$/)
  await admin.getByRole('link', { name: 'Super Admin' }).click()
  await expect(admin.getByRole('heading', { name: 'Waiting for you (2)' })).toBeVisible()
  await admin.screenshot({ path: 'test-results/admin.png', fullPage: true })
  const card = (email: string) => admin.getByRole('listitem').filter({ hasText: email })
  await expect(
    card('owner@example.test').getByRole('link', { name: 'https://instagram.com/olly.example' }),
  ).toHaveAttribute('rel', /noopener/)
  await card('nobody@example.test').getByRole('button', { name: 'Deny' }).click()
  await card('owner@example.test').getByRole('button', { name: 'Approve' }).click()
  await expect(admin.getByRole('heading', { name: 'Waiting for you (0)' })).toBeVisible()
  await expect(admin.getByRole('heading', { name: 'Approved to run leagues (1)' })).toBeVisible()
  // Email is switched off in these tests, and the page says so rather than pretending.
  await expect(admin.getByText('Email didn’t send', { exact: true })).toHaveCount(2)
  const list = await admin.context().request.get('/admin/signups')
  expect(await list.text()).toContain('"Fan One","fan@example.test"')
  // Turned down once, they can ask again.
  await ask('nobody@example.test', 'example.com/me')
  await expect(p.getByText('Your request is in.')).toBeVisible()
  // The links in the Super Admin's email work with no sign-in, but opening one decides nothing.
  const waiting = () => sql(`select status, review_token from league_requests where email = 'nobody@example.test'`),
    [{ status, review_token }] = await waiting()
  expect(status).toBe('pending')
  await p.goto(`/request/${review_token}?do=deny`)
  await expect(p.getByRole('button', { name: 'Deny Request' })).toBeVisible()
  await p.goto(`/request/${review_token}?do=approve`)
  await expect(p.getByText('https://example.com/me')).toBeVisible()
  expect((await waiting())[0].status).toBe('pending')
  await p.screenshot({ path: 'test-results/review.png', fullPage: true })
  const late = await p.context().newPage()
  await late.goto(`/request/${review_token}?do=deny`)
  await p.getByRole('button', { name: 'Approve Request' }).click()
  await expect(p.getByRole('heading', { name: 'Approved' })).toBeVisible()
  expect((await waiting())[0].status).toBe('approved')
  // Once it is answered, the other link can't undo it.
  await late.getByRole('button', { name: 'Deny Request' }).click()
  await expect(late.getByRole('heading', { name: 'Approved' })).toBeVisible()
  expect((await waiting())[0].status).toBe('approved')
  await p.goto('/request/00000000-0000-4000-8000-000000000000?do=approve')
  await expect(p.getByText('This link no longer works.')).toBeVisible()
})
test('an approved person creates leagues and plays in them, five at most', async () => {
  await owner.goto('/dashboard')
  await owner.getByRole('link', { name: 'Create a league' }).click()
  await owner.getByLabel('League name').fill('Second League')
  await owner.getByLabel('Entry fee per team').fill('0')
  await owner.getByLabel('Your full name').fill('Olly Example')
  await owner.getByLabel('Your team name').fill('Commish Crew')
  await owner.getByRole('button', { name: 'Create league' }).click()
  await owner.waitForURL(/\/l\/second-league-\w+\/settings/)
  second = owner.url().replace(/.*(\/l\/[^/]+).*/, '$1')
  await expect(owner.getByText('Commish Crew')).toBeVisible()
  await owner.goto('/leagues/new')
  await owner.getByLabel('League name').fill('Test League')
  await owner.getByLabel('How should people pay you?').fill('Pay me at the party')
  await owner.getByLabel('I’m playing in this league too').uncheck()
  await owner.getByRole('button', { name: 'Create league' }).click()
  await owner.waitForURL(/\/l\/test-league-\w+\/settings/)
  const five = `insert into leagues (slug, name, year, commissioner_id, invite_code) select 'filler-' || n, 'Filler ' || n, 2026, (select id from auth.users where email = 'owner@example.test'), 'f' || n from generate_series(1, 3) n`
  await sql(five)
  await owner.goto('/leagues/new')
  await expect(owner.getByText('You’re running 5 leagues')).toBeVisible()
  await sql(`delete from leagues where slug like 'filler-%'`)
  await owner.goto(
    (await sql(`select '/l/' || slug || '/settings' as at from leagues where name = 'Test League'`))[0].at,
  )
  league = owner.url().replace(/.*(\/l\/[^/]+).*/, '$1')
  invite = new URL((await owner.locator('code').textContent())!).pathname
  await expect(owner.getByRole('link', { name: 'Email', exact: true })).toHaveAttribute(
    'href',
    new RegExp(encodeURIComponent(invite)),
  )
  // The deadline can only move once there is something to build.
  await sql(`update seasons set teams_set_at = null where year = 2026`)
  await owner.reload()
  await expect(owner.getByLabel(/Earlier roster deadline/)).toHaveCount(0)
  await sql(`update seasons set teams_set_at = now() where year = 2026`)
})
test('an invite leads through sign-in and back, with the scoring shown', async ({ browser }) => {
  player = await person(browser, 'player@example.test', invite)
  await expect(player).toHaveURL(new RegExp(invite))
  await expect(player.getByText('Extra point missed')).toBeVisible()
  await expect(player.getByText('Pay $10 or your team doesn’t play.')).toBeVisible()
  await expect(player.getByText('Ask them how they’d like to be paid')).toBeVisible()
  await expect(player.getByText('player@example.test')).toBeVisible()
  await player.getByLabel('Your full name').fill('Pat Example')
  await player.getByLabel('Team name').fill('Pat Attack')
  await player.getByLabel(/my team isn’t eligible until I pay \$10/).check()
  await player.getByRole('button', { name: 'Join league' }).click()
  await player.waitForURL(/pay$/)
  freeloader = await person(browser, 'freeloader@example.test', invite)
  await freeloader.getByLabel('Your full name').fill('Lee Example')
  await freeloader.getByLabel('Team name').fill('Free Lunch')
  await freeloader.getByLabel(/my team isn’t eligible until I pay \$10/).check()
  await freeloader.getByRole('button', { name: 'Join league' }).click()
  await freeloader.waitForURL(/pay$/)
})
test('one account moves between leagues without signing in again', async () => {
  await owner.goto(`${league}/rules`)
  await owner.getByRole('button', { name: 'Test League. Switch league' }).click()
  await owner.screenshot({ path: 'test-results/switcher.png' })
  await owner.getByRole('link', { name: /Second League/ }).click()
  await owner.waitForURL(`**${second}/rules`)
  await expect(owner.getByRole('button', { name: 'Second League. Switch league' })).toBeVisible()
  // The player is in one league, and learns nothing about the owner's other one.
  await player.goto(league)
  await player.getByRole('button', { name: 'Test League. Switch league' }).click()
  await expect(player.getByText('You’re not in any other leagues.')).toBeVisible()
  expect((await player.goto(second))?.status()).toBe(404)
})
test('the Super Admin can step into any league', async () => {
  await admin.goto(`${league}/settings`)
  await expect(admin.getByText('You don’t run this league.')).toBeVisible()
  await admin.goto('/admin')
  const row = admin.getByRole('listitem').filter({ hasText: 'Test League' })
  await expect(row.getByText('owner@example.test')).toBeVisible()
  await row.getByRole('button', { name: 'Use Claude' }).click()
  await expect(row.getByText('Claude writes recaps')).toBeVisible()
  await row.getByRole('button', { name: 'Use templates' }).click()
  await expect(row.getByText('Template recaps')).toBeVisible()
})
test('the League Manager messages everyone, and chooses which updates the league gets', async () => {
  await owner.goto(`${league}/settings`)
  await expect(owner.getByText('Goes by email to 2 people')).toBeVisible()
  const send = async (subject: string) => {
    await owner.getByLabel('Subject').fill(subject)
    await owner.getByLabel('Message', { exact: true }).fill('Rosters are due.\n\n<img src=x onerror=alert(1)>')
    await owner.getByRole('button', { name: 'Send to everyone' }).click()
  }
  await send('Read this')
  // Email is off here, and the notice counts what is really going out.
  await expect(owner.getByText('Posted. 0 of 2 emails are going out now.')).toBeVisible()
  await expect(owner.getByLabel('Subject')).toHaveValue('')
  await player.goto(`${league}/recaps`)
  await expect(player.getByText('Read this')).toBeVisible()
  await expect(player.getByText('<img src=x onerror=alert(1)>')).toBeVisible()
  await expect(player.getByText('Blitz is still in hair and makeup')).toBeVisible()
  expect(await player.content()).not.toContain('owner@example.test')

  const db = createClient('http://127.0.0.1:54399', 'e2e-secret', { auth: { persistSession: false } }) as unknown as Db,
    out: string[] = [],
    good = async (to: string) => {
      out.push(to)
      return { ok: true as const, id: 'x' }
    }
  process.env.RESEND_API_KEY = 'test'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3101'
  expect(await sendUpdateEmails(db, undefined, async () => ({ ok: false, stop: true, error: '429' }), 0)).toBe(0)
  expect(await sendUpdateEmails(db, undefined, good, 0)).toBe(2)
  expect(await sendUpdateEmails(db, undefined, good, 0)).toBe(0)
  expect(out.sort()).toEqual(['freeloader@example.test', 'player@example.test'])
  await send('Second')
  await expect(owner.getByLabel('Subject')).toHaveValue('')
  await sql(
    `insert into league_updates (league_id, subject, body, created_at) select id, 'Old', 'Old', now() - interval '9 days' from leagues where name = 'Second League'`,
  )
  await send('Third')
  await expect(owner.getByLabel('Subject')).toHaveValue('')
  await send('Fourth')
  await expect(owner.getByText('Leagues can send 3 messages a day.')).toBeVisible()
  expect(await sql(`select subject from league_updates where subject = 'Fourth'`)).toHaveLength(0)

  // Losing approval ends messages, and asking again doesn't bring them back until it's granted.
  for (const status of ['declined', 'pending']) {
    await sql(`update league_requests set status = '${status}' where email = 'owner@example.test'`)
    await owner.reload()
    await expect(owner.getByText('Messages are turned off for your account.')).toBeVisible()
  }
  await sql(`update league_requests set status = 'approved' where email = 'owner@example.test'`)
  await owner.reload()
  await expect(owner.getByText('Emailed to 2.')).toBeVisible()

  const choose = async (label: RegExp) => {
    await owner.getByLabel(label).check()
    await owner.getByRole('button', { name: 'Save updates' }).click()
    await expect(owner.getByText('Saved.')).toBeVisible()
    await owner.reload()
  }
  await choose(/^Only automatic/)
  await expect(owner.getByRole('button', { name: 'Send to everyone' })).toHaveCount(0)
  await choose(/^Only mine/)
  await player.reload()
  await expect(player.getByRole('heading', { name: 'League Updates' })).toBeVisible()
  await expect(player.getByText('Blitz')).toHaveCount(0)
  await choose(/^Both/)
})
test('someone who was removed cannot use the same link to come back', async ({ browser }) => {
  const crasher = await person(browser, 'crasher@example.test', invite),
    join = async () => {
      await crasher.getByLabel('Your full name').fill('Party Crasher')
      await crasher.getByLabel('Team name').fill('Crashers')
      await crasher.getByLabel(/my team isn’t eligible until I pay \$10/).check()
      await crasher.getByRole('button', { name: 'Join league' }).click()
    }
  await crasher.getByLabel('Your full name').fill('Party Crasher')
  await crasher.getByLabel('Team name').fill('PAT ATTACK')
  await crasher.getByLabel(/my team isn’t eligible until I pay \$10/).check()
  await crasher.getByRole('button', { name: 'Join league' }).click()
  await expect(crasher.getByText('Another team already has that name.')).toBeVisible()
  await join()
  await crasher.waitForURL(/pay$/)
  await owner.goto(`${league}/settings`)
  const row = owner.getByRole('listitem').filter({ hasText: 'Crashers' })
  await row.getByRole('button', { name: 'Remove' }).click()
  await row.getByRole('button', { name: 'Remove for good' }).click()
  await expect(row).toHaveCount(0)
  await owner.screenshot({ path: 'test-results/settings.png', fullPage: true })
  expect((await crasher.goto(league))?.status()).toBe(404)
  await crasher.goto(invite)
  await join()
  await expect(crasher.getByText('You were removed from this league.')).toBeVisible()
})
test('the owner lists ways to pay, a player follows one, and only the owner can record it', async () => {
  await owner.goto(`${league}/settings`)
  await owner.getByLabel('Venmo username').fill('https://venmo.com/test-owner')
  await owner.getByLabel('Cash App $cashtag').fill('https://evil.example/join/1')
  await owner.getByRole('button', { name: 'Save fee and prizes' }).click()
  await expect(owner.getByText('That doesn’t look like a $cashtag.')).toBeVisible()
  await owner.getByLabel('Cash App $cashtag').fill('https://cash.app/$testowner')
  await owner.getByRole('button', { name: 'Save fee and prizes' }).click()
  await expect(owner.getByText('Entry fee and prizes saved.')).toBeVisible()

  // Whoever opens the invite now is told what it costs and how to pay it.
  await owner.goto(invite)
  await expect(owner.getByText('payment methods: Venmo or Cash App.')).toBeVisible()
  await owner.goto(`${league}/settings`)
  await player.goto(`${league}/pay`)
  await expect(player.getByText('No payment, no points.')).toBeVisible()
  await expect(player.getByRole('link', { name: 'Pay $10 with Cash App' })).toHaveAttribute(
    'href',
    'https://cash.app/$testowner/10.00',
  )
  await expect(player.getByRole('link', { name: 'Pay $10 with Venmo' })).toHaveAttribute(
    'href',
    /^https:\/\/venmo\.com\/test-owner\?txn=pay&amount=10\.00&note=Pat%20Attack/,
  )
  await player.getByLabel('How did you pay?').selectOption('Venmo')
  await player.getByRole('button', { name: 'I’ve paid' }).click()
  await expect(player.getByText('Waiting on your League Manager.')).toBeVisible()
  expect(await sql('select paid from entries where paid')).toHaveLength(0)

  await owner.reload()
  const row = owner.getByRole('listitem').filter({ hasText: 'Pat Attack' })
  await expect(row.getByText('Says they paid by Venmo')).toBeVisible()
  await row.getByText('Record payment', { exact: true }).click()
  await row.getByRole('button', { name: 'Record payment for Pat Attack' }).click()
  await expect(owner.getByText('1 of 2 paid, $10 collected')).toBeVisible()
  await player.reload()
  await expect(player.getByRole('heading', { name: 'You’re paid up' })).toBeVisible()
})
test('a third player from one team turns red and blocks submitting', async () => {
  const bills = season.players
    .filter((p) => p.team === 'BUF' && ['RB', 'WR', 'QB'].includes(p.position))
    .sort((a, b) => b.season_points - a.season_points)
    .slice(0, 3)
    .map((p) => p.player_id)
  await player.goto(`${league}/roster`)
  await build(player, bills)
  await expect(player.getByText('Buffalo Bills: 3/2')).toBeVisible()
  await expect(player.getByRole('button', { name: /Buffalo Bills.*3\/2.*too many/ })).toBeVisible()
  await expect(player.getByRole('button', { name: 'Submit roster' })).toBeDisabled()
  await player.screenshot({ path: 'test-results/builder-over.png' })
  for (const id of bills)
    await player
      .getByRole('button', { name: `Remove ${name(id)}` })
      .first()
      .click()
})
test('the team row narrows the list, and one tap clears the roster', async () => {
  const bears = player.getByRole('button', { name: 'CHI, Chicago Bears', exact: true })
  await player.getByRole('button', { name: 'All', exact: true }).first().click()
  await bears.click()
  await expect(bears).toHaveAttribute('aria-pressed', 'true')
  const add = player.getByRole('button', { name: /^Add / })
  await add.first().click()
  await add.first().click()
  const remove = player.getByRole('button', { name: /^Remove / })
  expect(await remove.count()).toBeGreaterThan(1)
  await player.getByRole('button', { name: 'Clear selections' }).click()
  await expect(remove).toHaveCount(0)
  await player.getByRole('button', { name: 'Undo clear' }).click()
  expect(await remove.count()).toBeGreaterThan(1)
  await player.getByRole('button', { name: 'Clear selections' }).click()
  await bears.click()
})
test('a legal roster submits, survives a reload, and flags later changes', async () => {
  await build(
    player,
    roster.map((r) => r.player_id),
  )
  await player.getByRole('button', { name: 'Submit roster' }).click()
  await expect(player.getByText('Your roster is in.')).toBeVisible()
  expect(await sql('select * from entry_players')).toHaveLength(16)
  await player.reload()
  await expect(player.getByText('Your roster is in.')).toBeVisible()
  await player
    .getByRole('button', { name: `Remove ${name(roster[0].player_id)}` })
    .first()
    .click()
  await expect(player.getByText('Draft saved')).toBeVisible()
  await player.reload()
  await expect(player.getByText('You have changes you haven’t submitted.')).toBeVisible()
  expect(await sql('select * from entry_players')).toHaveLength(16)
  await player.getByRole('button', { name: 'Go back to it' }).click()
  await expect(player.getByText('Your roster is in.')).toBeVisible()
  await expect(player.getByText('Draft saved')).toBeVisible()
})
test('nobody sees a roster before lock, and outsiders see nothing at all', async ({ browser }) => {
  const [{ id }] = await sql(`select id from entries where team_name = 'Pat Attack'`),
    responses: string[] = []
  expect((await owner.goto(`${league}/team/${id}`))?.status()).toBe(404)
  for (const p of ['', '/settings', '/recaps']) {
    await owner.goto(league + p)
    responses.push(await owner.content())
  }
  for (const r of roster.slice(0, 12)) expect(responses.join()).not.toContain(name(r.player_id))
  expect(responses.join()).not.toContain('player@example.test')
  // The Super Admin gets no further than the League Manager does.
  expect((await admin.goto(`${league}/team/${id}`))?.status()).toBe(404)
  const seen: string[] = []
  for (const p of [league, `${league}/settings`, `${league}/recaps`, '/admin']) {
    await admin.goto(p)
    seen.push(await admin.content())
  }
  for (const r of roster.slice(0, 12)) expect(seen.join()).not.toContain(name(r.player_id))
  // Only the League Manager ever sees the invite link, and page scripts never see the session.
  for (const p of ['', '/roster', '/recaps', '/rules', '/pay']) {
    await player.goto(league + p)
    expect(await player.content(), p).not.toContain(invite.split('/').pop())
  }
  expect(await player.evaluate(() => document.cookie)).toBe('')
  expect((await player.goto(`${league}/settings`))?.status()).toBe(404)
  const outsider = await person(browser, 'outsider@example.test')
  for (const p of ['', '/roster', '/pay', '/settings', `/team/${id}`])
    expect((await outsider.goto(league + p))?.status(), p).toBe(404)
  const anon = await (await browser.newContext()).newPage()
  await anon.goto(league)
  await expect(anon).toHaveURL(/\/login/)
})
test('pages before lock fit every screen', async ({ browser }) => {
  test.setTimeout(180_000)
  const guest = await (await browser.newContext()).newPage()
  const [{ review_token }] = await sql(
    `insert into league_requests (email, name, link, teams, paid, note) values ('wide@example.test', 'Wide Example', 'https://example.com/${'long'.repeat(20)}', 10, false, 'Friends') returning review_token`,
  )
  // Two at a time: the stand-in database answers one question at a time, and more than this times out.
  await Promise.all([
    audit(browser, guest, ['/', '/login', '/start', `/request/${review_token}?do=approve`]),
    audit(browser, owner, ['/leagues/new', `${league}/settings`]),
  ])
  await Promise.all([
    audit(browser, player, [
      '/',
      '/dashboard',
      '/rules',
      invite,
      league,
      `${league}/roster`,
      `${league}/recaps`,
      `${league}/rules`,
    ]),
    audit(browser, admin, ['/admin', '/dashboard', '/leagues/new']),
  ])
  await audit(browser, freeloader, [`${league}/pay`, `${league}/roster`, league])
})

test('the roster builder calls out injuries and byes', async () => {
  const hurt = ['IR', 'Out', 'Questionable'] as const
  for (const [i, status] of hurt.entries())
    await sql(
      `update players set injury_status = '${status}' where player_id = '${roster[i].player_id}' and year = 2026`,
    )
  await player.goto(`${league}/roster`)
  await player.getByRole('group', { name: 'Position' }).getByRole('button', { name: 'All' }).click()
  for (const [i, status] of hurt.entries()) {
    await player.getByPlaceholder('Search by player or team').fill(name(roster[i].player_id))
    await expect(
      player
        .getByRole('region', { name: 'Available players' })
        .getByRole('listitem')
        .filter({ hasText: name(roster[i].player_id) })
        .getByText(status, { exact: true }),
    ).toBeVisible()
  }
  await expect(player.getByText(/Injury statuses were last updated/)).toBeVisible()
  await player.getByPlaceholder('Search by player or team').fill('')
  await expect(player.getByText('Round 1 Bye').first()).toBeVisible()
})
test('at lock the board opens, the builder closes and the intro plays once', async () => {
  await player.goto(`${league}/roster`)
  await player
    .getByRole('button', { name: `Remove ${name(roster[0].player_id)}` })
    .first()
    .click()
  const rows = JSON.stringify(
      season.games.filter((g) => g.round === 1).map((g) => ({ ...g, detail: null })),
    ).replaceAll("'", "''"),
    stats = JSON.stringify(season.player_stats.filter((s) => s.round === 1)).replaceAll("'", "''")
  await sql(
    `insert into games (id, year, round, kickoff, home, away, home_score, away_score, state, winner) select id, 2026, round, now() - interval '1 hour', home, away, home_score, away_score, state, winner from jsonb_populate_recordset(null::games, '${rows}')`,
  )
  await sql(`update games set venue = 'Mercedes-Benz Stadium', venue_city = 'East Rutherford, NJ',
    odds = jsonb_build_object('favorite', home, 'spread', 13.5, 'over_under', 44.5, 'home_ml', -1000, 'away_ml', 1200, 'source', 'DraftKings')`)
  await sql(
    `insert into player_stats (year, round, player_id, stats, points, appeared) select 2026, round, player_id, stats, points, appeared from jsonb_populate_recordset(null::player_stats, '${stats}')`,
  )
  // Free Lunch copies a good roster but never pays.
  await sql(
    `insert into entry_players (entry_id, slot, player_id, year) select (select id from entries where team_name = 'Free Lunch'), slot, player_id, year from entry_players`,
  )
  await sql(`update entries set submitted_at = now() where team_name = 'Free Lunch'`)
  await sql(`update seasons set first_kickoff = now()`)
  await player.waitForTimeout(1200)
  await expect(player.getByText('Rosters are locked')).toBeVisible()
  await player.goto(`${league}/roster`)
  await expect(player.getByRole('dialog', { name: 'Divisional round' })).toBeVisible()
  await expect(player.getByText('still alive').first()).toBeVisible()
  // Left alone it would be gone in four seconds.
  await player.getByRole('button', { name: 'Pause' }).click()
  await player.waitForTimeout(4500)
  await expect(player.getByRole('dialog')).toBeVisible()
  await player.getByRole('button', { name: 'Play' }).click()
  await expect(player.getByRole('dialog')).toBeHidden({ timeout: 6000 })
  await player.reload({ waitUntil: 'networkidle' })
  await expect(player.getByRole('dialog')).toHaveCount(0)
  await expect(player.getByText(name(roster[0].player_id)).first()).toBeVisible()
  const want =
    roster.reduce(
      (t, r) =>
        t +
        Math.round((season.player_stats.find((s) => s.round === 1 && s.player_id === r.player_id)?.points ?? 0) * 100),
      0,
    ) / 100
  await player.goto(league)
  await expect(player.getByRole('row', { name: /Pat Attack/ })).toContainText(want.toFixed(1))
})
test('an unpaid team does not count after kickoff, until a late payment is confirmed', async () => {
  await owner.goto(`${league}/settings`)
  const skip = owner.getByRole('button', { name: 'Skip' })
  await skip
    .waitFor({ timeout: 3000 })
    .then(() => skip.click())
    .catch(() => {})
  await player.goto(league)
  await expect(player.getByRole('row', { name: /Free Lunch/ })).toHaveCount(0)
  await expect(player.getByText('Not eligible:')).toBeVisible()
  await freeloader.goto(`${league}/roster`)
  await expect(freeloader.getByText('Your team isn’t eligible.')).toBeVisible()
  const row = owner.getByRole('listitem').filter({ hasText: 'Free Lunch' })
  await row.getByText('Record payment', { exact: true }).click()
  await row.getByLabel('How it arrived').selectOption('Cash')
  await row.getByLabel(/reached me before kickoff/).check()
  await row.getByRole('button', { name: 'Record payment for Free Lunch' }).click()
  await expect(owner.getByText('2 of 2 paid, $20 collected')).toBeVisible()
  await expect(owner.getByText('Payment recorded after kickoff')).toBeVisible()
  await player.reload()
  await expect(player.getByRole('row', { name: /Free Lunch/ })).toBeVisible()
})
test('once the league starts, nobody can change a roster or a setting', async () => {
  const [{ id }] = await sql(`select id from entries where team_name = 'Pat Attack'`),
    saved = async () =>
      JSON.stringify(
        await sql(`select name, entry_fee_cents, lock_at, prize_split, payment_methods from leagues order by name`),
      ),
    before = await saved()
  await owner.goto(`${league}/settings`)
  await expect(owner.getByText('The league has started, so its settings are locked.')).toBeVisible()
  await owner.screenshot({ path: 'test-results/settings-locked.png', fullPage: true })
  for (const b of ['Save fee and prizes', 'Save details'])
    await expect(owner.getByRole('button', { name: b })).toBeDisabled()
  for (const gone of ['Remove', 'Correct roster', 'Add adjustment', 'New link', 'Delete for good'])
    await expect(owner.getByRole('button', { name: gone, exact: true })).toHaveCount(0)
  expect((await owner.goto(`${league}/settings/roster/${id}`))?.status()).toBe(404)
  // Someone who knows their way around a browser switches the form back on. The server still says no.
  await owner.goto(`${league}/settings`)
  await owner.evaluate(() => document.querySelectorAll('fieldset').forEach((f) => (f.disabled = false)))
  await owner.getByLabel('League name').fill('Rigged League')
  await owner.getByRole('button', { name: 'Save details' }).click()
  await expect(owner.getByText('so its settings are locked.')).toHaveCount(2)
  await owner.getByLabel('Entry fee per team').fill('500')
  await owner.getByRole('button', { name: 'Save fee and prizes' }).click()
  await expect(owner.getByText('so its settings are locked.')).toHaveCount(3)
  expect(await saved()).toBe(before)
  // Talking is still allowed.
  await owner.getByLabel('Pinned to the top of the Leaderboard').fill('Good luck, everyone')
  await owner.getByRole('button', { name: 'Post announcement' }).click()
  await expect(owner.getByText('Announcement posted.')).toBeVisible()
  await player.goto(league)
  await expect(player.getByText('Good luck, everyone')).toBeVisible()
  await expect(player.getByText('Payment recorded after kickoff:')).toBeVisible()
  await owner.goto('/leagues/new')
  await expect(owner.getByText('new leagues are closed until next season')).toBeVisible()
})
test('the leaderboard names everyone, shows the games and sorts both ways', async () => {
  // Both teams hold the same 16 players. Drop one scorer so there is an order to check.
  await sql('alter table entry_players disable trigger entry_players_guard')
  await sql(
    `delete from entry_players where entry_id = (select id from entries where team_name = 'Free Lunch') and player_id = (select s.player_id from player_stats s join entry_players ep on ep.player_id = s.player_id and ep.year = s.year where s.round = 1 order by s.points desc limit 1)`,
  )
  await sql('alter table entry_players enable trigger entry_players_guard')
  await player.goto(league)
  const teams = () => player.getByRole('table').getByRole('link').allInnerTexts(),
    heading = player.getByRole('columnheader', { name: 'Wild Card' })
  await expect(player.getByRole('table')).toContainText('Pat Example')
  await expect(player.getByRole('table')).toContainText('Lee Example')
  await expect(player.getByRole('columnheader')).toContainText([
    'Place',
    'Team',
    'Wild Card',
    'Divisional',
    'Conference',
    'Super Bowl',
    'Players Left',
    'Total Points',
  ])
  await heading.getByRole('button').click()
  await expect(heading).toHaveAttribute('aria-sort', 'descending')
  const down = await teams()
  await heading.getByRole('button').click()
  await expect(heading).toHaveAttribute('aria-sort', 'ascending')
  expect(down[0]).toContain('Pat Attack')
  expect(await teams()).toEqual([...down].reverse())
  await expect(player.getByText('Latest recap')).toHaveCount(0)
  // Rank, mascot, team and manager. Trophies wait for the Super Bowl.
  await expect(player.getByRole('table').getByRole('img', { name: /place$/ })).toHaveCount(0)
  const games = player
    .getByRole('region', { name: 'Divisional games' })
    .or(player.getByRole('region', { name: 'Wild Card games' }))
  if (await games.count()) {
    await expect(games.getByText('Mercedes-Benz Stadium').first()).toBeVisible()
    await expect(games.getByText(/by 13\.5/).first()).toBeVisible()
    await expect(games.getByText('44.5').first()).toBeVisible()
    await expect(games.getByText('FINAL').first()).toBeVisible()
    await expect(player.getByText('DraftKings')).toHaveCount(0)
  }
})
test('pages after lock fit every screen', async ({ browser }) => {
  test.setTimeout(180_000)
  const [{ id }] = await sql(`select id from entries where team_name = 'Pat Attack'`)
  await audit(browser, player, [league, `${league}/roster`, `${league}/pay`])
  await audit(browser, owner, [`${league}/settings`, `${league}/team/${id}`])
})
test('sign-in links wait for a tap, and bad ones or off-site returns go nowhere', async ({ browser }) => {
  const p = await (await browser.newContext()).newPage()
  await p.goto('/auth/confirm?token_hash=expired-token-hash-000000&next=/rules')
  await p.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(p.getByText('has expired or was already used')).toBeVisible()
  await p.goto(
    `/auth/confirm?token_hash=${encodeURIComponent('valid-token-hash-for:link@example.test')}&next=${encodeURIComponent('/.//evil.example')}`,
  )
  await p.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(p.getByRole('heading', { name: 'My leagues' })).toBeVisible()
  expect(new URL(p.url()).host).toBe('localhost:3101')
})
test('the stock email link signs in the browser that asked, and no other', async ({ browser }) => {
  const link = `/auth/confirm?code=${encodeURIComponent('valid-code-for:stock@example.test')}&next=/rules`
  const asked = await (await browser.newContext()).newPage()
  await asked.goto('/login')
  await asked.getByLabel('Email').fill('stock@example.test')
  await asked.getByRole('button', { name: 'Email me a link' }).click()
  await expect(asked.getByText('for your sign-in link')).toBeVisible()
  const other = await (await browser.newContext()).newPage()
  await other.goto(link)
  await other.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(other.getByText('opened in a different browser')).toBeVisible()
  await asked.goto(link)
  await asked.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(asked).toHaveURL(/\/rules$/)
})
test('each recap is emailed once, survives a spent quota, and can be stopped', async ({ browser, request }) => {
  await sql(`insert into recaps (league_id, round, title, summary, body, source)
    select id, 1, 'A headline', 'A preview', '[{"type":"paragraph","text":"What’s up, **Sportsfans**?!"},{"type":"list","items":["One *thing*"]},{"type":"paragraph","text":"Bye"}]', 'written' from leagues where name = 'Test League'`)
  const db = createClient('http://127.0.0.1:54399', 'e2e-secret', { auth: { persistSession: false } }) as unknown as Db,
    noon = new Date(),
    out: string[] = [],
    good = async (to: string) => {
      out.push(to)
      return { ok: true as const, id: 'x' }
    }
  // Midday Eastern, whatever time the tests run.
  noon.setUTCHours(17, 0, 0, 0)
  await sql(`update recaps set published_at = '${noon.toISOString()}'`)
  process.env.RESEND_API_KEY = 'test'
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3101'
  expect(await sendRecapEmails(db, noon, async () => ({ ok: false, stop: true, error: '429' }), 0)).toBe(0)
  expect(await sendRecapEmails(db, noon, good, 0)).toBe(2)
  expect(await sendRecapEmails(db, noon, good, 0)).toBe(0)
  expect(new Set(out).size).toBe(2)

  // Opening the link changes nothing. The button does, with nobody signed in.
  const [{ email_token }] = await sql(`select email_token from entries where team_name = 'Pat Attack'`),
    anyone = await (await browser.newContext()).newPage(),
    saved = async () => (await sql(`select recap_emails from entries where team_name = 'Pat Attack'`))[0].recap_emails
  await anyone.goto(`/api/email/stop/${email_token}`)
  await expect(anyone.getByRole('heading', { name: 'League emails are on' })).toBeVisible()
  expect(await saved()).toBe(true)
  await anyone.getByRole('button', { name: 'Stop league emails' }).click()
  await expect(anyone.getByRole('heading', { name: 'League emails are off' })).toBeVisible()
  // The link alone can't turn them back on. League Managers see it quoted in replies.
  await anyone.getByRole('button', { name: 'Send me league emails' }).click()
  await expect(anyone.getByText('Sign in first')).toBeVisible()
  expect(await saved()).toBe(false)
  await player.goto(`${league}/recaps`)
  await player.getByRole('button', { name: 'Send me league emails' }).click()
  await expect(player.getByRole('heading', { name: 'League emails are on' })).toBeVisible()
  expect((await (await request.post(`/api/email/stop/${email_token}`)).json()).ok).toBe(true)
  expect(await saved()).toBe(false)
  expect((await (await request.post('/api/email/stop/not-a-token')).json()).ok).toBe(false)
  await anyone.goto('/email/not-a-token')
  await expect(anyone.getByText('no longer works')).toBeVisible()

  await player.goto(`${league}/recaps/1`)
  await expect(player.locator('strong', { hasText: 'Sportsfans' })).toBeVisible()
  await audit(browser, player, [`${league}/recaps`, `${league}/recaps/1`, `/email/${email_token}`])
})
test('the sync endpoint needs its secret', async ({ request }) => {
  expect((await request.get('/api/cron/sync')).status()).toBe(401)
  expect((await request.get('/api/cron/sync', { headers: { authorization: 'Bearer wrong-cron' } })).status()).toBe(401)
})
