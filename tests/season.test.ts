import { describe, expect, it } from 'vitest'
import unset from './fixtures/espn-wildcard-unset.json'
import set from './fixtures/espn-wildcard-2025.json'
import s25 from './fixtures/espn-standings-2025.json'
import s26 from './fixtures/espn-standings-2026.json'
import { confirmedField, parseOdds, parseScoreboard, parseSeeds } from '@/lib/providers/espn'
import { currentRound, gameClock, roundComplete, teamStatus, type GameRow } from '@/lib/season/status'
import { decideSync } from '@/lib/sync/cadence'

describe('the playoff field', () => {
  it('stays closed while ESPN still shows placeholders', () => {
    const g = parseScoreboard(unset, 1)
    expect(g).toHaveLength(6)
    expect(g.every((x) => x.home === null && !x.timeConfirmed)).toBe(true)
    expect(confirmedField(parseSeeds(s26), g)).toBeNull()
  })
  it('opens with the right fourteen teams and two byes', () => {
    const f = confirmedField(parseSeeds(s25), parseScoreboard(set, 1))!
    expect(f).toHaveLength(14)
    expect(
      f
        .filter((t) => t.has_bye)
        .map((t) => t.team)
        .sort(),
    ).toEqual(['DEN', 'SEA'])
  })
  it('refuses seeds that disagree with the bracket', () => {
    expect(confirmedField(parseSeeds(s26), parseScoreboard(set, 1))).toBeNull()
  })
})
const g = (
  round: number,
  home: string,
  away: string,
  state: GameRow['state'],
  winner: string | null = null,
  extra = {},
): GameRow => ({
  id: `${round}${home}`,
  round,
  home,
  away,
  state,
  winner,
  kickoff: '2027-01-16T21:30:00Z',
  home_score: 0,
  away_score: 0,
  detail: null,
  ...extra,
})
describe('team status', () => {
  const games = [g(1, 'A', 'B', 'post', 'A'), g(1, 'C', 'D', 'in')]
  it('tracks byes, live games and eliminations', () => {
    expect(teamStatus('A', 1, games, false)).toBe('played')
    expect(teamStatus('B', 1, games, false)).toBe('eliminated')
    expect(teamStatus('B', 2, games, false)).toBe('eliminated')
    expect(teamStatus('C', 1, games, false)).toBe('playing')
    expect(teamStatus('Z', 1, games, true)).toBe('bye')
    expect(teamStatus('A', 2, games, false)).toBe('alive')
  })
  it('does not finish a round until every game is in', () => {
    expect(roundComplete(1, games)).toBe(false)
    expect(currentRound(games)).toBe(1)
  })
})
describe('cadence', () => {
  const now = new Date('2027-01-16T22:00:00Z'),
    ago = (s: number) => new Date(now.getTime() - s * 1000)
  it('goes live around kickoff and throttles to once a minute', () => {
    expect(decideSync({ now, games: [g(1, 'A', 'B', 'pre')], lastLive: null, lastRoutine: ago(60) }).action).toBe(
      'LIVE',
    )
    expect(decideSync({ now, games: [g(1, 'A', 'B', 'in')], lastLive: ago(20), lastRoutine: null }).action).toBe('IDLE')
  })
  it('keeps settling after the whistle, then rests', () => {
    expect(
      decideSync({
        now,
        games: [g(1, 'A', 'B', 'post', 'A', { final_at: ago(600).toISOString() })],
        lastLive: ago(60),
        lastRoutine: ago(60),
      }).action,
    ).toBe('LIVE')
    expect(
      decideSync({
        now,
        games: [g(1, 'A', 'B', 'post', 'A', { final_at: ago(9000).toISOString() })],
        lastLive: ago(60),
        lastRoutine: ago(60),
      }).action,
    ).toBe('IDLE')
  })
})

describe('odds', () => {
  const bet = (spread: number, ml: object) => ({ provider: { name: 'DraftKings' }, spread, overUnder: 44.5, ...ml })
  it('reads the favorite from the home team’s spread, in either of ESPN’s two shapes', () => {
    const price = (odds: string) => ({ close: { odds } })
    expect(parseOdds([bet(-13.5, { moneyline: { home: price('-990'), away: price('+660') } })], 'GB', 'MIA')).toEqual({
      favorite: 'GB',
      spread: 13.5,
      over_under: 44.5,
      home_ml: -990,
      away_ml: 660,
      source: 'DraftKings',
    })
    expect(
      parseOdds([bet(10, { homeTeamOdds: { moneyLine: 410 }, awayTeamOdds: { moneyLine: -550 } })], 'CAR', 'LAR'),
    ).toMatchObject({ favorite: 'LAR', spread: 10, home_ml: 410, away_ml: -550 })
  })
  it('handles an even game, missing prices and junk without failing', () => {
    expect(parseOdds([bet(0, { moneyline: { home: { close: { odds: 'EVEN' } }, away: {} } })], 'A', 'B')).toMatchObject(
      {
        favorite: null,
        spread: 0,
        home_ml: 100,
        away_ml: null,
      },
    )
    expect(parseOdds([{ spread: 'lots' }, null], 'A', 'B')).toBeNull()
    expect(parseOdds(null, 'A', 'B')).toBeNull()
  })
})

describe('the corner of a game tile', () => {
  const at = (state: GameRow['state'], detail: string | null) => gameClock({ state, detail })
  it('is blank before kickoff and FINAL afterwards, overtime included', () => {
    expect(at('pre', '1/10 - 4:30 PM EST')).toBe('')
    expect(at('post', 'Final')).toBe('FINAL')
    expect(at('post', 'Final/OT')).toBe('FINAL')
  })
  it('shows the quarter and the time left', () => {
    expect(at('in', '5:32 - 3rd')).toBe('Q3 5:32')
    expect(at('in', '10:00 - OT')).toBe('OT 10:00')
    expect(at('in', '4:10 - 2OT')).toBe('2OT 4:10')
    expect(at('in', 'End of 1st')).toBe('End of Q1')
    expect(at('in', 'Halftime')).toBe('Halftime')
    expect(at('in', null)).toBe('Live')
  })
})
