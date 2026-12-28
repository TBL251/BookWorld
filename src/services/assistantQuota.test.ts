import { beforeEach, expect, test, vi } from 'vitest'
import { localQuota } from './assistantQuota'

beforeEach(() => {
  const stored: Record<string, string> = {}
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored[key] ?? null,
    setItem: (key: string, value: string) => (stored[key] = value),
  })
})
const evening = new Date('2026-12-28T16:59:00Z')
const afterMidnight = new Date('2026-12-28T17:01:00Z')
const ask = (tier: 'free' | 'silver' | 'platinum', now = evening, id = 'linh') => localQuota(id, tier, true, now)

test('questions run out, start again after midnight in Vietnam, and belong to one account', () => {
  for (const used of [1, 2, 3]) expect(ask('free')).toEqual({ ok: true, quota: { used, limit: 3 } })
  expect(ask('free').ok).toBe(false)
  expect(localQuota('linh', 'free', false, evening)).toEqual({ ok: true, quota: { used: 3, limit: 3 } })
  expect(ask('free', evening, 'an')).toMatchObject({ quota: { used: 1 } })
  expect(ask('free', afterMidnight)).toMatchObject({ quota: { used: 1 } })
})

test('a new tier keeps the count and changes the limit', () => {
  for (let i = 0; i < 3; i++) ask('free')
  expect(ask('silver')).toEqual({ ok: true, quota: { used: 4, limit: 10 } })
  expect(ask('free').ok).toBe(false)
  for (let i = 0; i < 30; i++) expect(ask('platinum').ok).toBe(true)
})
