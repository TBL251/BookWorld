import type { Promo } from '../types'

/** Used only without a server; the online shop reads its codes from the database. */
export const promos: Promo[] = [
  { code: 'BOOK10', kind: 'percent', value: 10, maxDiscount: 50_000, minOrder: 0, firstOrderOnly: false },
  { code: 'NEWMEMBER', kind: 'fixed', value: 30_000, maxDiscount: null, minOrder: 150_000, firstOrderOnly: true },
]
