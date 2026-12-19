# Overtime Leagues

Postseason fantasy football. Read `docs/SPEC.md` for the rules and `docs/OPEN-QUESTIONS.md` for what is undecided. This app is separate from The Lab Rats: share ideas, never code paths, databases or keys.

## Rules that matter

- **Never use the Supabase MCP tools (`mcp__supabase__*`).** They are signed in to a different account. Use the Supabase CLI, and check `supabase/.temp/project-ref` before any push.
- **This repository is public.** No secrets, no real participants' names, emails or payment details, including in fixtures.
- The browser never queries the database. Reads go through `src/lib/data`, writes through `src/app/actions.ts`, and both check who is asking.
- Rosters are private until lock, including from the commissioner. `getBoard` returns nothing before then; keep it that way.
- Roster rules live in two places on purpose: `src/lib/roster/validate.ts` (instant feedback) and `submit_roster` in SQL (the authority). Change them together.
- Scoring lives in `src/lib/scoring/rules.ts`, which also renders the rules page. Never restate a point value elsewhere.
- Every schema change is a migration. Every sync write is an upsert, and a provider failure keeps the last good data.
- Read `node_modules/next/dist/docs/` before writing Next.js code.

## Commands

`npm run dev` (port 3100) · `npm test` · `npm run typecheck` · `npm run lint` · `npm run test:e2e` (production build against a local Supabase stand-in; also checks every page at five widths) · `npm run verify:rls` · `npm run sync` · `npm run seed:demo`
