import type { Voucher } from '../types'

const codes = [
  { code: 'BOOK10', title: 'Giảm 10%, tối đa 10.000đ', kind: 'percent', value: 10, maxDiscount: 10_000, minOrder: 0, firstOrderOnly: false, minTier: 'free', perUserLimit: 1, perUserDays: 30 },
  { code: 'NEWMEMBER', title: 'Quà cho đơn đầu tiên', kind: 'fixed', value: 30_000, maxDiscount: null, minOrder: 150_000, firstOrderOnly: true, minTier: 'free', perUserLimit: null, perUserDays: null },
  { code: 'SILVER25', title: 'Quà gói Silver', kind: 'fixed', value: 25_000, maxDiscount: null, minOrder: 50_000, firstOrderOnly: false, minTier: 'silver', perUserLimit: 1, perUserDays: 30 },
  { code: 'GOLD40', title: 'Quà gói Gold', kind: 'fixed', value: 40_000, maxDiscount: null, minOrder: 200_000, firstOrderOnly: false, minTier: 'gold', perUserLimit: 1, perUserDays: 30 },
  { code: 'PLATINUM60', title: 'Quà gói Platinum', kind: 'fixed', value: 60_000, maxDiscount: null, minOrder: 200_000, firstOrderOnly: false, minTier: 'platinum', perUserLimit: 1, perUserDays: 30 },
] as const

/** Used only without a server; the online shop reads its codes from the database. */
export const promos: Omit<Voucher, 'refusal'>[] = codes.map((promo) => ({ ...promo, startsAt: null, expiresAt: null, left: null }))
