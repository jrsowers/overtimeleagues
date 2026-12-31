import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { justEmailed } from '@/lib/sign-in'

describe('sign-in emails', () => {
  it('tells an address emailed moments ago from a site that has run out of emails', () => {
    const code = 'over_email_send_rate_limit'
    expect(justEmailed({ code, message: 'For security purposes, you can only request this after 39 seconds.' })).toBe(
      true,
    )
    expect(justEmailed({ code, message: 'email rate limit exceeded' })).toBe(false)
    expect(justEmailed({ code: 'unexpected_failure', message: 'after 3 seconds' })).toBe(false)
  })
  it('never share a subject, or Gmail stacks them and people tap an old link', () => {
    expect(readFileSync('scripts/configure-auth.sh', 'utf8')).toMatch(/"\{\{ \.Token \}\} is your [^"]*" as \$s/)
    const html = readFileSync('supabase/templates/sign-in.html', 'utf8')
    expect(html).toContain('{{ .Token }}')
    expect(html).toContain('{{ .RedirectTo }}&token_hash={{ .TokenHash }}')
  })
})
