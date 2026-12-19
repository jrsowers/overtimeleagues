# Overtime Leagues

Fantasy football for the NFL playoffs. Pick 16 players, at least one from each of the 14 playoff teams and no more than two from any. Rosters lock an hour before the first Wild Card game, and the highest total after the Super Bowl wins.

Built with Next.js, Supabase and Vercel. Stats come from Sleeper, schedules and seeds from ESPN. A non-commercial project, not affiliated with the NFL, its teams, Sleeper or ESPN.

## Run it

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. `npx supabase db push`
4. `npm run seed:demo`
5. `npm run dev`, then open http://localhost:3100

See [docs/SPEC.md](docs/SPEC.md) for how it works.
