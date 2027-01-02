import { afterEach, expect, test } from 'vitest'
import { findEbook } from '../data/ebooks'
import { allTiers, findTier, setTiers, tiers } from '../data/membership'
import type { Account } from '../types'
import { canRead } from './reading'
import { daysLeft, quote, tierAbove, tierGains } from './tiers'

const builtIn = allTiers
afterEach(() => setTiers(builtIn))

const now = new Date('2026-12-28T05:00:00Z')
const later = (days: number) => new Date(now.getTime() + days * 86_400_000)
const on = (tier: Account['tier'], days: number) => ({ tier, expiresAt: tier === 'free' ? null : later(days).toISOString() }) as Account

const words = (...pair: Parameters<typeof tierGains>) => tierGains(...pair).map(({ text }) => text)

test('a tier is described by what it adds to another', () => {
  expect(words(findTier('gold'), findTier('silver'))).toEqual([
    'Giảm 10% giá sách, thay vì 5%',
    'Miễn phí giao: đơn từ 120.000đ ở miền Bắc, từ 200.000đ ở nơi khác',
    'Điểm thưởng ×3, bằng 3% tiền sách',
    'Đọc trọn 3 cuốn ebook',
    'Vào flash sale sớm 30 phút',
  ])
  expect(words(findTier('platinum'), findTier('gold'))).toEqual([
    'Giảm 15% giá sách, thay vì 10%',
    'Miễn phí giao mọi đơn',
    'Điểm thưởng ×4, bằng 4% tiền sách',
    'Đọc trọn mọi ebook, gồm sách mới',
    'Vào flash sale sớm 2 giờ',
  ])
  expect(tierGains(findTier('silver'), findTier('platinum'))).toEqual([])
  expect(words(findTier('free'))).toEqual([
    'Miễn phí giao: đơn từ 300.000đ ở miền Bắc, từ 500.000đ ở nơi khác',
    'Điểm thưởng ×1, bằng 1% tiền sách',
    'Đọc trọn 1 cuốn ebook',
    'Hỏi trợ lý tìm sách không giới hạn',
  ])
})

test('the tier above', () => {
  expect([undefined, 'free', 'silver', 'gold', 'platinum'].map((id) => tierAbove(id as never)?.id)).toEqual(['silver', 'silver', 'gold', 'platinum', undefined])
})

const costs = (account: Account | null, tier: 'silver' | 'gold' | 'platinum') => {
  const offer = quote(account, findTier(tier), now)
  return offer && [offer.price, offer.credit, Math.round((Date.parse(offer.endsAt) - now.getTime()) / 86_400_000)]
}

test('the same tier goes on from its end, for a year ahead at most', () => {
  expect(costs(on('gold', 12), 'gold')).toEqual([39_000, 0, 42])
  expect(costs(on('gold', 335), 'gold')).toEqual([39_000, 0, 365])
  expect(costs(on('gold', 336), 'gold')).toBeNull()
})

test('a higher tier starts now and costs the difference, a lower one has to wait', () => {
  for (const nobody of [null, on('free', 0)]) expect(costs(nobody, 'gold')).toEqual([39_000, 0, 30])
  expect(costs(on('silver', 30), 'gold')).toEqual([24_000, 15_000, 30])
  expect(costs(on('silver', 15), 'gold')).toEqual([32_000, 7_000, 30])
  // A day that has begun counts, and less than 1.000đ does not.
  expect(costs(on('silver', 1.1), 'gold')).toEqual([38_000, 1_000, 30])
  expect(costs(on('silver', 1), 'gold')).toEqual([39_000, 0, 30])
  expect(costs(on('gold', 30), 'platinum')).toEqual([50_000, 39_000, 30])
  // Months paid ahead: nothing to pay, and more days for what is over.
  expect(costs(on('silver', 78), 'gold')).toEqual([0, 39_000, 30])
  expect(costs(on('silver', 90), 'gold')).toEqual([0, 45_000, 34])
  expect(costs(on('platinum', 3), 'gold')).toBeNull()
  for (const anybody of [null, on('free', 0), on('gold', 3)]) expect(quote(anybody, findTier('free'), now)).toBeNull()
})

test('the answer of the server counts when there is one', () => {
  const offer = { price: 1, credit: 2, endsAt: 'x' }
  const account = { ...on('silver', 30), quotes: { gold: offer } } as Account
  expect(quote(account, findTier('gold'), now)).toBe(offer)
  expect(quote(account, findTier('platinum'), now)).toBeNull()
})

test('days left are whole and never negative', () => {
  expect(daysLeft(on('gold', 11.2), now)).toBe(12)
  expect(daysLeft(on('gold', -1), now)).toBe(0)
  expect(daysLeft(on('free', 0), now)).toBe(0)
})

test('a tier put between two others is found, ranked and sold', () => {
  setTiers([...tiers.slice(0, 1), { ...findTier('silver'), id: 'student', name: 'Sinh viên', price: 9_000 }, ...tiers.slice(1)])
  expect(tierAbove('free')?.id).toBe('student')
  expect(canRead('student', findEbook('thach-lam-ba-truyen-ngan')!)).toBe(true)
  expect(canRead('student', findEbook('truyen-kieu')!)).toBe(false)
  expect(quote(null, findTier('student'), now)?.price).toBe(9_000)
})

test('a hidden tier is not sold, but keeps its name and its rank for who still has it', () => {
  setTiers(tiers.map((tier) => (tier.id === 'silver' ? { ...tier, hidden: true as const } : tier)))
  expect(tiers.map(({ id }) => id)).toEqual(['free', 'gold', 'platinum'])
  expect(findTier('silver').name).toBe('Silver')
  expect(canRead('silver', findEbook('ha-noi-bam-sau-pho-phuong')!)).toBe(true)
  expect(canRead('silver', findEbook('truyen-kieu')!)).toBe(false)
  expect(tierAbove('silver')?.id).toBe('gold')
  expect(quote(on('silver', 30), findTier('silver'), now)).toBeNull()
  // What is left of it still counts on the way up.
  expect(quote(on('silver', 30), findTier('gold'), now)?.credit).toBe(15_000)
})
