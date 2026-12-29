import { expect, test } from 'vitest'
import { findTier } from '../data/membership'
import type { Account } from '../types'
import { breakEven, canPay, daysLeft, paidUntil, tierAbove, tierGains } from './tiers'

const now = new Date('2026-12-28T05:00:00Z')
const later = (days: number) => new Date(now.getTime() + days * 86_400_000)
const on = (tier: Account['tier'], days: number) => ({ tier, expiresAt: tier === 'free' ? null : later(days).toISOString() }) as Account

const words = (...pair: Parameters<typeof tierGains>) => tierGains(...pair).map(({ text }) => text)

test('a tier is described by what it adds to another', () => {
  expect(words(findTier('gold'), findTier('silver'))).toEqual([
    'Giảm 10% giá sách',
    'Miễn phí giao: đơn từ 120.000đ ở miền Bắc, từ 200.000đ ở nơi khác',
    '15 điểm cho mỗi 10.000đ',
    'Đọc trọn ebook Hai truyện ngắn',
    '25 lượt hỏi trợ lý mỗi ngày',
  ])
  expect(words(findTier('platinum'), findTier('gold'))).toEqual([
    'Giảm 15% giá sách',
    'Miễn phí giao mọi đơn',
    '20 điểm cho mỗi 10.000đ',
    'Đọc trọn ebook Truyện Kiều',
    'Hỏi trợ lý không giới hạn',
  ])
  expect(words(findTier('platinum'), findTier('silver'))).toContain('Đọc trọn ebook Hai truyện ngắn, Truyện Kiều')
  expect(tierGains(findTier('silver'), findTier('platinum'))).toEqual([])
  expect(words(findTier('free'))).toEqual([
    'Miễn phí giao: đơn từ 300.000đ ở miền Bắc, từ 500.000đ ở nơi khác',
    '10 điểm cho mỗi 10.000đ',
    'Đọc trọn ebook Ba truyện ngắn',
    '3 lượt hỏi trợ lý mỗi ngày',
  ])
})

test('the tier above, and what its discount has to earn', () => {
  expect([undefined, 'free', 'silver', 'gold', 'platinum'].map((id) => tierAbove(id as never)?.id)).toEqual(['silver', 'silver', 'gold', 'platinum', undefined])
  expect(['silver', 'gold', 'platinum'].map((id) => breakEven(findTier(id as never)))).toEqual([580_000, 590_000, 660_000])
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
