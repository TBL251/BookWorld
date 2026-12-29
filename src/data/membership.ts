import type { Account } from '../types'

/**
 * `percent` is the discount on books; `pointRate` is points per 10.000đ paid; `questions` per day, null for no limit.
 * Delivery is free from `freeShipShare` percent of what the zone asks for.
 */
export const tiers = [
  { id: 'free', name: 'Free', price: 0, percent: 0, pointRate: 10, questions: 3, freeShipShare: 100 },
  { id: 'silver', name: 'Silver', price: 29_000, percent: 5, pointRate: 12, questions: 10, freeShipShare: 70 },
  { id: 'gold', name: 'Gold', price: 59_000, percent: 10, pointRate: 15, questions: 25, freeShipShare: 40 },
  { id: 'platinum', name: 'Platinum', price: 99_000, percent: 15, pointRate: 20, questions: null, freeShipShare: 0 },
] as const

export type TierId = (typeof tiers)[number]['id']
export const findTier = (id: TierId) => tiers.find((tier) => tier.id === id)!

const DAY = 86_400_000

interface DemoAccount {
  id: string
  name: string
  description: string
  /** State on first use, relative to that moment. */
  create: (now: Date) => Account
}

const account = (name: string, tier: TierId, points: number, now: Date, daysUsed: number): Account => {
  const startedAt = new Date(now.getTime() - daysUsed * DAY).toISOString()
  return {
    points,
    tier,
    startedAt,
    expiresAt: tier === 'free' ? null : new Date(now.getTime() + (30 - daysUsed) * DAY).toISOString(),
    history: [{ tier, at: startedAt, price: findTier(tier).price }],
    profile: { name, phone: '0900 000 000', address: '1 Đường Minh Họa, Hà Nội' },
  }
}

export const demoAccounts: DemoAccount[] = [
  {
    id: 'linh',
    name: 'Linh',
    description: 'Mới tham gia, gói Free, chưa có điểm',
    create: (now) => account('Linh (mẫu)', 'free', 0, now, 0),
  },
  {
    id: 'an',
    name: 'An',
    description: 'Gói Silver còn một ngày, 450 điểm',
    create: (now) => account('An (mẫu)', 'silver', 450, now, 29),
  },
  {
    id: 'minh',
    name: 'Minh',
    description: 'Gói Gold, 2.400 điểm để đổi',
    create: (now) => account('Minh (mẫu)', 'gold', 2_400, now, 10),
  },
]

export const findDemoAccount = (id: string | null) => demoAccounts.find((item) => item.id === id)
