/** What a recap is made of. Text may use **bold** and *italic* (./rich.ts). One schema for the automatic writer, the hand-written ones and the page. */
import { z } from 'zod'

const text = z.string().trim().min(1)
export const BlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text }),
  z.object({ type: z.literal('heading'), text }),
  z.object({ type: z.literal('quote'), text }),
  z.object({ type: z.literal('list'), ordered: z.boolean().default(false), items: z.array(text).min(1) }),
  z.object({ type: z.literal('stat'), label: text, value: text, note: text.optional() }),
  z.object({
    type: z.literal('games'),
    games: z.array(
      z.object({ home: text, away: text, home_score: z.number(), away_score: z.number(), ot: z.boolean() }),
    ),
  }),
  z.object({
    type: z.literal('table'),
    rows: z.array(
      z.object({
        rank: z.number(),
        name: text,
        manager: z.string(),
        round: z.number(),
        total: z.number(),
        move: z.number().nullable(),
      }),
    ),
  }),
  /** Blitz's prediction: `pick` will be in first place after the next round. Settled in the next recap. */
  z.object({ type: z.literal('call'), pick: text, text }),
])
export type RecapBlock = z.infer<typeof BlockSchema>
export const RecapSchema = z.object({
  title: text.max(90),
  summary: text.max(300),
  body: z.array(BlockSchema).min(3),
})
export type Recap = z.infer<typeof RecapSchema>
/** A saved recap that no longer fits the schema shows what it can instead of failing the page. */
export const readBody = (raw: unknown): RecapBlock[] =>
  (Array.isArray(raw) ? raw : []).flatMap((b) => {
    const p = BlockSchema.safeParse(b)
    return p.success ? [p.data] : []
  })
