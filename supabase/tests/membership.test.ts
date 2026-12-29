import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { newClient, sql } from './helpers'
import { books } from '../../src/data/books'
import { findTier, tiers } from '../../src/data/membership'
import { adviseTier, averagePrice } from '../../src/services/advice'
import { calculatePrice } from '../../src/services/pricing'
import { freeDelivery, quote } from '../../src/services/tiers'
import type { Account, ShippingZone, Voucher } from '../../src/types'
import { buyTier as buy, guest, newPaymentId, order, signUp, type Client } from './people'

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
    { tier: 'gold', price: 39_000, paymentId: payment },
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
  sql(`insert into public.membership_history (user_id, tier, price) select '${id}', 'gold', 39000 from generate_series(1, 9)`)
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
})

test('the way up costs the difference, on the server as on the site, and there is no way down while a tier runs', async () => {
  const { client, id } = await signUp()
  const account = async () => (await client.rpc('get_my_shop')).data.account as Account
  const run = (tier: string, days: number) =>
    sql(`update public.profiles set tier = '${tier}', expires_at = ${tier === 'free' ? 'null' : `now() + interval '${days} days' - interval '1 hour'`} where id = '${id}'`)
  for (const from of tiers) {
    for (const days of from.id === 'free' ? [0] : [1, 2, 15, 30, 45, 90, 335, 365]) {
      run(from.id, days)
      const { quotes, ...rest } = await account()
      for (const to of tiers.slice(1)) {
        const what = `${from.id} with ${days} days to ${to.id}`
        const [server, site] = [quotes![to.id], quote(rest, to, new Date())]
        expect(server && { price: server.price, credit: server.credit }, what).toEqual(site ? { price: site.price, credit: site.credit } : undefined)
        if (site) expect(Math.abs(Date.parse(server!.endsAt) - Date.parse(site.endsAt)), what).toBeLessThan(10_000)
      }
    }
  }

  run('silver', 15)
  expect(await buy(client, 'gold', newPaymentId(), 39_000)).toMatchObject({ code: 'BW001', message: expect.stringContaining('Giá gói vừa thay đổi') })
  expect(await buy(client, 'gold', newPaymentId(), 32_000)).toBeNull()
  expect(profile(id)).toEqual({ tier: 'gold', days: 30 })
  expect((await history(client))[0]).toMatchObject({ tier: 'gold', price: 32_000 })

  const before = sql(`select row(tier, expires_at, started_at) from public.profiles where id = '${id}'`)
  expect(await buy(client, 'silver')).toMatchObject({ code: 'BW001', message: expect.stringMatching(/^Gói Gold của bạn còn tới ngày \d+\/\d+\/\d{4}\. Gói thấp hơn mua được sau ngày đó\.$/) })
  expect(sql(`select row(tier, expires_at, started_at) from public.profiles where id = '${id}'`)).toBe(before)

  // Months paid ahead cover the higher tier, and one payment of nothing counts once too.
  run('silver', 90)
  const payment = newPaymentId()
  expect(await Promise.all([1, 2, 3].map(() => buy(client, 'gold', payment, 0)))).toEqual([null, null, null])
  expect(profile(id)).toEqual({ tier: 'gold', days: 34 })
  expect((await history(client)).filter(({ paymentId }) => paymentId === payment)).toMatchObject([{ price: 0 }])
})

test('each tier is the best one for those it says it is for, wherever they live', async () => {
  const client = newClient()
  const vouchers = (await client.rpc('my_vouchers')).data as Voucher[]
  const zones = (await client.from('shipping_zones').select('id, name, fee, freeFrom:free_from, daysMin:days_min, daysMax:days_max')).data as ShippingZone[]
  expect(zones).toHaveLength(4)
  const best = (count: number, orders: number, zone: ShippingZone) => adviseTier({ books: count, orders, zone, hasOrders: true }, vouchers, averagePrice(books), new Date()).best
  for (const zone of zones) {
    expect(best(1, 1, zone), zone.name).toBe('silver')
    for (const count of [2, 3]) expect(best(count, 1, zone), `${count} to ${zone.name}`).toBe('gold')
    for (const count of [4, 5, 6]) for (const orders of [2, 3]) expect(best(count, orders, zone), `${count} in ${orders} to ${zone.name}`).toBe('platinum')
  }
})

test('taking the release back leaves the tiers and brings the daily questions back', async () => {
  const { client, id } = await signUp()
  await buy(client, 'gold')
  const back = ['024_early_sale', '023_tier_value'].map((file) => readFileSync(`supabase/rollback/${file}.sql`, 'utf8').replace(/^begin;$/m, '').replace(/^commit;$/m, '')).join(';')
  const answers = sql(`begin; ${back};
    select concat_ws('|', 'now', (select tier from public.profiles where id = '${id}'), (select price from private.tier_info('gold')), to_regproc('private.tier_quote'),
      (select relrowsecurity from pg_class where oid = 'public.assistant_usage'::regclass), has_table_privilege('authenticated', 'public.assistant_usage', 'select'));
    rollback`)
  expect(answers.split('\n').map((line) => line.trim())).toContain('now|gold|59000|t|f')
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
    ['a price that changed', buy(client, 'gold', newPaymentId(), 59_000)],
    ['no price', buy(client, 'gold', newPaymentId(), null)],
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

test('delivery is free from the amount of the tier, for the server as for the site', async () => {
  const { client, id } = await signUp()
  const zones = sql("select id, free_from, fee from public.shipping_zones where id in ('ha-noi', 'trung')").split('\n').map((line) => {
    const [id, freeFrom, fee] = line.trim().split('|')
    return { province: id === 'trung' ? 'da-nang' : 'ha-noi', zone: { id, name: id, freeFrom: Number(freeFrom), fee: Number(fee), daysMin: 1, daysMax: 2 } }
  })
  const before = sql("select price from public.books where id = 'so-do'")
  try {
    for (const tier of tiers) {
      sql(`update public.profiles set tier = '${tier.id}', expires_at = ${tier.id === 'free' ? 'null' : "now() + interval '1 day'"} where id = '${id}'`)
      for (const { province, zone } of zones) {
        const options = { zone, memberPercent: tier.percent, freeShipShare: tier.freeShipShare }
        // The cheapest book that goes for free after the discount of the tier, and one 1đ cheaper.
        const limit = Math.floor((zone.freeFrom * tier.freeShipShare) / 100)
        let price = Math.max(1, limit)
        while (calculatePrice(price, options).shippingFee! > 0) price++
        for (const subtotal of price > 1 ? [price - 1, price] : [price]) {
          sql(`delete from public.orders where user_id = '${id}'; update public.books set price = ${subtotal}, sold = 0 where id = 'so-do'`)
          const { shippingFee, total } = calculatePrice(subtotal, options)
          const what = `${tier.id} to ${province}, ${subtotal}đ`
          expect(shippingFee, what).toBe(subtotal < price ? zone.fee : 0)
          const { data, error } = await order(client, 0, { p_province_id: province, p_expected_total: total })
          expect(error ?? data, what).toMatchObject({ shippingFee, total })
        }
      }
    }
  } finally {
    sql(`update public.books set price = ${before}, sold = 0 where id = 'so-do'`)
  }
}, 40_000)

test('the amounts written on the tier page are those of the zones', () => {
  const [near, far] = ['ha-noi', 'trung'].map((id) => Number(sql(`select free_from from public.shipping_zones where id = '${id}'`)))
  expect(sql("select count(distinct free_from) from public.shipping_zones where id in ('ha-noi', 'bac')")).toBe('1')
  expect(sql("select count(distinct free_from) from public.shipping_zones where id in ('trung', 'nam')")).toBe('1')
  const inWords = (amount: number) => `${new Intl.NumberFormat('vi-VN').format(amount)}đ`
  expect(freeDelivery(findTier('free'))).toEqual({ near: `Đơn từ ${inWords(near)}`, far: `Đơn từ ${inWords(far)}` })
})
