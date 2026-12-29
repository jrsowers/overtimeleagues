/**
 * Every team keeps one look for the season, on the leaderboard and in the scramble: a helmet
 * color and a leg color. The database deals each team its number as it joins (`entries.mascot`),
 * the lowest one free in its league, so no two teams match and nobody's look ever changes.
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

/**
 * The first 25 teams match from head to toe. After that the helmets come around again on other
 * legs, two colors along each time, which keeps every helmet well apart from its legs.
 */
export const mascotColors = (n: number) => {
  const size = MASCOT_COLORS.length,
    lap = Math.floor(n / size)
  return { helmet: MASCOT_COLORS[n % size], legs: MASCOT_COLORS[(n + lap * 2) % size] }
}
