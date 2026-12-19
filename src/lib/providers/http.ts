/** Server-side only. The browser never calls a stats provider. */
export async function getJson(url: string, timeoutMs = 20_000): Promise<unknown> {
  let last: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(timeoutMs),
        cache: 'no-store',
        headers: { 'User-Agent': 'fantasy-postseason-app' },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`)
      return await res.json()
    } catch (e) {
      last = e
    }
  }
  throw last
}
