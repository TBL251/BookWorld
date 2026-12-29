import { expect, test } from 'vitest'
import { sql } from './helpers'
import { buyTier as buy, guest, newPaymentId, signUp, type Client } from './people'

const profile = (id: string) => {
  const [tier, days] = sql(`select tier, round(extract(epoch from expires_at - now()) / 86400, 2) from public.profiles where id = '${id}'`).split('|')
  return { tier, days: Number(days) }
}
const history = async (client: Client) => (await client.rpc('get_my_shop')).data.account.history as { tier: string; price: number; paymentId: string | null }[]

test('a paid tier lasts thirty days, and its payment is in the history', async () => {
  const { client, id } = await signUp()
  const payment = newPaymentId()
  expect(await buy(client, 'gold', payment)).toBeNull()
  expect(profile(id)).toEqual({ tier: 'gold', days: 30 })
  expect((await history(client)).map(({ tier, price, paymentId }) => ({ tier, price, paymentId }))).toEqual([
    { tier: 'gold', price: 59_000, paymentId: payment },
    { tier: 'free', price: 0, paymentId: null },
  ])
})

test('one payment counts once, however often it is sent', async () => {
  const { client, id } = await signUp()
  const payment = newPaymentId()
  expect(await Promise.all([1, 2, 3].map(() => buy(client, 'gold', payment)))).toEqual([null, null, null])
  expect(await buy(client, 'gold', payment)).toBeNull()
  expect(profile(id).days).toBe(30)
  expect(await history(client)).toHaveLength(2)
  // Not even when no more changes are allowed today.
  sql(`insert into public.membership_history (user_id, tier, price) select '${id}', 'gold', 59000 from generate_series(1, 9)`)
  expect((await buy(client, 'gold'))?.message).toContain('10 lần')
  expect(await buy(client, 'gold', payment)).toBeNull()
})

test('paying for the same tier adds thirty days, for a year at most', async () => {
  const { client, id } = await signUp()
  await buy(client, 'silver')
  sql(`update public.profiles set expires_at = now() + interval '12 days' where id = '${id}'`)
  expect(await buy(client, 'silver')).toBeNull()
  expect(profile(id)).toEqual({ tier: 'silver', days: 42 })
  sql(`update public.profiles set expires_at = now() + interval '334 days' where id = '${id}'`)
  expect(await buy(client, 'silver')).toBeNull()
  expect(await buy(client, 'silver')).toMatchObject({ code: 'BW001', message: 'Gói đã được gia hạn tối đa.' })
  expect(profile(id).days).toBe(364)
  // Another tier starts at once, without what was left.
  expect(await buy(client, 'gold')).toBeNull()
  expect(profile(id)).toEqual({ tier: 'gold', days: 30 })
})

test('a tier that has run out starts again from today', async () => {
  const { client, id } = await signUp()
  await buy(client, 'gold')
  sql(`update public.profiles set expires_at = now() - interval '3 days' where id = '${id}'`)
  expect(await buy(client, 'gold')).toBeNull()
  expect(profile(id)).toEqual({ tier: 'gold', days: 30 })
})

test('nothing else gives a paid tier', async () => {
  const [{ client, id }, other, visitor] = await Promise.all([signUp(), signUp(), guest()])
  const used = newPaymentId()
  await buy(other.client, 'silver', used)
  const refused: [string, PromiseLike<{ code?: string } | null>][] = [
    ['a price that changed', buy(client, 'gold', newPaymentId(), 58_000)],
    ['no price', buy(client, 'gold', newPaymentId(), null as never)],
    ['the free tier', buy(client, 'free')],
    ['an unknown tier', buy(client, 'kim-cuong')],
    ['a wrong payment id', buy(client, 'gold', 'GT-123')],
    ['no payment id', buy(client, 'gold', null as never)],
    ['the payment of someone else', buy(client, 'silver', used)],
    ['a guest', buy(visitor.client, 'gold')],
    ['the way of the last release', client.rpc('change_tier', { p_tier: 'gold' }).then(({ error }) => error)],
  ]
  for (const [what, answer] of refused) expect((await answer)?.code, what).toBe('BW001')
  expect(profile(id).tier).toBe('free')
  expect(await history(client)).toHaveLength(1)

  await buy(client, 'gold')
  expect((await client.rpc('change_tier', { p_tier: 'free' })).error).toBeNull()
  expect(profile(id).tier).toBe('free')
})
