import { describe, expect, it } from 'vitest'
import { checkRoster, openSlot, type Pick, type PoolPlayer } from '@/lib/roster/validate'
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
