import type { Account } from '../types'

export type TierId = string

/**
 * `percent` is the discount on books; `pointRate` is points per 10.000đ paid.
 * `earlyMinutes` is how much sooner a flash sale opens. `audience` is whom it pays for, as src/services/advice.ts works out, and `buys` the same in a word or two. Delivery is free from `freeShipShare` percent of what the zone asks for.
 * The colours are `#rrggbb`.
 */
export interface Tier {
  id: TierId
  name: string
  audience: string
  buys: string
  price: number
  percent: number
  pointRate: number
  freeShipShare: number
  earlyMinutes: number
  background: string
  foreground: string
  /** No longer sold. Whoever has it keeps it until it ends. */
  hidden?: true
}

const initial: Tier[] = [
  { id: 'free', name: 'Free', audience: 'Mới bắt đầu', buys: '', price: 0, percent: 0, pointRate: 10, freeShipShare: 100, earlyMinutes: 0, background: '#ffffff', foreground: '#14162b' },
  { id: 'silver', name: 'Silver', audience: 'Mua 1 cuốn mỗi tháng', buys: '1 cuốn', price: 15_000, percent: 5, pointRate: 20, freeShipShare: 70, earlyMinutes: 0, background: '#c7cbff', foreground: '#14162b' },
  { id: 'gold', name: 'Gold', audience: 'Mua 2–3 cuốn mỗi tháng, trong một đơn', buys: '2–3 cuốn', price: 39_000, percent: 10, pointRate: 30, freeShipShare: 40, earlyMinutes: 30, background: '#e3ff3b', foreground: '#14162b' },
  { id: 'platinum', name: 'Platinum', audience: 'Mua từ 4 cuốn mỗi tháng, chia 2 đơn trở lên', buys: '4+ cuốn', price: 89_000, percent: 15, pointRate: 40, freeShipShare: 0, earlyMinutes: 120, background: '#262b63', foreground: '#f3f4f8' },
]

/** Every tier, each above the one before it. */
export let allTiers = initial
/** Those on sale. Components read them through `useTiers`, to be drawn again after a change. */
export let tiers = initial

export function setTiers(list: Tier[]) {
  allTiers = list
  tiers = list.filter((tier) => !tier.hidden)
}

export const findTier = (id: TierId) => allTiers.find((tier) => tier.id === id)!
/** A higher tier has a higher number. Minus one for a tier that does not exist. */
export const tierRank = (id: TierId) => allTiers.findIndex((tier) => tier.id === id)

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
