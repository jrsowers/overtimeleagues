import { describe, expect, it } from 'vitest'
import { crossSite, isDemoHome } from '@/lib/demo'

const main = 'https://example.test',
  demo = 'https://demo.example.test'
const at = (host: string, path: string, d: string | null = demo) => crossSite(host, path, main, d)
describe('the demo and main sites', () => {
  it('shows one page on the demo site and sends everything else where it belongs', () => {
    expect(at('demo.example.test', '/')).toBeNull()
    expect(isDemoHome('demo.example.test', '/', demo)).toBe(true)
    expect(isDemoHome('example.test', '/', demo)).toBe(false)
    for (const host of ['example.test', 'demo.example.test'])
      for (const page of ['', '/roster', '/rules', '/settings']) expect(at(host, `/l/demo${page}`)).toBe(demo)
    expect(at('demo.example.test', '/login')).toBe(`${main}/login`)
    expect(at('demo.example.test', '/l/demolition')).toBe(`${main}/l/demolition`)
    expect(at('example.test', '/l/demolition')).toBeNull()
    expect(at('example.test', '/')).toBeNull()
  })
  it('sends nobody anywhere until the demo has an address, and never off both sites', () => {
    expect(at('example.test', '/l/demo', null)).toBeNull()
    expect(isDemoHome('example.test', '/', null)).toBe(false)
    expect(new URL(at('demo.example.test', '//evil.test/x')!).host).toBe('example.test')
  })
})
