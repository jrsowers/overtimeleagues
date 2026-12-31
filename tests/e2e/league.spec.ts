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
  await page.getByRole('button', { name: 'Send Me A Sign In Link' }).click()
  await page.getByLabel('Six-digit code').fill('246810')
  await page.getByRole('button', { name: 'Sign In', exact: true }).click()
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

test('the homepage leads to starting a league or signing in', async ({ browser }) => {
  const p = await (await browser.newContext()).newPage()
  await p.goto('/')
  await expect(p.getByRole('textbox')).toHaveCount(0)
  await expect(p.getByRole('link', { name: 'Start A League' })).toHaveCount(2)
  for (const [i, name, to] of [
    [0, 'Start A League', '/start'],
    [1, 'Start A League', '/start'],
    [0, 'Sign In', '/login'],
  ] as const) {
    await p.goto('/')
    await p.getByRole('link', { name }).nth(i).click()
    await expect(p).toHaveURL(new RegExp(`${to}$`))
  }
})
test('the intro video downloads only when someone asks for it, and closing it stops it', async ({ browser }) => {
  for (const [shape, width, height] of [
    ['wide', 1440, 900],
    ['tall', 390, 844],
    ['tall', 320, 568],
    ['wide', 844, 390],
  ] as const) {
    const p = await (await browser.newContext({ viewport: { width, height } })).newPage(),
      asked: string[] = []
    p.on('request', (r) => r.url().includes('/video/') && asked.push(r.url()))
    await p.goto('/')
    const button = p.getByRole('button', { name: 'Watch How It Works' }),
      box = p.getByRole('dialog', { name: 'How It Works' }),
      video = box.locator('video')
    await expect(button).toBeVisible()
    await button.screenshot({ path: `test-results/video-button-${width}.png` })
    await p.waitForLoadState('networkidle')
    expect(asked).toEqual([])
    await button.click()
    await expect(video).toHaveAttribute('src', `/video/how-it-works-${shape}.mp4`)
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2)
    // The file itself is served as a video, in parts, so people can skip ahead.
    const part = await p.request.get(`/video/how-it-works-${shape}.mp4`, { headers: { range: 'bytes=0-99' } })
    expect([part.status(), part.headers()['content-type']]).toEqual([206, 'video/mp4'])
    // Everything fits on the screen at once.
    for (const part of [video, box.getByRole('link', { name: 'Start A League' }), box.getByRole('button')])
      await expect(part).toBeInViewport({ ratio: 1 })
    await p.screenshot({ path: `test-results/video-${width}.png` })
    await box.getByRole('button', { name: 'Close' }).click()
    await expect(p.locator('video')).toHaveCount(0)
    await expect(button).toBeFocused()
    await button.click()
    await p.keyboard.press('Escape')
    await expect(p.locator('video')).toHaveCount(0)
    await p.context().close()
  }
})
test('the video has its own page to share, with a picture for the link', async ({ browser }) => {
  for (const [shape, width, height] of [
    ['wide', 1440, 900],
    ['tall', 390, 844],
    ['wide', 844, 390],
  ] as const) {
    const p = await (await browser.newContext({ viewport: { width, height } })).newPage(),
      asked: string[] = []
    p.on('request', (r) => r.url().endsWith('.mp4') && asked.push(r.url()))
    await p.goto('/intro', { waitUntil: 'networkidle' })
    expect(asked).toEqual([])
    await p.screenshot({ path: `test-results/intro-${width}.png` })
    const start = p.getByRole('link', { name: 'Start A League' }),
      video = p.locator('video')
    // A phone held sideways scrolls a little to reach the button.
    if (height > 400) await expect(start).toBeInViewport({ ratio: 1 })
    await p.getByRole('button', { name: 'Play Video' }).click()
    await expect(video).toHaveAttribute('src', `/video/how-it-works-${shape}.mp4`)
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2)
    await expect(video).toBeInViewport({ ratio: 1 })
    const picture = (await p.locator('meta[property="og:image"]').getAttribute('content'))!,
      got = await p.request.get(picture)
    expect([got.status(), got.headers()['content-type']]).toEqual([200, 'image/jpeg'])
    await start.click()
    await expect(p).toHaveURL(/\/start$/)
    await p.context().close()
  }
})
test('starting a league takes a request, and only the Super Admin can approve it', async ({ browser }) => {
  owner = await person(browser, 'owner@example.test')
  // The old address still works.
  await owner.goto('/leagues/new')
  await expect(owner).toHaveURL(/\/start$/)
  const p = await (await browser.newContext()).newPage(),
    fill = async (page: Page, proof: string, league: string) => {
      await page.getByLabel('Your Name').fill('Olly Example')
      await page.getByLabel('Example Of Credibility').fill(proof)
      await page.getByLabel('How Did You Hear About Us?').selectOption('Other')
      await page.getByLabel('Tell Us Where').fill('A flyer')
      await page.getByLabel('League Name').fill(league)
      await page.getByLabel('Number Of Teams Playing').fill('12')
    },
    submit = async (page: Page) => {
      await page.getByRole('button', { name: 'Submit Request' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Submit Request' }).click()
    },
    ask = async (email: string, proof: string, league = 'The <b>Office</b>') => {
      await p.goto('/')
      await p.getByRole('link', { name: 'Start A League' }).last().click()
      await p.getByLabel('Your Email Address').fill(email)
      await fill(p, proof, league)
      await p.getByLabel('Free Or Paid?').selectOption('Paid')
      await p.getByLabel('Expected Entry Fee').fill('20')
      await expect(p.getByText('Estimated prize pool: $240 ($20 × 12 teams).')).toBeVisible()
      await p.getByLabel('Venmo').check()
      await p.getByLabel('Cash / In Person').check()
      await p.getByLabel('Other', { exact: true }).check()
      await p.getByLabel('Other Way To Pay').fill('Pay me at the party')
      await p.getByRole('radio', { name: 'No' }).check()
    }
  // They came from an ad, and it gets the credit for whatever they go on to do.
  await p.goto('/?utm_source=reddit&utm_content=b3-helmet-couch')
  await ask('Owner@Example.test', 'javascript:alert(1) or instagram.com/olly.')
  // The questions about money and a team only show when they apply.
  await p.getByLabel('Free Or Paid?').selectOption('Free')
  await expect(p.getByLabel('Expected Entry Fee')).toHaveCount(0)
  await expect(p.getByLabel('Venmo')).toHaveCount(0)
  await p.getByLabel('Free Or Paid?').selectOption('Unsure')
  await expect(p.getByLabel('Expected Entry Fee')).toHaveValue('20')
  await expect(p.getByLabel('Your Team Name')).toHaveCount(0)
  await p.getByLabel('Free Or Paid?').selectOption('Paid')
  await p.getByRole('button', { name: 'One more team' }).click()
  await expect(p.getByLabel('Number Of Teams Playing')).toHaveValue('13')
  await p.getByRole('button', { name: 'Submit Request' }).click()
  const check = p.getByRole('dialog')
  await expect(check.getByRole('heading', { name: 'Hold on! Let’s make sure everything looks right.' })).toBeVisible()
  await expect(check).toContainText('$20 per team')
  await expect(check).toContainText('$260')
  await expect(check).toContainText('Venmo, Cash / In Person, Pay me at the party')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.screenshot({ path: 'test-results/check-390.png' })
  await p.setViewportSize({ width: 1280, height: 900 })
  await p.screenshot({ path: 'test-results/check-1280.png' })
  // Looking it over sends nothing, and going back keeps every answer.
  await check.getByRole('button', { name: 'Edit Details' }).click()
  await expect(check).toBeHidden()
  expect(await sql('select * from league_requests')).toEqual([])
  await p.screenshot({ path: 'test-results/request.png', fullPage: true })
  await p.getByRole('button', { name: 'One fewer team' }).click()
  await submit(p)
  await expect(p.getByText('Your request is in.')).toBeVisible()
  // Someone else can't rewrite a request that is waiting.
  await ask('owner@example.test', 'https://evil.example/')
  await submit(p)
  await expect(p.getByText('Your request is in.')).toBeVisible()
  expect(
    await sql(
      'select email, name, proof, heard, league_name, teams, money, fee_cents, pay_by, pay_other, team_name, status from league_requests',
    ),
  ).toEqual([
    {
      email: 'owner@example.test',
      name: 'Olly Example',
      proof: 'javascript:alert(1) or instagram.com/olly.',
      heard: 'A flyer',
      league_name: 'The <b>Office</b>',
      teams: 12,
      money: 'paid',
      fee_cents: 2000,
      pay_by: ['venmo', 'cash', 'other'],
      pay_other: 'Pay me at the party',
      team_name: null,
      status: 'pending',
    },
  ])
  // The server checks for itself, whatever the browser let through.
  await ask('nobody@example.test', 'example.com')
  await p.locator('form').evaluate((f: HTMLFormElement) => (f.noValidate = true))
  await p.getByLabel('Number Of Teams Playing').fill('3')
  await submit(p)
  await expect(p.getByText('A league needs at least 4 teams.')).toBeVisible()
  await p.getByLabel('Number Of Teams Playing').fill('51')
  await submit(p)
  await expect(p.getByText('Leagues top out at 50 teams.')).toBeVisible()
  await p.getByLabel('Number Of Teams Playing').fill('10')
  await submit(p)
  await expect(p.getByText('Your request is in.')).toBeVisible()
  expect(await sql(`select step, n from visit_counts where ad = 'b3-helmet-couch' order by step`)).toEqual([
    { step: 'asked', n: 1 },
    { step: 'form', n: 1 },
    { step: 'visit', n: 1 },
  ])
  await owner.goto('/start')
  await expect(owner.getByText('Your request is in.')).toBeVisible()
  // Only the address's proven owner can correct a request that is waiting.
  const key = () => sql(`select review_token from league_requests where email = 'owner@example.test'`),
    [first] = await key()
  // The key that approves a request never reaches the person asking.
  expect(await owner.content()).not.toContain(first.review_token)
  await owner.getByText('Change my request').click()
  await expect(owner.getByLabel('League Name')).toHaveValue('The <b>Office</b>')
  await fill(owner, 'instagram.com/olly.example', 'Second League')
  await owner.getByLabel('Free Or Paid?').selectOption('Free')
  await owner.getByRole('radio', { name: 'Yes' }).check()
  await owner.getByLabel('Your Team Name').fill('Commish Crew')
  await submit(owner)
  await expect
    .poll(() => sql(`select proof, signed_in, team_name from league_requests where email = 'owner@example.test'`))
    .toEqual([{ proof: 'instagram.com/olly.example', signed_in: true, team_name: 'Commish Crew' }])
  expect((await key())[0].review_token).not.toBe(first.review_token)

  // The page doesn't exist for anyone else, signed in or not.
  expect((await owner.goto('/admin'))?.status()).toBe(404)
  await p.goto('/admin')
  await expect(p).toHaveURL(/\/login/)
  admin = await person(browser, 'admin@example.test')
  await sql(
    `update profiles set is_super_admin = true where id = (select id from auth.users where email = 'admin@example.test')`,
  )
  // The homepage is the same signed in or out. Leagues live on the dashboard.
  await admin.goto('/')
  await expect(admin.getByText('The season ends.')).toBeVisible()
  await expect(admin.getByRole('link', { name: 'Sign In' })).toHaveCount(0)
  await admin.getByRole('link', { name: 'Your Dashboard' }).click()
  await expect(admin).toHaveURL(/\/dashboard$/)
  await p.goto('/dashboard')
  await expect(p).toHaveURL(/\/login\?next=%2Fdashboard$/)
  await admin.getByRole('link', { name: 'Super Admin' }).click()
  await expect(admin.getByRole('heading', { name: 'Waiting for you (2)' })).toBeVisible()
  await admin.screenshot({ path: 'test-results/admin.png', fullPage: true })
  const card = (email: string) => admin.getByRole('listitem').filter({ hasText: email })
  await expect(card('owner@example.test').getByRole('link', { name: 'instagram.com/olly.example' })).toHaveAttribute(
    'rel',
    /noopener/,
  )
  await card('nobody@example.test').getByRole('button', { name: 'Deny' }).click()
  await card('owner@example.test').getByRole('button', { name: 'Approve' }).click()
  await expect(admin.getByRole('heading', { name: 'Waiting for you (0)' })).toBeVisible()
  await expect(admin.getByRole('heading', { name: 'Approved to run leagues (1)' })).toBeVisible()
  // Email is switched off in these tests, and the page says so rather than pretending.
  await expect(admin.getByText('Email didn’t send', { exact: true })).toHaveCount(2)
  // Turned down once, they can ask again.
  await ask('nobody@example.test', 'example.com/me')
  await submit(p)
  await expect(p.getByText('Your request is in.')).toBeVisible()
  // The links in the Super Admin's email work with no sign-in, but opening one decides nothing.
  const waiting = () => sql(`select status, review_token from league_requests where email = 'nobody@example.test'`),
    [{ status, review_token }] = await waiting()
  expect(status).toBe('pending')
  await p.goto(`/request/${review_token}?do=deny`)
  await expect(p.getByRole('button', { name: 'Deny Request' })).toBeVisible()
  await p.goto(`/request/${review_token}?do=approve`)
  await expect(p.getByRole('link', { name: 'example.com/me' })).toBeVisible()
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
  // Approved with no account yet: the league is made the first time they sign in, once, from what they sent.
  const leagues = () =>
    sql(`select name, max_teams, entry_fee_cents, payment_note, hand_recaps from leagues where name like 'The <b>%'`)
  expect(await leagues()).toEqual([])
  for (let i = 0; i < 2; i++) {
    const them = await person(browser, 'nobody@example.test')
    await expect(them).toHaveURL(/\/dashboard$/)
    await expect(them.getByText('The <b>Office</b>')).toHaveCount(1)
    if (i) {
      await them.getByText('The <b>Office</b>').click()
      await them.waitForURL('**/l/**')
      await them.goto(`${them.url().replace(/(\/l\/[^/]+).*/, '$1')}/settings`)
      await expect(them.getByText('Add your Venmo details.')).toBeVisible()
    }
    await them.context().close()
  }
  expect(await leagues()).toEqual([
    {
      name: 'The <b>Office</b>',
      max_teams: 12,
      entry_fee_cents: 2000,
      payment_note: 'Ways to pay: Venmo, Cash / In Person, Pay me at the party.',
      hand_recaps: false,
    },
  ])
  await p.goto('/request/00000000-0000-4000-8000-000000000000?do=approve')
  await expect(p.getByText('This link no longer works.')).toBeVisible()
})
test('an approved person creates leagues and plays in them, five at most', async () => {
  // Approval already made the league they described, with their team in it.
  await owner.goto('/dashboard')
  await owner.getByRole('link', { name: /Second League/ }).click()
  await owner.waitForURL(/\/l\/second-league-\w+/)
  second = owner.url().replace(/.*(\/l\/[^/]+).*/, '$1')
  await owner.goto(`${second}/tools`)
  await expect(owner.getByText('Commish Crew')).toBeVisible()
  await owner.goto('/dashboard')
  await owner.getByRole('link', { name: 'Create a league' }).click()
  await expect(owner.getByLabel('Example Of Credibility')).toHaveCount(0)
  await owner.getByLabel('Your Name').fill('Olly Example')
  await owner.getByLabel('League Name').fill('Test League')
  await owner.getByLabel('Number Of Teams Playing').fill('20')
  await owner.getByLabel('Free Or Paid?').selectOption('Paid')
  await owner.getByLabel('Expected Entry Fee').fill('10')
  await owner.getByLabel('Other', { exact: true }).check()
  await owner.getByLabel('Other Way To Pay').fill('Pay me at the party')
  await owner.getByRole('radio', { name: 'No' }).check()
  await owner.getByRole('button', { name: 'Create League' }).click()
  await owner.waitForURL(/\/l\/test-league-\w+\/settings/)
  const five = `insert into leagues (slug, name, year, commissioner_id, invite_code) select 'filler-' || n, 'Filler ' || n, 2026, (select id from auth.users where email = 'owner@example.test'), 'f' || n from generate_series(1, 3) n`
  await sql(five)
  await owner.goto('/start')
  await expect(owner.getByText('You’re running 5 leagues')).toBeVisible()
  await sql(`delete from leagues where slug like 'filler-%'`)
  await owner.goto(
    (await sql(`select '/l/' || slug || '/settings' as at from leagues where name = 'Test League'`))[0].at,
  )
  league = owner.url().replace(/.*(\/l\/[^/]+).*/, '$1')
  await owner.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Manager Tools' }).click()
  await owner.waitForURL(`**${league}/tools`)
  for (const title of ['Invite People', 'Teams And Payments', 'Message The League', 'League Log'])
    await expect(owner.getByRole('heading', { name: title })).toBeVisible()
  invite = new URL((await owner.locator('code').textContent())!).pathname
  await expect(owner.getByRole('link', { name: 'Email', exact: true })).toHaveAttribute(
    'href',
    new RegExp(encodeURIComponent(invite)),
  )
  // The deadline can only move once there is something to build.
  await sql(`update seasons set teams_set_at = null where year = 2026`)
  await owner.goto(`${league}/settings`)
  await expect(owner.getByRole('heading', { level: 2 })).toHaveText([
    'League Name',
    'Who Can Join',
    'Entry Fee And Prizes',
    'How Players Pay You',
    'Weekly Updates',
  ])
  // The prizes follow the fee, for as many teams as the league allows.
  const fee = owner.getByLabel('Entry Fee For Each Team'),
    prizes = owner.getByLabel('How Prizes Get Paid Out')
  await expect(fee).toHaveValue('$10.00')
  await expect(prizes.locator('option')).toHaveText([
    'Winner Takes All: $200',
    'Top Three Finishers: $120 / $60 / $20',
    'Top Five Finishers: $90 / $50 / $30 / $20 / $10',
  ])
  await fee.fill('5')
  await expect(prizes.locator('option').nth(1)).toHaveText('Top Three Finishers: $60 / $30 / $10')
  await fee.fill('ten')
  await owner.getByRole('button', { name: 'Save Fee And Prizes' }).click()
  await expect(owner.getByText('Enter the entry fee in dollars and cents')).toBeVisible()
  await fee.fill('10')
  await prizes.selectOption({ index: 1 })
  await owner.getByRole('button', { name: 'Save Fee And Prizes' }).click()
  await expect(owner.getByText('Entry fee and prizes saved.')).toBeVisible()
  await expect(fee).toHaveValue('$10.00')
  const max = owner.getByLabel('Maximum Number Of Teams Allowed')
  await expect(max).toHaveValue('20')
  await expect(max.locator('option')).toHaveText(['10', '15', '20', '25', '30', '35', '40', '45', '50'])
  await max.selectOption('25')
  await owner.locator('form', { has: max }).getByRole('button', { name: 'Save' }).click()
  await expect(owner.getByText('These amounts are for a full league of 25 teams.')).toBeVisible()
  expect(
    await sql(`select max_teams, entry_fee_cents, prize_split, joining_open from leagues where name = 'Test League'`),
  ).toEqual([{ max_teams: 25, entry_fee_cents: 1000, prize_split: [60, 30, 10], joining_open: true }])
  // A league made for 12 teams keeps that number until its manager picks another.
  await owner.goto(`${second}/settings`)
  await expect(owner.getByLabel('Maximum Number Of Teams Allowed')).toHaveValue(
    String((await sql(`select max_teams from leagues where name = 'Second League'`))[0].max_teams),
  )
  await owner.goto(`${league}/settings`)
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
test('until the seeds are locked in, everyone waits and can try the demo league', async ({ browser }) => {
  for (const q of [
    `insert into seasons (year, is_replay, first_kickoff, teams_set_at) values (2025, true, '2026-01-10T21:30:00Z', '2026-01-10T21:30:00Z')`,
    `insert into playoff_teams (year, team, name, nickname, conference, seed, has_bye) select 2025, team, name, nickname, conference, seed, has_bye from playoff_teams where year = 2026`,
    `insert into players (year, player_id, full_name, position, team, season_points, season_stats, available) select 2025, player_id, full_name, position, team, season_points, season_stats, available from players where year = 2026`,
    `insert into leagues (slug, name, year, invite_code, visibility, entry_fee_cents, finalized_at) values ('demo', 'The Replay League', 2025, 'demo-closed', 'public', 2000, '2026-02-09T05:00:00Z')`,
    `update seasons set teams_set_at = null, first_kickoff = null where year = 2026`,
  ])
    await sql(q)
  const says = 'Overtime Leagues don’t start until the NFL playoff seeds are locked in!'
  for (const p of [owner, player])
    for (const at of ['/dashboard', league]) {
      await p.goto(at)
      await expect(p.getByText(says)).toBeVisible()
      await expect(p.getByText('No roster yet')).toHaveCount(0)
    }
  // The League Manager can still invite people while they wait.
  await owner.goto(`${league}/tools`)
  await expect(owner.locator('code')).toContainText('/join/')
  await player.goto(`${league}/roster`)
  await expect(player.getByText(says)).toBeVisible()
  await expect(player.getByPlaceholder('Search by player or team')).toHaveCount(0)
  await audit(browser, player, ['/dashboard?waiting', `${league}?waiting`, `${league}/roster?waiting`])

  // The demo has its own address, needs no account and saves nothing.
  await player.getByRole('link', { name: 'demo league' }).click()
  await player.waitForURL('http://demo.localhost:3101/')
  // Blitz offers the tour the first time, and only then.
  await player.getByRole('button', { name: 'Skip The Tour' }).click()
  await player.reload()
  await expect(player.getByRole('button', { name: 'Show Me How' })).toHaveCount(1)
  // Only the builder works. The rest of the menu is there to see, and goes nowhere.
  const menu = player.getByRole('navigation', { name: 'Primary' })
  await expect(menu.getByRole('link', { name: 'Your Roster' })).toHaveAttribute('aria-current', 'page')
  for (const label of ['Leaderboard', 'Weekly Recaps', 'Rules & Scoring', 'League Settings']) {
    await expect(menu.getByText(label)).toBeVisible()
    await expect(menu.getByRole('link', { name: label })).toHaveCount(0)
  }
  await expect(menu.getByText('Locked in the demo')).toHaveCount(4)
  await expect(menu.getByText('Manager Tools')).toHaveCount(0)
  await build(
    player,
    roster.map((r) => r.player_id),
  )
  // The button works at any point, and says exactly what is left.
  await player.getByRole('button', { name: 'Check My Score' }).click()
  const checked = player.getByRole('dialog')
  await expect(checked.getByRole('heading', { name: 'That’s a legal roster.' })).toBeVisible()
  await expect(checked).toContainText('It would have scored')
  await player.keyboard.press('Escape')
  await player.getByRole('button', { name: 'Clear selections' }).click()
  await player.getByRole('button', { name: 'Check My Score' }).click()
  await expect(checked.getByRole('heading', { level: 3 })).toHaveText(['Fill 16 open spots', 'Cover 14 more teams'])
  await checked.getByRole('button', { name: '4 WR' }).click()
  await expect(checked).toBeHidden()
  await expect(player.getByRole('button', { name: /^WR 0\/4/ })).toHaveAttribute('aria-pressed', 'true')
  await player.locator('a:visible', { hasText: 'Your Dashboard' }).click()
  await player.waitForURL('http://localhost:3101/dashboard')
  // Each site sends the other's pages home.
  for (const [from, to] of [
    ['http://demo.localhost:3101/l/demo', 'http://demo.localhost:3101/'],
    ['http://demo.localhost:3101/l/demo/settings', 'http://demo.localhost:3101/'],
    ['http://localhost:3101/l/demo/rules', 'http://demo.localhost:3101/'],
    ['http://demo.localhost:3101/start?a=b', 'http://localhost:3101/start?a=b'],
  ]) {
    await player.goto(from)
    await expect(player).toHaveURL(to)
  }
  const errors: string[] = []
  player.on('pageerror', (e) => errors.push(e.message))
  player.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await player.setViewportSize({ width: 390, height: 844 })
  await player.goto('http://demo.localhost:3101/')
  await player.getByRole('button', { name: 'Open menu' }).click()
  await expect(player.getByRole('navigation', { name: 'Menu' }).getByText('Locked in the demo')).toHaveCount(4)
  await player.screenshot({ path: 'test-results/demo-menu.png' })
  await player.setViewportSize({ width: 1280, height: 720 })
  expect(errors).toEqual([])
  await audit(browser, player, ['http://demo.localhost:3101/'])
  await sql(`update seasons set teams_set_at = now(), first_kickoff = now() + interval '10 days' where year = 2026`)
  // On the real site one cookie covers the demo too, but this browser needs the tour for the next test.
  await player.context().clearCookies({ name: 'overtime-tour' })
  await player.goto(`${league}/roster`)
  await expect(player.getByText(says)).toHaveCount(0)
})
test('every page leads to the privacy policy and terms', async ({ browser }) => {
  const p = await (await browser.newContext()).newPage()
  for (const [name, to, title] of [
    ['Privacy', '/privacy', 'Privacy Policy'],
    ['Terms', '/terms', 'Terms of Service'],
  ]) {
    for (const from of ['/', '/login']) {
      await p.goto(from)
      await p.getByRole('link', { name, exact: true }).click()
      await expect(p).toHaveURL(new RegExp(`${to}$`))
      await expect(p.getByRole('heading', { name: title })).toBeVisible()
    }
    // The demo's menu sits behind Blitz at first, so look at where its link goes instead of tapping it.
    await p.goto('http://demo.localhost:3101/')
    await expect(p.locator(`nav[aria-label="Primary"] a[href="http://localhost:3101${to}"]`)).toHaveText(name)
  }
  await p.context().close()
})
test('visits are counted once per ad, with nothing about the person', async ({ browser }) => {
  const counts = (ad: string) => sql(`select step, n from visit_counts where ad = '${ad}' order by step`),
    ad = '?utm_source=reddit&utm_medium=paid_social&utm_content=f1-spreadsheet',
    p = await (await browser.newContext()).newPage()
  await p.goto(`http://demo.localhost:3101/${ad}`, { waitUntil: 'networkidle' })
  await p.reload({ waitUntil: 'networkidle' })
  const once = [
    { step: 'builder', n: 1 },
    { step: 'visit', n: 1 },
  ]
  expect(await counts('f1-spreadsheet')).toEqual(once)
  const [cookie] = (await p.context().cookies()).filter((c) => c.name === 'overtime-visit')
  expect(cookie).toMatchObject({ value: 'f1-spreadsheet.01', httpOnly: true })
  // A browser that asks not to be tracked is left alone.
  const shy = await (await browser.newContext({ extraHTTPHeaders: { 'sec-gpc': '1' } })).newPage()
  await shy.goto(`/${ad}`, { waitUntil: 'networkidle' })
  expect(await counts('f1-spreadsheet')).toEqual(once)
  expect((await shy.context().cookies()).filter((c) => c.name === 'overtime-visit')).toEqual([])
  // Nor can a page claim the last step, which only a real request counts.
  const r = await p.request.post('/api/visit', { data: { step: 'asked', ad: 'f1-spreadsheet' } })
  expect(r.status()).toBe(204)
  expect(await counts('f1-spreadsheet')).toEqual(once)
  await Promise.all([p.context().close(), shy.context().close()])
})
test('Blitz’s tour runs in a real league, and nothing in it is ever saved or submitted', async () => {
  const tour = player.getByRole('dialog', { name: /^Tour with Blitz Kensington/ }),
    at = (n: number) => expect(tour).toHaveAccessibleName(`Tour with Blitz Kensington, step ${n} of 17`),
    next = () => tour.getByRole('button', { name: 'Next step' }).click(),
    bar = player.locator('[data-tour="bar"]'),
    saves: string[] = [],
    mine = async () => (await sql(`select draft from entries where team_name = 'Pat Attack'`))[0].draft,
    seen = async () => (await player.context().cookies()).filter((c) => c.name === 'overtime-tour')
  const watch = (r: import('@playwright/test').Request) => {
    if (r.method() === 'POST' && r.headers()['next-action']) saves.push(r.url())
  }
  /** Every step to the end, submitting included, stopping for pictures. */
  const walk = async (shots?: string) => {
    await tour.getByRole('button', { name: 'Show Me How' }).click()
    for (let n = 2; n < 16; n++) {
      await at(n)
      if (n === 11) {
        await expect(tour).toContainText('Tap Check My Roster.')
        await player.waitForTimeout(600)
        if (shots) await player.screenshot({ path: `test-results/tour-live-${shots}-11.png` })
        await bar.getByRole('button', { name: 'Check My Roster' }).click()
      } else await next()
    }
    await at(16)
    await expect(tour).toContainText('Nothing gets sent.')
    await player.waitForTimeout(600)
    if (shots) await player.screenshot({ path: `test-results/tour-live-${shots}-16.png` })
    await bar.getByRole('button', { name: 'Submit Roster' }).click()
    await at(17)
    await expect(player.locator('[data-tour="check"]')).toContainText('nothing was submitted')
    await player.waitForTimeout(600)
    if (shots) await player.screenshot({ path: `test-results/tour-live-${shots}-17.png` })
    // A tab put away saves whatever is waiting. Nothing should be.
    await player.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' })
      document.dispatchEvent(new Event('visibilitychange'))
      Reflect.deleteProperty(document, 'visibilityState')
    })
  }
  player.on('request', watch)
  // Opens by itself the first time, and the server's cookie remembers for over a year.
  await at(1)
  await expect.poll(async () => (await seen()).length).toBe(1)
  const [cookie] = await seen()
  expect(cookie.httpOnly).toBe(true)
  expect(cookie.expires - Date.now() / 1000).toBeGreaterThan(390 * 86_400)
  const before = await mine()
  await walk('1280')
  await tour.getByRole('button', { name: 'Build My Own' }).click()
  await expect(tour).toHaveCount(0)
  await expect(bar).toContainText('16 roster spots still open.')
  await player.waitForTimeout(1200)
  expect(saves).toEqual([])
  expect(await mine()).toEqual(before)

  await player.reload()
  await expect(player.getByText('New here?')).toBeVisible()
  await player.screenshot({ path: 'test-results/tour-live-banner.png' })
  await player.waitForTimeout(900)
  await expect(tour).toHaveCount(0)

  // Someone partway through their own roster, who starts the tour before their last pick has even saved.
  await player.setViewportSize({ width: 390, height: 844 })
  await player.getByRole('button', { name: /^Add / }).first().click()
  await player.getByRole('button', { name: 'Show Me How' }).click()
  await at(1)
  await expect.poll(async () => (await mine()).length).toBe(1)
  const own = await mine()
  expect(saves).toHaveLength(1)
  await walk('390')
  await tour.getByRole('button', { name: 'Back To My Roster' }).click()
  await expect(bar).toContainText('15 roster spots still open.')
  await player.waitForTimeout(1200)
  expect(saves).toHaveLength(1)
  expect(await mine()).toEqual(own)
  expect(await sql('select * from entry_players')).toHaveLength(0)

  // Their own picks save again as soon as the tour is over.
  await player.getByRole('button', { name: 'Your roster 1/16' }).click()
  await player.getByRole('button', { name: 'Clear selections' }).click()
  await expect.poll(async () => (await mine()).length).toBe(0)
  player.off('request', watch)
  await player.setViewportSize({ width: 1280, height: 720 })
})
test('Blitz teaches the roster builder on the demo, by hand or with the arrows', async ({ browser }) => {
  const visit = async (width: number, height: number) => {
    const p = await (await browser.newContext({ viewport: { width, height }, hasTouch: width < 1000 })).newPage(),
      tour = p.getByRole('dialog', { name: /^Tour with Blitz Kensington/ }),
      errors: string[] = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await p.goto('http://demo.localhost:3101/')
    return {
      p,
      tour,
      errors,
      lit: (name: string) => p.locator(`[data-tour="${name}"]:visible`),
      at: async (n: number) => {
        await expect(tour).toHaveAccessibleName(`Tour with Blitz Kensington, step ${n} of 17`)
        // Playwright scrolls the moment it can't see something, so let the tour finish first, as a person would.
        await p.evaluate(async () => {
          for (let y = -1; y !== scrollY;) {
            y = scrollY
            await new Promise((r) => setTimeout(r, 200))
          }
        })
        // On screen, with every button in reach.
        const box = (await tour.boundingBox())!
        expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height).toBe(true)
      },
      next: () => tour.getByRole('button', { name: 'Next step' }).click(),
      back: () => tour.getByRole('button', { name: 'Previous step' }).click(),
    }
  }
  const byHand = async (width: number, height: number) => {
    const { p, tour, errors, lit, at, next } = await visit(width, height),
      add = () => lit('list').getByRole('button', { name: /^Add / }).first().click()
    await at(1)
    await expect(tour).toContainText('What’s up, Sportsfans?!')
    await tour.getByRole('button', { name: 'Show Me How' }).click()
    await at(2)
    await next()
    await at(3)
    await lit('team-filter').getByRole('button', { name: 'CHI, Chicago Bears' }).click()
    await at(4)
    await expect(tour).toContainText('The Bears!')
    await add()
    await at(5)
    await p.getByPlaceholder('Search by player or team').fill('nacua')
    await expect(lit('list').getByRole('listitem')).toHaveCount(1)
    await add()
    await at(6)
    await expect(tour).toContainText('Welcome aboard, Puka Nacua.')
    // Firing the new hire isn't on the program.
    await lit('roster').getByRole('button', { name: 'Clear selections' }).click()
    await expect(tour).toContainText('Easy! You just hired them.')
    await lit('roster').getByRole('button', { name: 'Choose a QB' }).last().click()
    await at(7)
    await next()
    await at(8)
    await expect(p.getByText('1 roster spot still open.')).toBeVisible()
    await next()
    await at(9)
    // One player too many from the team they picked themselves.
    await add()
    await at(10)
    await expect(lit('teams').getByRole('button', { name: /Bears.*3\/2.*too many/ })).toBeVisible()
    await next()
    await at(11)
    await p.getByRole('button', { name: 'Check My Score' }).click()
    await at(12)
    await expect(lit('check').getByRole('heading', { level: 3 })).toHaveText([
      'Remove 1 Bears player',
      'Cover 1 more team',
    ])
    await lit('check').getByRole('button', { name: 'Keep Building' }).click()
    await at(13)
    const fine = lit('roster').locator('li:not(.bg-loss-soft)').first(),
      who = (await fine.getByRole('button').getAttribute('aria-label'))!.replace('Remove ', '')
    await fine.getByRole('button').click()
    await expect(tour).toContainText(`Whoa, not ${who}!`)
    await lit('roster').locator('li.bg-loss-soft').first().getByRole('button').click()
    await at(14)
    await p.getByLabel('Only teams I still need').click()
    await at(15)
    await add()
    await at(16)
    await expect(p.getByText('Ready to submit', { exact: true })).toBeVisible()
    await p.getByRole('button', { name: 'Check My Score' }).click()
    await at(17)
    await expect(lit('check').getByRole('heading', { name: 'That’s a legal roster.' })).toBeVisible()
    await p.screenshot({ path: `test-results/tour-${width}.png` })
    await tour.getByRole('button', { name: 'Keep This Roster' }).click()
    await expect(tour).toHaveCount(0)
    await expect(p.getByText('Ready to submit', { exact: true })).toBeVisible()
    // Once is enough. After that it's there for the asking.
    await p.reload()
    await expect(p.getByText('New here?')).toBeVisible()
    await p.waitForTimeout(700)
    await expect(tour).toHaveCount(0)
    expect(errors).toEqual([])
    await p.context().close()
  }
  const byArrow = async () => {
    const { p, tour, errors, at, next, back } = await visit(1280, 800),
      status = () => p.locator('[data-tour="bar"] [role=status]').innerText(),
      seen: string[] = []
    await at(1)
    await tour.getByRole('button', { name: 'Skip The Tour' }).click()
    // Someone with picks of their own gets them back if they leave partway.
    await p.getByRole('button', { name: /^Add / }).first().click()
    const mine = await status()
    await p.getByRole('button', { name: 'Show Me How' }).click()
    await at(1)
    await p.keyboard.press('ArrowRight')
    // The arrow does each task for you, and the arrow back undoes it.
    for (let n = 2; n < 17; n++) {
      await at(n)
      seen[n] = await status()
      if (n % 2) await p.keyboard.press('ArrowRight')
      else await next()
    }
    await at(17)
    for (let n = 16; n > 1; n--) {
      if (n === 16) await p.keyboard.press('ArrowLeft')
      else await back()
      await at(n)
      expect(await status()).toBe(seen[n])
    }
    expect(seen[10]).toContain('3/2')
    expect(seen[16]).toBe('Ready to submit')
    // Tab stays between the card and the lit part of the page.
    await next()
    await at(3)
    for (let i = 0; i < 25; i++) {
      await p.keyboard.press('Tab')
      expect(
        await p.evaluate(() => Boolean(document.activeElement?.closest('[role=dialog], [data-tour="team-filter"]'))),
      ).toBe(true)
    }
    await p.keyboard.press('Escape')
    await expect(tour).toHaveCount(0)
    expect(await status()).toBe(mine)
    expect(errors).toEqual([])
    await p.context().close()
  }
  await Promise.all([byHand(1440, 900), byHand(390, 844), byArrow()])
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
test('feedback comes with a name and address, and is never lost quietly', async () => {
  await player.goto(league)
  await player.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Send Feedback' }).click()
  await player.waitForURL('**/feedback')
  await expect(player.getByLabel('Your Name')).toHaveValue('Pat Example')
  await expect(player.getByLabel('Your Email Address')).toHaveValue('player@example.test')
  await player.getByLabel('Your Feedback').fill('More kickers, please')
  await player.getByRole('button', { name: 'Send Feedback' }).click()
  // Email is off in these tests, so this is what a failure looks like: it says so and keeps their words.
  await expect(
    player.getByText('Your feedback didn’t send. Email it to team@overtimeleagues.com instead.'),
  ).toBeVisible()
  await expect(player.getByLabel('Your Feedback')).toHaveValue('More kickers, please')
})
test('the Super Admin can step into any league', async () => {
  for (const p of ['tools', 'settings']) {
    await admin.goto(`${league}/${p}`)
    await expect(admin.getByText('You don’t run this league.')).toBeVisible()
  }
  await admin.goto('/admin')
  await expect(admin.getByRole('listitem').filter({ hasText: 'b3-helmet-couch' })).toContainText('Asked for a league1')
  const row = admin.getByRole('listitem').filter({ hasText: 'Test League' })
  await expect(row.getByText('owner@example.test')).toBeVisible()
  await row.getByRole('button', { name: 'Use Claude' }).click()
  await expect(row.getByText('Claude writes recaps')).toBeVisible()
  await row.getByRole('button', { name: 'Use templates' }).click()
  await expect(row.getByText('Template recaps')).toBeVisible()
})
test('the League Manager messages everyone, and chooses which updates the league gets', async () => {
  await owner.goto(`${league}/tools`)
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
    await owner.goto(`${league}/settings`)
    await owner.getByLabel(label).check()
    await owner.getByRole('button', { name: 'Save Weekly Updates' }).click()
    await expect(owner.getByText('Saved.')).toBeVisible()
  }
  await choose(/^Automatic Updates/)
  await owner.goto(`${league}/tools`)
  await expect(owner.getByText('This league only gets automatic updates')).toBeVisible()
  await expect(owner.getByRole('button', { name: 'Send to everyone' })).toHaveCount(0)
  await choose(/^Manual Updates/)
  await player.reload()
  await expect(player.getByRole('heading', { name: 'Weekly Updates' })).toBeVisible()
  await expect(player.getByText('Blitz')).toHaveCount(0)
  await choose(/^Both/)
})
test('a League Manager emails an invite, but only to a real address in a league with room', async () => {
  await owner.goto(`${league}/tools`)
  await owner.getByRole('button', { name: 'Add New Team' }).click()
  const box = owner.getByLabel('Their Email Address'),
    send = owner.getByRole('button', { name: 'Send Invite' })
  await box.fill('friend@example.test')
  await send.click()
  // Email is off in these tests, so this is what a failure looks like: it says so and keeps the address.
  await expect(owner.getByText('That invite didn’t send. Copy your invite link')).toBeVisible()
  await expect(box).toHaveValue('friend@example.test')
  await owner.screenshot({ path: 'test-results/add-team.png' })
  await sql(`update leagues set max_teams = 2 where name = 'Test League'`)
  await send.click()
  await expect(owner.getByText('Your league is full at 2 teams.')).toBeVisible()
  await sql(`update leagues set max_teams = 25 where name = 'Test League'`)
  await sql(`update league_requests set status = 'declined' where email = 'owner@example.test'`)
  await send.click()
  await expect(owner.getByText('Emailed invites are turned off for your account.')).toBeVisible()
  await sql(`update league_requests set status = 'approved' where email = 'owner@example.test'`)
})
test('anyone can see an example of a weekly update', async ({ browser }) => {
  await sql(
    `insert into recaps (league_id, round, title, summary, body) select id, 2, 'Made-up headline', 'Summary', '[{"type":"paragraph","text":"Made-up news."}]' from leagues where slug = 'demo'`,
  )
  await owner.goto(`${league}/settings`)
  const opened = owner.context().waitForEvent('page')
  await owner.getByRole('link', { name: /See An Example/ }).click()
  const tab = await opened
  await expect(tab.getByRole('heading', { name: 'Made-up headline' })).toBeVisible()
  await expect(tab.getByText('This is an example.')).toBeVisible()
  await tab.close()
  await audit(browser, await (await browser.newContext()).newPage(), ['/example-update'])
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
  await owner.goto(`${league}/tools`)
  // Everyone has a character from the moment they join, and losing a team changes nobody else's.
  const worn = async () => {
    await player.goto(league)
    const all: Record<string, string | null> = {}
    for (const li of await player
      .getByRole('listitem')
      .filter({ has: player.locator('[data-mascot]') })
      .all())
      all[(await li.locator('.font-semibold').first().innerText()).replace(' (you)', '')] = await li
        .locator('[data-mascot]')
        .getAttribute('data-mascot')
    return all
  }
  const before = await worn()
  expect(Object.keys(before)).toEqual(expect.arrayContaining(['Pat Attack', 'Free Lunch', 'Crashers']))
  expect(new Set(Object.values(before)).size).toBe(Object.keys(before).length)
  const row = owner.getByRole('listitem').filter({ hasText: 'Crashers' })
  await row.getByRole('button', { name: 'Remove' }).click()
  await row.getByRole('button', { name: 'Remove for good' }).click()
  await expect(row).toHaveCount(0)
  await owner.screenshot({ path: 'test-results/tools.png', fullPage: true })
  delete before.Crashers
  expect(await worn()).toEqual(before)
  expect((await crasher.goto(league))?.status()).toBe(404)
  await crasher.goto(invite)
  await join()
  await expect(crasher.getByText('You were removed from this league.')).toBeVisible()
})
test('the owner lists ways to pay, a player follows one, and only the owner can record it', async () => {
  await owner.goto(`${league}/settings`)
  await owner.getByLabel('Venmo username').fill('https://venmo.com/test-owner')
  await owner.getByLabel('Cash App $cashtag').fill('https://evil.example/join/1')
  await owner.getByRole('button', { name: 'Save Payment Details' }).click()
  await expect(owner.getByText('That doesn’t look like a $cashtag.')).toBeVisible()
  await owner.getByLabel('Cash App $cashtag').fill('https://cash.app/$testowner')
  await owner.getByRole('button', { name: 'Save Payment Details' }).click()
  await expect(owner.getByText('Payment details saved.')).toBeVisible()
  await owner.screenshot({ path: 'test-results/settings.png', fullPage: true })
  // The League Manager can copy the payment page's address, and it survives someone having to sign in first.
  const pay = `http://localhost:3101${league}/pay`
  await expect(owner.getByRole('link', { name: 'View Your League’s Payment Page' })).toHaveAttribute(
    'href',
    `${league}/pay`,
  )
  await owner.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await owner.getByRole('button', { name: 'Copy the link to your league’s payment page' }).click()
  await expect(owner.getByRole('button', { name: 'Copied' })).toBeVisible()
  expect(await owner.evaluate(() => navigator.clipboard.readText())).toBe(pay)
  const guest = await (await owner.context().browser()!.newContext()).newPage()
  await guest.goto(pay)
  await expect(guest).toHaveURL(`http://localhost:3101/login?next=${encodeURIComponent(`${league}/pay`)}`)
  await guest.context().close()

  // Whoever opens the invite now is told what it costs and how to pay it.
  await owner.goto(invite)
  await expect(owner.getByText('payment methods: Venmo or Cash App.')).toBeVisible()
  await owner.goto(`${league}/tools`)
  await player.goto(`${league}/pay`)
  await expect(player.getByText('No payment, no points.')).toBeVisible()
  await expect(player.getByRole('link', { name: 'Pay $10 with Cash App' })).toHaveAttribute(
    'href',
    'https://cash.app/$testowner/10.00',
  )
  await expect(player.getByRole('link', { name: 'Pay $10 with Venmo' })).toHaveAttribute(
    'href',
    /^https:\/\/venmo\.com\/test-owner\?txn=pay&amount=10\.00&note=League%20Dues%20for%20Test%20League\.%20Team%20Name%3A%20Pat%20Attack$/,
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
  // Submitting isn't on offer until the roster is legal. The button says what's wrong instead.
  await expect(player.getByRole('button', { name: 'Submit Roster' })).toHaveCount(0)
  await player.screenshot({ path: 'test-results/builder-over.png' })
  await player.getByRole('button', { name: 'Check My Roster' }).click()
  const left = player.getByRole('dialog')
  await expect(left.getByRole('heading', { level: 3 })).toHaveText([
    'Remove 1 Bills player',
    'Fill 13 open spots',
    'Cover 13 more teams',
  ])
  for (const id of bills) await expect(left).toContainText(name(id))
  for (const [width, height] of [
    [1440, 900],
    [320, 568],
    [390, 844],
  ]) {
    await player.setViewportSize({ width, height })
    await player.screenshot({ path: `test-results/check-${width}.png` })
    expect(await left.evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  }
  await player.setViewportSize({ width: 1280, height: 720 })
  await left.getByRole('button', { name: 'Bears' }).click()
  await expect(left).toBeHidden()
  const bears = player.getByRole('button', { name: 'CHI, Chicago Bears', exact: true })
  await expect(bears).toHaveAttribute('aria-pressed', 'true')
  await bears.click()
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
  await player.getByRole('button', { name: 'Submit Roster' }).click()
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
  for (const p of ['', '/tools', '/settings', '/recaps']) {
    await owner.goto(league + p)
    responses.push(await owner.content())
  }
  for (const r of roster.slice(0, 12)) expect(responses.join()).not.toContain(name(r.player_id))
  expect(responses.join()).not.toContain('player@example.test')
  // The Super Admin gets no further than the League Manager does.
  expect((await admin.goto(`${league}/team/${id}`))?.status()).toBe(404)
  const seen: string[] = []
  for (const p of [league, `${league}/tools`, `${league}/settings`, `${league}/recaps`, '/admin']) {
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
  // Someone who only plays here has no way into running it.
  await player.goto(league)
  const theirs = player.getByRole('navigation', { name: 'Primary' })
  await expect(theirs.getByText('Rules & Scoring')).toBeVisible()
  await expect(theirs.getByText(/Manager Tools|League Settings/)).toHaveCount(0)
  for (const p of ['/tools', '/settings']) expect((await player.goto(league + p))?.status(), p).toBe(404)
  const outsider = await person(browser, 'outsider@example.test')
  for (const p of ['', '/roster', '/pay', '/tools', '/settings', `/team/${id}`])
    expect((await outsider.goto(league + p))?.status(), p).toBe(404)
  const anon = await (await browser.newContext()).newPage()
  await anon.goto(league)
  await expect(anon).toHaveURL(/\/login/)
})
test('pages before lock fit every screen', async ({ browser }) => {
  test.setTimeout(180_000)
  const guest = await (await browser.newContext()).newPage()
  const [{ review_token }] = await sql(
    `insert into league_requests (email, name, proof, heard, league_name, teams, money, fee_cents, pay_by, pay_other, team_name) values ('wide@example.test', 'Wide Example', 'See https://example.com/' || repeat('long', 20) || ' for more about me.', 'A friend or family member', 'Wide League', 10, 'paid', 2500, '{paypal,venmo,zelle,cashapp,cash,other}', repeat('W', 100), 'Wide Team') returning review_token`,
  )
  // Two at a time: the stand-in database answers one question at a time, and more than this times out.
  await Promise.all([
    audit(browser, guest, [
      '/',
      '/intro',
      '/login',
      '/start',
      '/feedback',
      '/privacy',
      '/terms',
      `/request/${review_token}?do=approve`,
    ]),
    audit(browser, owner, ['/start', `${league}/tools`, `${league}/settings`]),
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
    audit(browser, admin, ['/admin', '/dashboard', '/start', '/feedback']),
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
  await owner.goto(`${league}/tools`)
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
  // The same characters they were given when they joined.
  for (const { team_name, mascot } of await sql(
    `select team_name, mascot from entries where team_name in ('Pat Attack', 'Free Lunch')`,
  ))
    await expect(player.getByRole('row', { name: team_name }).locator('[data-mascot]')).toHaveAttribute(
      'data-mascot',
      String(mascot),
    )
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
  for (const b of ['Save Fee And Prizes', 'Save Payment Details', 'Save League Name'])
    await expect(owner.getByRole('button', { name: b })).toBeDisabled()
  await expect(owner.getByRole('button', { name: /^Copy the link/ })).toBeEnabled()
  await owner.goto(`${league}/tools`)
  await expect(owner.getByText('The league has started, so its teams are locked.')).toBeVisible()
  for (const gone of ['Remove', 'Correct roster', 'Add adjustment', 'New link', 'Add New Team', 'Delete for good'])
    await expect(owner.getByRole('button', { name: gone, exact: true })).toHaveCount(0)
  expect((await owner.goto(`${league}/settings/roster/${id}`))?.status()).toBe(404)
  // Someone who knows their way around a browser switches the form back on. The server still says no.
  await owner.goto(`${league}/settings`)
  await owner.evaluate(() => document.querySelectorAll('fieldset').forEach((f) => (f.disabled = false)))
  await owner.getByLabel('League name').fill('Rigged League')
  await owner.getByRole('button', { name: 'Save League Name' }).click()
  await expect(owner.getByText('so its settings are locked.')).toHaveCount(2)
  await owner.getByLabel('Entry Fee For Each Team').fill('500')
  await owner.getByRole('button', { name: 'Save Fee And Prizes' }).click()
  await expect(owner.getByText('so its settings are locked.')).toHaveCount(3)
  expect(await saved()).toBe(before)
  // Talking is still allowed.
  await owner.goto(`${league}/tools`)
  await owner.getByLabel('Pinned to the top of the Leaderboard').fill('Good luck, everyone')
  await owner.getByRole('button', { name: 'Post announcement' }).click()
  await expect(owner.getByText('Announcement posted.')).toBeVisible()
  await player.goto(league)
  await expect(player.getByText('Good luck, everyone')).toBeVisible()
  await expect(player.getByText('Payment recorded after kickoff:')).toBeVisible()
  await owner.goto('/start')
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
test('page headers name the league or the team', async () => {
  const top = async (p: Page, path: string, small: string, big: string) => {
    await p.goto(league + path)
    await expect(p.locator('main header').first().locator('.eyebrow').first(), path).toHaveText(small)
    await expect(p.getByRole('heading', { level: 1 }), path).toHaveText(big)
  }
  await top(player, '', '2026 Overtime League', 'Test League')
  await top(player, '/roster', 'Team: Pat Attack', 'Your Roster')
  await top(player, '/rules', 'Overtime League: Test League', 'Rules & Scoring')
  await top(owner, '/tools', 'Overtime League: Test League', 'League Manager Tools')
  await top(owner, '/settings', 'Overtime League: Test League', 'League Settings')
  await expect(owner.getByText('can see this page')).toHaveCount(0)
  await expect(
    owner.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: /League Settings|Manager Tools/ }),
  ).toHaveText(['League Settings', 'Manager Tools'])
})
test('pages after lock fit every screen', async ({ browser }) => {
  test.setTimeout(180_000)
  const [{ id }] = await sql(`select id from entries where team_name = 'Pat Attack'`)
  await audit(browser, player, [league, `${league}/roster`, `${league}/pay`])
  await audit(browser, owner, [`${league}/tools`, `${league}/settings`, `${league}/team/${id}`])
})
test('sign-in links wait for a tap, and bad ones or off-site returns go nowhere', async ({ browser }) => {
  const p = await (await browser.newContext()).newPage()
  await p.goto('/auth/confirm?token_hash=expired-token-hash-000000&next=/rules')
  await p.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(p.getByText('That link is from an older email, or it was already used.')).toBeVisible()
  await p.goto(
    `/auth/confirm?token_hash=${encodeURIComponent('valid-token-hash-for:link@example.test')}&next=${encodeURIComponent('/.//evil.example')}`,
  )
  await p.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(p.getByRole('heading', { name: 'Your Leagues' })).toBeVisible()
  expect(new URL(p.url()).host).toBe('localhost:3101')
})
test('an old link, or asking twice, never leaves anyone stuck', async ({ browser }) => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }),
    p = await c.newPage(),
    email = 'hurry@example.test',
    signIn = p.getByRole('button', { name: 'Sign In', exact: true })
  await p.goto('/login?next=/rules')
  await p.getByLabel('Email').fill(email)
  await p.getByRole('button', { name: 'Send Me A Sign In Link' }).click()
  await expect(p.getByText(`We emailed ${email}`)).toBeVisible()
  await p.screenshot({ path: 'test-results/sign-in-code.png', fullPage: true })

  // The button in an older email. The newest email's code works right there, with the address already filled in.
  await p.goto('/auth/confirm?token_hash=expired-token-hash-000000&next=/rules')
  await p.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(p.getByText('That link is from an older email')).toBeVisible()
  await expect(p.getByLabel('Email')).toHaveValue(email)
  await p.screenshot({ path: 'test-results/sign-in-old-link.png', fullPage: true })
  await p.getByLabel('Six-digit code').fill('111111')
  await signIn.click()
  await expect(p.getByText('That code didn’t work.')).toBeVisible()

  // Coming back to the sign-in page keeps the code box, and asking again too soon keeps it as well.
  await p.getByRole('link', { name: 'Get a new email' }).click()
  await expect(p.getByLabel('Six-digit code')).toBeVisible()
  await p.getByRole('button', { name: 'Send A New Email' }).click()
  await expect(p.getByText('that email still works')).toBeVisible()
  await p.screenshot({ path: 'test-results/sign-in-too-soon.png', fullPage: true })
  await p.getByRole('button', { name: 'Use Another Address' }).click()
  await expect(p.getByLabel('Six-digit code')).toHaveCount(0)
  await p.reload()
  await p.getByLabel('Email').fill(email)
  await p.getByRole('button', { name: 'Send Me A Sign In Link' }).click()
  await expect(p.getByText('that email still works')).toBeVisible()
  await p.goto('/auth/confirm?token_hash=expired-token-hash-000000&next=/rules')
  await p.getByRole('button', { name: 'Finish signing in' }).click()
  await audit(browser, p, [
    '/login',
    '/auth/confirm?error_code=otp_expired',
    '/auth/confirm?token_hash=expired-token-hash-000000',
  ])
  await p.getByLabel('Six-digit code').fill('246 810')
  await signIn.click()
  await expect(p).toHaveURL(/3101\/rules$/)
  // Signed in, and the address is forgotten. A second tap on a used link just carries on.
  expect((await c.cookies()).some((x) => x.name === 'overtime-sign-in')).toBe(false)
  await p.goto('/auth/confirm?token_hash=expired-token-hash-000000&next=/rules')
  await p.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(p).toHaveURL(/3101\/rules$/)
})
test('the stock email link signs in the browser that asked, and no other', async ({ browser }) => {
  const link = `/auth/confirm?code=${encodeURIComponent('valid-code-for:stock@example.test')}&next=/rules`
  const asked = await (await browser.newContext()).newPage()
  await asked.goto('/login')
  await asked.getByLabel('Email').fill('stock@example.test')
  await asked.getByRole('button', { name: 'Send Me A Sign In Link' }).click()
  await expect(asked.getByText('We emailed stock@example.test')).toBeVisible()
  const other = await (await browser.newContext()).newPage()
  await other.goto(link)
  await other.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(other.getByText('opened in a different browser')).toBeVisible()
  await asked.goto(link)
  await asked.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(asked).toHaveURL(/3101\/rules$/)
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
