import { expect, it } from 'vitest'
import { tourCookieDomain } from '@/lib/tour-cookie'

it('shares the tour cookie between the main site and the demo, and nowhere else', () => {
  const main = 'https://example.test'
  expect(tourCookieDomain('example.test', main)).toBe('example.test')
  expect(tourCookieDomain('demo.example.test:443', main)).toBe('example.test')
  expect(tourCookieDomain('notexample.test', main)).toBeUndefined()
  expect(tourCookieDomain('preview.vercel.app', main)).toBeUndefined()
  expect(tourCookieDomain('demo.localhost:3101', 'http://localhost:3101')).toBeUndefined()
  expect(tourCookieDomain('example.test', undefined)).toBeUndefined()
})
