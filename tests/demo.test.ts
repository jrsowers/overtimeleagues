import { describe, expect, it } from 'vitest'
import { crossSite } from '@/lib/demo'

const main = 'https://example.test',
  demo = 'https://demo.example.test'
const at = (host: string, path: string, d: string | null = demo) => crossSite(host, path, main, d)
describe('the demo and main sites', () => {
  it('keeps the demo league on the demo site and everything else on the main one', () => {
    expect(at('demo.example.test', '/')).toBe(`${demo}/l/demo`)
    expect(at('demo.example.test', '/l/demo/roster')).toBeNull()
    expect(at('demo.example.test', '/login')).toBe(`${main}/login`)
    expect(at('demo.example.test', '/l/demolition')).toBe(`${main}/l/demolition`)
    expect(at('example.test', '/l/demo/rules')).toBe(`${demo}/l/demo/rules`)
    expect(at('example.test', '/l/demolition')).toBeNull()
    expect(at('example.test', '/')).toBeNull()
  })
  it('sends nobody anywhere until the demo has an address, and never off both sites', () => {
    expect(at('example.test', '/l/demo', null)).toBeNull()
    expect(new URL(at('demo.example.test', '//evil.test/x')!).host).toBe('example.test')
  })
})
