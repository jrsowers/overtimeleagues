import { describe, expect, it } from 'vitest'
import { checkRoster, openSlot, rosterTodo, type Pick, type PoolPlayer } from '@/lib/roster/validate'
import { SLOTS, slotPosition, POSITIONS } from '@/lib/season/config'

const teams = Array.from({ length: 14 }, (_, i) => ({ team: `T${i}`, name: `Team ${i}` }))
const players = new Map<string, PoolPlayer>()
for (const t of teams)
  for (const p of POSITIONS)
    for (const n of [1, 2, 3])
      players.set(`${t.team}-${p}-${n}`, {
        player_id: `${t.team}-${p}-${n}`,
        full_name: `${p}${n}`,
        position: p,
        team: t.team,
      })
const valid: Pick[] = SLOTS.map((slot, i) => ({ slot, player_id: `T${i % 14}-${slotPosition(slot)}-1` }))
const swap = (i: number, id: string) => valid.map((p, k) => (k === i ? { ...p, player_id: id } : p))

describe('rosterTodo', () => {
  it('has nothing left for a legal roster, and everything for an empty one', () => {
    expect(rosterTodo(valid, players, teams)).toEqual({ over: [], gone: 0, open: [], missing: [], swaps: 0 })
    const all = rosterTodo([], players, teams)
    expect(all.open.reduce((n, p) => n + p.count, 0)).toBe(16)
    expect(all.missing).toHaveLength(14)
    expect(all.swaps).toBe(0)
  })
  it('names the players on a crowded team, whose exit makes room for the missing one', () => {
    const r = rosterTodo(swap(5, `T0-${slotPosition(SLOTS[5])}-2`), players, teams)
    expect(r.over).toHaveLength(1)
    expect(r.over[0]).toMatchObject({ team: 'T0', extra: 1 })
    expect(r.over[0].players).toHaveLength(3)
    expect(r.missing.map((t) => t.team)).toEqual(['T5'])
    expect(r.swaps).toBe(0)
  })
  it('asks for a swap when every spot is taken and a team is still missing', () => {
    // T2 takes T5's place: three teams with two players, nobody over, one team left out.
    const r = rosterTodo(swap(5, `T2-${slotPosition(SLOTS[5])}-2`), players, teams)
    expect(r).toMatchObject({ over: [], open: [], swaps: 1 })
    expect(r.missing).toHaveLength(1)
  })
  it('counts a player who left the pool once, with a spot to fill', () => {
    const r = rosterTodo(swap(3, 'nobody'), players, teams)
    expect(r.gone).toBe(1)
    expect(r.open).toEqual([{ position: slotPosition(SLOTS[3]), count: 1 }])
  })
})
describe('checkRoster', () => {
  it('accepts sixteen picks covering all fourteen teams', () => {
    const r = checkRoster(valid, players, teams)
    expect(r.valid).toBe(true)
    expect(r.filled).toBe(16)
    expect(r.teams.filter((t) => t.state === 'full')).toHaveLength(2)
  })
  it('flags a third player from one team and the team left uncovered', () => {
    const r = checkRoster(swap(5, `T0-${slotPosition(SLOTS[5])}-2`), players, teams)
    expect(r.teams[0]).toMatchObject({ count: 3, state: 'over' })
    expect(r.teams[5].state).toBe('missing')
    expect(r.valid).toBe(false)
    expect(r.issues[0]).toContain('3 of 2')
  })
  it('rejects incomplete, wrong-position, duplicate and unknown picks', () => {
    expect(checkRoster(valid.slice(1), players, teams).valid).toBe(false)
    expect(checkRoster(swap(0, 'T0-K-1'), players, teams).valid).toBe(false)
    expect(checkRoster(swap(15, valid[14].player_id), players, teams).valid).toBe(false)
    expect(checkRoster(swap(3, 'nobody'), players, teams).valid).toBe(false)
  })
  it('finds the next open slot', () => {
    expect(openSlot('RB', [{ slot: 'RB1', player_id: 'x' }])).toBe('RB2')
    expect(openSlot('QB', valid)).toBeNull()
  })
})
