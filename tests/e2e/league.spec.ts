import { expect, test, type Browser, type Page } from '@playwright/test'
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
let owner: Page, player: Page, league: string, invite: string
const roster = legalRoster()

test('only an approved account can create a league', async ({ browser }) => {
  owner = await person(browser, 'owner@example.test')
  await owner.goto('/leagues/new')
  await expect(owner.getByText('can’t create leagues yet')).toBeVisible()
  await sql(`update profiles set can_create_leagues = true`)
  await owner.reload()
  await owner.getByLabel('League name').fill('Test League')
  await owner.getByLabel('How to pay you').fill('Pay me at the party')
  await owner.getByRole('button', { name: 'Create league' }).click()
  await owner.waitForURL(/\/l\/test-league-\w+\/commish/)
  league = owner.url().replace(/.*(\/l\/[^/]+).*/, '$1')
  invite = new URL((await owner.locator('code').textContent())!).pathname
})
test('an invite leads through sign-in and back, with the scoring shown', async ({ browser }) => {
  player = await person(browser, 'player@example.test', invite)
  await expect(player).toHaveURL(new RegExp(invite))
  await expect(player.getByText('Extra point missed')).toBeVisible()
  await player.getByLabel('Your name').fill('Pat')
  await player.getByLabel('Team name').fill('Pat Attack')
  await player.getByRole('button', { name: 'Join league' }).click()
  await player.waitForURL(/roster$/)
})
test('a third player from one team turns red and blocks submitting', async () => {
  const bills = season.players
    .filter((p) => p.team === 'BUF' && ['RB', 'WR', 'QB'].includes(p.position))
    .sort((a, b) => b.season_points - a.season_points)
    .slice(0, 3)
    .map((p) => p.player_id)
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
  const [{ id }] = await sql('select id from entries'),
    responses: string[] = []
  expect((await owner.goto(`${league}/team/${id}`))?.status()).toBe(404)
  for (const p of ['', '/picks', '/commish', '/recaps']) {
    await owner.goto(league + p)
    responses.push(await owner.content())
  }
  for (const r of roster.slice(0, 12)) expect(responses.join()).not.toContain(name(r.player_id))
  expect(responses.join()).not.toContain('player@example.test')
  expect((await owner.goto(`${league}/commish/roster/${id}`))?.status()).toBe(404)
  expect((await player.goto(`${league}/commish`))?.status()).toBe(404)
  const outsider = await person(browser, 'outsider@example.test')
  for (const p of ['', '/roster', '/picks', '/commish', `/team/${id}`])
    expect((await outsider.goto(league + p))?.status(), p).toBe(404)
  const anon = await (await browser.newContext()).newPage()
  await anon.goto(league)
  await expect(anon).toHaveURL(/\/login/)
})
test('pages before lock fit every screen', async ({ browser }) => {
  test.setTimeout(180_000)
  await audit(browser, player, [
    '/',
    '/rules',
    invite,
    league,
    `${league}/roster`,
    `${league}/picks`,
    `${league}/recaps`,
  ])
  await audit(browser, owner, ['/leagues/new', `${league}/commish`])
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
  await sql(
    `insert into player_stats (year, round, player_id, stats, points, appeared) select 2026, round, player_id, stats, points, appeared from jsonb_populate_recordset(null::player_stats, '${stats}')`,
  )
  await sql(`update seasons set first_kickoff = now()`)
  await player.waitForTimeout(1200)
  await expect(player.getByText('Rosters are locked')).toBeVisible()
  await player.goto(`${league}/roster`)
  await expect(player.getByRole('dialog', { name: 'Divisional round' })).toBeVisible()
  await expect(player.getByText('still alive').first()).toBeVisible()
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
test('the commissioner can mark paid and adjust a score, in the open', async () => {
  await owner.goto(`${league}/commish`)
  const skip = owner.getByRole('button', { name: 'Skip' })
  await skip
    .waitFor({ timeout: 3000 })
    .then(() => skip.click())
    .catch(() => {})
  await owner.getByRole('button', { name: 'Mark paid' }).click()
  await expect(owner.getByText('1 of 1 paid, $10 collected')).toBeVisible()
  await owner.getByLabel('Points to add or take away').fill('-2')
  await owner.getByRole('button', { name: 'Add adjustment' }).click()
  await owner.getByLabel('Reason').fill('Stat correction')
  await owner.getByRole('button', { name: 'Add adjustment' }).click()
  await expect(owner.getByText('Adjustment added.')).toBeVisible()
  await player.goto(`${league}/roster`)
  await expect(player.getByText('Stat correction')).toBeVisible()
})
test('pages after lock fit every screen', async ({ browser }) => {
  test.setTimeout(180_000)
  const [{ id }] = await sql('select id from entries')
  await audit(browser, player, [league, `${league}/roster`, `${league}/picks`])
  await audit(browser, owner, [`${league}/commish`, `${league}/commish/roster/${id}`])
})
test('sign-in links wait for a tap, and bad ones or off-site returns go nowhere', async ({ browser }) => {
  const p = await (await browser.newContext()).newPage()
  await p.goto('/auth/confirm?token_hash=expired-token-hash-000000&next=/rules')
  await p.getByRole('button', { name: 'Finish signing in' }).click()
  await expect(p.getByText('has expired or was already used')).toBeVisible()
  await p.goto(
    `/auth/confirm?token_hash=${encodeURIComponent('valid-token-hash-for:link@example.test')}&next=${encodeURIComponent('//evil.example')}`,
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
test('the sync endpoint needs its secret', async ({ request }) => {
  expect((await request.get('/api/cron/sync')).status()).toBe(401)
  expect((await request.get('/api/cron/sync', { headers: { authorization: 'Bearer wrong-cron' } })).status()).toBe(401)
})
