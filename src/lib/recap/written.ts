/**
 * Publishes a hand-written recap. The writer supplies words; scores and
 * standings are dropped in from the database where the draft says
 * {"type":"scores"} and {"type":"standings"}, so nobody can mistype them.
 */
import { z } from 'zod'
import type { JsonValue } from '@/types/json'
import type { Database } from '@/types/supabase'
import { ok, type Db } from '@/lib/sync/run'
import { BlockSchema, RecapSchema } from './blocks'
import { gamesBlock, loadAsOf, standingsBlock } from './as-of'

const DraftSchema = RecapSchema.extend({
  body: z.array(z.union([BlockSchema, z.object({ type: z.enum(['scores', 'standings']) })])).min(3),
})
export type Draft = z.infer<typeof DraftSchema>

export async function publishWritten(
  db: Db,
  league: Database['public']['Tables']['leagues']['Row'],
  round: number,
  raw: unknown,
) {
  const draft = DraftSchema.parse(raw),
    at = await loadAsOf(db, league),
    rows = at.boardAt(round).filter((r) => r.roster.length)
  for (const b of draft.body)
    if (b.type === 'call' && !rows.some((r) => r.team_name === b.pick)) throw new Error(`no team called "${b.pick}"`)
  const body = draft.body.map((b) =>
    b.type === 'scores'
      ? gamesBlock(at.gamesAt(round), round)
      : b.type === 'standings'
        ? standingsBlock(rows, round)
        : b,
  )
  ok(
    await db.from('recaps').upsert(
      {
        league_id: league.id,
        round,
        title: draft.title,
        summary: draft.summary,
        body: body as unknown as JsonValue,
        source: 'written',
      },
      { onConflict: 'league_id,round' },
    ),
    'recap',
  )
}
