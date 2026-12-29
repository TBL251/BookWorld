import type { Voucher } from '../types'

const codes = [
  { code: 'BOOK10', title: 'Giảm 10% mọi đơn', kind: 'percent', value: 10, maxDiscount: 50_000, minOrder: 0, firstOrderOnly: false, minTier: 'free', perUserLimit: null },
  { code: 'NEWMEMBER', title: 'Quà cho đơn đầu tiên', kind: 'fixed', value: 30_000, maxDiscount: null, minOrder: 150_000, firstOrderOnly: true, minTier: 'free', perUserLimit: null },
  { code: 'SILVER15', title: 'Quà gói Silver', kind: 'fixed', value: 15_000, maxDiscount: null, minOrder: 100_000, firstOrderOnly: false, minTier: 'silver', perUserLimit: 1 },
  { code: 'GOLD30', title: 'Quà gói Gold', kind: 'fixed', value: 30_000, maxDiscount: null, minOrder: 150_000, firstOrderOnly: false, minTier: 'gold', perUserLimit: 1 },
  { code: 'PLATINUM60', title: 'Quà gói Platinum', kind: 'fixed', value: 60_000, maxDiscount: null, minOrder: 200_000, firstOrderOnly: false, minTier: 'platinum', perUserLimit: 1 },
] as const

/** Used only without a server; the online shop reads its codes from the database. */
export const promos: Omit<Voucher, 'refusal'>[] = codes.map((promo) => ({ ...promo, startsAt: null, expiresAt: null, left: null }))
