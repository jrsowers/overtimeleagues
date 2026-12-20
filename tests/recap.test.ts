import { describe, expect, it } from 'vitest'
import season from './fixtures/season-2025.json'
import { legalRoster } from './support/db'
import { buildBoard } from '@/lib/scoring/board'
import type { GameRow } from '@/lib/season/status'
import { DEMO_RECAPS } from '@/content/demo-recaps'
import { HOST } from '@/content/host'
import { generateRecap } from '@/lib/recap/generate'
import { plain } from '@/lib/recap/rich'
import { RecapSchema } from '@/lib/recap/blocks'

const games = season.games as unknown as GameRow[],
  entries = ['Ann', 'Bo', 'Cy'].map((m, i) => ({ id: `e${i}`, team_name: `Team ${m}`, manager_name: m })),
  asOf = (round: number) =>
    buildBoard({
      entries: [...entries, { id: 'late', team_name: 'No Show', manager_name: 'Di' }],
      picks: entries.flatMap((e) => legalRoster().map((p) => ({ ...p, entry_id: e.id }))),
      players: season.players.map((p) => ({ ...p, injury_status: null })),
      stats: season.player_stats.filter((s) => s.round <= round),
      adjustments: [{ entry_id: 'e1', round: 1, points: 5 }],
      games: games.filter((g) => g.round <= round),
      teams: [...new Set(season.players.map((p) => p.team))].map((team) => ({
        team,
        has_bye: !games.some((g) => g.round === 1 && [g.home, g.away].includes(team)),
      })),
      round,
    }),
  write = (round: number, lastCall?: string, seed = 'x') =>
    generateRecap(asOf(round), round, {
      games: games.filter((g) => g.round <= round),
      nicknames: new Map(),
      seed,
      lastCall,
    })!

describe('the automatic recap', () => {
  it('opens with the catchphrase, stays well formed, and leaves out teams with no roster', () => {
    for (const round of [1, 2, 3, 4]) {
      const r = write(round),
        text = JSON.stringify(r)
      expect(RecapSchema.safeParse(r).success).toBe(true)
      expect(text).toContain('What’s up, Sportsfans?!')
      expect(text).not.toMatch(/undefined|NaN|null points|No Show/)
      expect(r).toEqual(write(round))
    }
  })
  it('is always hosted by Blitz Kensington', () => {
    expect(HOST.name).toBe('Blitz Kensington')
    expect(HOST.name.startsWith(HOST.first)).toBe(true)
    const text = JSON.stringify([HOST, DEMO_RECAPS, [1, 2, 3, 4].map((r) => write(r))])
    expect(text).toContain('Blitz')
    expect(text).not.toMatch(/\brex\b|mahogany/i)
  })
  it('roasts in headlines short enough for a subject line, with every mark closed', () => {
    for (const round of [1, 2, 3, 4])
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const r = write(round, 'Team Cy', seed),
          words = r.body.flatMap((b) =>
            b.type === 'list' ? b.items : 'text' in b ? [b.text] : 'note' in b && b.note ? [b.note] : [],
          )
        expect(r.title.length).toBeLessThanOrEqual(80)
        for (const w of words) expect(plain(w)).not.toContain('*')
      }
    for (const d of DEMO_RECAPS) expect(d.title.length).toBeLessThanOrEqual(70)
  })
  it('writes a headline like a news story, naming a player, a winner and a loser', () => {
    const [first, second] = asOf(4).map((r) => r.manager_name.split(' ')[0])
    expect(write(4).title).toMatch(new RegExp(`^.+ carries ${first} to the title and crushes ${second}’s dreams$`))
  })
  it('names a leader who is really leading', () => {
    expect(asOf(1)[0].team_name).toBe('Team Bo')
    expect(JSON.stringify(write(1))).toContain('Team Bo')
  })
})
