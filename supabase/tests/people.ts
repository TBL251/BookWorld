import { expect } from 'vitest'
import { newClient, newEmail, readCode, sql } from './helpers'
import { tiers } from '../../src/data/membership'
import type { Quote } from '../../src/types'

export type Client = ReturnType<typeof newClient>
export const password = 'mat-khau-thu-1'
export const recipient = { name: 'An', phone: '0900 000 000', address: '1 Đường Minh Họa', ward: 'Hoàn Kiếm', note: '' }
export const newId = () => `BW-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

export async function signUp() {
  const client = newClient()
  const email = newEmail()
  expect((await client.auth.signUp({ email, password })).error).toBeNull()
  const { data, error } = await client.auth.verifyOtp({ email, token: await readCode(email), type: 'signup' })
  expect(error).toBeNull()
  return { client, email, id: data.user!.id }
}

export async function guest() {
  const client = newClient()
  const { data } = await client.auth.signInAnonymously()
  return { client, id: data.user!.id }
}

/** Delivery inside Hà Nội, added to every price below that does not name another province. */
export const FEE = 15_000
/** `goods` is what the books cost after every discount. */
export const order = (client: Client, goods: number, options: Record<string, unknown> = {}) =>
  client.rpc('place_order', {
    p_id: newId(),
    p_items: [{ bookId: 'so-do', quantity: 1 }],
    p_code: '',
    p_use_points: false,
    p_province_id: 'ha-noi',
    p_expected_total: goods + ('p_province_id' in options || goods >= 300_000 ? 0 : FEE),
    p_recipient: recipient,
    ...options,
  })
export const newPaymentId = () => `GT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
/** Pays for a tier what the server asks for, or answers with what was wrong. */
export const buyTier = async (client: Client, tier: string, payment = newPaymentId(), price?: number | null) => {
  if (price === undefined) {
    const quotes = (await client.rpc('get_my_shop')).data?.account?.quotes as Partial<Record<string, Quote>> | undefined
    price = quotes?.[tier]?.price ?? tiers.find(({ id }) => id === tier)?.price ?? 0
  }
  return (await client.rpc('buy_tier', { p_tier: tier, p_payment_id: payment, p_expected_price: price })).error
}
export const sold = (id: string) => Number(sql(`select sold from public.books where id = '${id}'`))
/** A code as the admin page sends it: 10% off, for everyone, but not shown to them. */
export const newPromo = {
  kind: 'percent', value: 10, maxDiscount: null, minOrder: 0, firstOrderOnly: false, usageLimit: null, active: true, expiresAt: null,
  title: '', isPublic: false, startsAt: null, minTier: 'free', perUserLimit: null, perUserDays: null,
}
