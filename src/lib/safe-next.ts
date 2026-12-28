/** Where signing in lands when no page asked for it. The homepage is the same for everyone. */
const HOME = '/dashboard'
/** Only ever return to a path on this site, so a crafted login link cannot bounce someone elsewhere. */
export function safeNext(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.length > 300 || raw === '/') return HOME
  try {
    const u = new URL(raw, 'https://x.invalid')
    // Check the result, not just the input: "/.//evil.example" tidies up into "//evil.example".
    return u.origin === 'https://x.invalid' && !raw.includes('\\') && !u.pathname.startsWith('//')
      ? u.pathname + u.search
      : HOME
  } catch {
    return HOME
  }
}
