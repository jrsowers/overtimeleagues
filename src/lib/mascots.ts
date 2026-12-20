/**
 * Every team keeps one helmet color for the season, on the leaderboard and in the
 * scramble. Colors are dealt in the order teams joined and repeat only after 25.
 */
export const MASCOT_COLORS = [
  '#f47321', // orange
  '#3f8efc', // blue
  '#2fb573', // green
  '#e5484d', // red
  '#f5c542', // gold
  '#9b6cf0', // purple
  '#20b8c9', // teal
  '#ef6fae', // pink
  '#a3c644', // lime
  '#8a5a2b', // brown
  '#96d2ff', // sky
  '#002db4', // royal blue
  '#b4005a', // raspberry
  '#008700', // kelly green
  '#ffb4f0', // bubblegum
  '#3c3c5a', // slate
  '#a58700', // mustard
  '#780078', // plum
  '#007887', // deep teal
  '#c3a596', // tan
  '#c33cb4', // magenta
  '#004b00', // forest
  '#781e0f', // brick
  '#694bb4', // violet
  '#967896', // mauve
] as const

export const mascotColor = (n: number) => MASCOT_COLORS[n % MASCOT_COLORS.length]

/** Each entry's place in the joining order. Pass every entry, eligible or not, so nobody's color depends on who paid. */
export const dealMascots = (entries: { id: string; created_at: string }[]) =>
  new Map(
    [...entries]
      .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id))
      .map((e, i) => [e.id, i]),
  )
