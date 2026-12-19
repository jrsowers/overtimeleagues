/** Only ever return to a path on this site, so a crafted login link cannot bounce someone elsewhere. */
export function safeNext(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.length > 300) return '/'
  try {
    const u = new URL(raw, 'https://x.invalid')
    return u.origin === 'https://x.invalid' && !raw.startsWith('//') && !raw.includes('\\')
      ? u.pathname + u.search
      : '/'
  } catch {
    return '/'
  }
}
