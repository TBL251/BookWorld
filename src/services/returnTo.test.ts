import { beforeEach, expect, test, vi } from 'vitest'
import { peekPlace, rememberPlace, takePlace } from './returnTo'

const stored = new Map<string, string>()
beforeEach(() => {
  stored.clear()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  })
})

test('a place is given back once', () => {
  rememberPlace('/membership/pay?goi=gold', 'để mua gói Gold')
  expect(peekPlace()).toEqual({ path: '/membership/pay?goi=gold', reason: 'để mua gói Gold' })
  expect(takePlace()).toEqual({ path: '/membership/pay?goi=gold', reason: 'để mua gói Gold' })
  expect(takePlace()).toBeNull()
})

test('it is forgotten after half an hour', () => {
  rememberPlace('/store/so-do', 'x', 0)
  expect(peekPlace(30 * 60_000 - 1)).not.toBeNull()
  expect(takePlace(30 * 60_000)).toBeNull()
})

test.each(['https://evil.com', '//evil.com', '/\\evil.com', 'store', ''])('it never leads out of the site: %s', (path) => {
  rememberPlace(path, 'x')
  expect(takePlace()).toBeNull()
})

test('damaged or refused storage is nothing', () => {
  stored.set('bookworld:return-to', '{"path":')
  expect(takePlace()).toBeNull()
  vi.stubGlobal('sessionStorage', undefined)
  rememberPlace('/store', 'x')
  expect(takePlace()).toBeNull()
})
