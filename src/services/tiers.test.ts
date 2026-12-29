import { expect, test } from 'vitest'
import { findTier } from '../data/membership'
import type { Account } from '../types'
import { canPay, daysLeft, paidUntil, tierGains } from './tiers'

const now = new Date('2026-12-28T05:00:00Z')
const later = (days: number) => new Date(now.getTime() + days * 86_400_000)
const on = (tier: Account['tier'], days: number) => ({ tier, expiresAt: tier === 'free' ? null : later(days).toISOString() }) as Account

test('a tier is described by what it adds to another', () => {
  expect(tierGains(findTier('gold'), findTier('silver'))).toEqual([
    'Giảm 10% giá sách',
    '15 điểm cho mỗi 10.000đ',
    'Đọc trọn ebook Hai truyện ngắn',
    '25 lượt hỏi trợ lý mỗi ngày',
  ])
  expect(tierGains(findTier('platinum'), findTier('free'))).toContain('Hỏi trợ lý không giới hạn')
  expect(tierGains(findTier('platinum'), findTier('silver'))).toContain('Đọc trọn ebook Hai truyện ngắn, Truyện Kiều')
  expect(tierGains(findTier('silver'), findTier('platinum'))).toEqual([])
})

test('the same tier goes on from its end, another starts now', () => {
  expect(paidUntil(on('gold', 12), findTier('gold'), now)).toEqual(later(42))
  expect(paidUntil(on('silver', 12), findTier('gold'), now)).toEqual(later(30))
  expect(paidUntil(on('free', 0), findTier('gold'), now)).toEqual(later(30))
  expect(paidUntil(null, findTier('gold'), now)).toEqual(later(30))
})

test('a tier is paid for a year ahead at most', () => {
  expect(canPay(on('gold', 335), findTier('gold'), now)).toBe(true)
  expect(canPay(on('gold', 336), findTier('gold'), now)).toBe(false)
  expect(canPay(on('gold', 336), findTier('silver'), now)).toBe(true)
})

test('days left are whole and never negative', () => {
  expect(daysLeft(on('gold', 11.2), now)).toBe(12)
  expect(daysLeft(on('gold', -1), now)).toBe(0)
  expect(daysLeft(on('free', 0), now)).toBe(0)
})
