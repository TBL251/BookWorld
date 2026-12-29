import { beforeEach, expect, test } from 'vitest'
import { books } from '../../src/data/books'
import { tiers, type TierId } from '../../src/data/membership'
import { promos } from '../../src/data/promos'
import { calculatePrice } from '../../src/services/pricing'
import { newClient, newEmail, readCode, sql } from './helpers'
import { buyTier, FEE, guest, newId, order, password, recipient, signUp, sold } from './people'

beforeEach(() => void sql('update public.books set sold = 0'))

test('the seed matches the catalogue in the site', async () => {
  const { data } = await newClient().from('books').select('id, title, author, description, category, mood, price, stock, cover, cover_image, fictional, is_active')
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
  const expected = books.map(({ fictional = false, ...book }) => ({ ...book, fictional, cover_image: null, is_active: true }))
  expect(data!.sort(byId)).toEqual(expected.sort(byId))
})

test('sign-up needs the emailed code, then the password works', async () => {
  const client = newClient()
  const email = newEmail()
  const { data } = await client.auth.signUp({ email, password })
  expect(data.session).toBeNull()
  expect((await client.auth.signInWithPassword({ email, password })).error?.code).toBe('email_not_confirmed')

  const code = await readCode(email)
  const wrong = code === '000000' ? '111111' : '000000'
  expect((await client.auth.verifyOtp({ email, token: wrong, type: 'signup' })).error?.code).toBe('otp_expired')
  expect((await client.auth.verifyOtp({ email, token: code, type: 'signup' })).data.session).not.toBeNull()
  expect((await newClient().auth.signInWithPassword({ email, password })).error).toBeNull()
  expect((await newClient().auth.signInWithPassword({ email, password: 'sai-mat-khau' })).error?.code).toBe('invalid_credentials')
})

test('a new account starts on the free tier with an empty shop', async () => {
  const { client } = await signUp()
  const { data } = await client.rpc('get_my_shop')
  expect(data).toMatchObject({ cart: [], orders: [], reading: {}, account: { tier: 'free', points: 0, expiresAt: null } })
  expect(data.account.history).toHaveLength(1)
})

test('visitors without a session can read books and nothing else', async () => {
  const client = newClient()
  for (const table of ['profiles', 'orders', 'cart_items', 'membership_history', 'reading_progress', 'trackers']) {
    expect((await client.from(table).select()).error?.code, table).toBe('42501')
  }
  expect((await client.from('assistant_usage').select()).error?.code).toBe('42501')
  expect((await client.rpc('ask_assistant', { p_spend: true })).error?.code).toBe('42501')
  for (const name of ['get_my_shop', 'delete_my_account']) expect((await client.rpc(name)).error?.code, name).toBe('42501')
  expect((await order(client, 89_000)).error?.code).toBe('42501')
  expect((await client.from('books').update({ sold: 0 }).eq('id', 'so-do')).error?.code).toBe('42501')
})

test('an account cannot give itself points, a tier, stock or an order', async () => {
  const { client, id } = await signUp()
  expect((await client.from('profiles').update({ points: 999_999 }).eq('id', id)).error?.code).toBe('42501')
  expect((await client.from('profiles').update({ tier: 'platinum' }).eq('id', id)).error?.code).toBe('42501')
  expect((await client.from('books').update({ stock: 999 }).eq('id', 'so-do')).error?.code).toBe('42501')
  expect((await client.from('orders').insert({ id: newId(), user_id: id })).error?.code).toBe('42501')
  expect((await client.from('membership_history').insert({ user_id: id, tier: 'gold', price: 0 })).error?.code).toBe('42501')
  expect((await client.schema('private').rpc('tier_info', { p_tier: 'gold' })).error).not.toBeNull()
  expect((await client.from('profiles').update({ name: 'Tên mới' }).eq('id', id)).error).toBeNull()
})

test('accounts cannot see or change each other', async () => {
  const [a, b] = await Promise.all([signUp(), signUp()])
  await a.client.from('cart_items').insert({ book_id: 'so-do', quantity: 1 })
  await a.client.from('reading_progress').insert({ ebook_id: 'truyen-kieu', chapter: 0, block: 1, percent: 1 })
  await a.client.from('trackers').insert({ data: { shelves: {} } })
  const { data: placed } = await order(a.client, 89_000, { p_items: [{ bookId: 'so-do', quantity: 1 }] })

  for (const table of ['orders', 'cart_items', 'reading_progress', 'trackers', 'membership_history', 'profiles']) {
    const { data } = await b.client.from(table).select()
    expect(JSON.stringify(data), table).not.toContain(a.id)
  }
  await b.client.from('profiles').update({ name: 'bị đổi' }).eq('id', a.id)
  expect(sql(`select name from public.profiles where id = '${a.id}'`)).toBe('')
  expect((await b.client.from('cart_items').insert({ user_id: a.id, book_id: 'so-do', quantity: 1 })).error?.code).toBe('42501')
  expect((await order(b.client, 89_000, { p_id: placed.id })).error?.code).toBe('BW001')
})

test('the server charges exactly what the site shows', async () => {
  const { client, id } = await signUp()
  const zones = [
    { province: 'ha-noi', id: 'ha-noi', name: '', fee: 15_000, freeFrom: 300_000, daysMin: 1, daysMax: 2 },
    { province: 'da-nang', id: 'trung', name: '', fee: 35_000, freeFrom: 500_000, daysMin: 3, daysMax: 5 },
  ]
  const cases = tiers.flatMap((tier) =>
    ['', 'book10', 'NEWMEMBER', 'SILVER25', 'GOLD40', 'PLATINUM60'].flatMap((code) => [0, 450, 25_000].map((points) => ({ tier: tier.id as TierId, code, points }))),
  )
  for (const [index, { tier, code, points }] of cases.entries()) {
    const items = books.filter((book) => book.stock > 1).slice(index % 5, (index % 5) + 1 + (index % 4))
    const chosen = items.map((book, i) => ({ bookId: book.id, quantity: 1 + ((index + i) % 2) }))
    const subtotal = chosen.reduce((sum, item, i) => sum + items[i].price * item.quantity, 0)
    const expires = tier === 'free' ? 'null' : "now() + interval '1 day'"
    sql(`delete from public.orders where user_id = '${id}'; update public.books set sold = 0;
      update public.profiles set tier = '${tier}', points = ${points}, expires_at = ${expires} where id = '${id}'`)
    const info = tiers.find((item) => item.id === tier)!
    const { province, ...zone } = zones[index % 2]
    const { codeError, ...price } = calculatePrice(subtotal, {
      ...{ zone, points, tier, memberPercent: info.percent, pointRate: info.pointRate, freeShipShare: info.freeShipShare },
      promo: promos.find((promo) => promo.code === code.toUpperCase()),
    })
    const { data, error } = await order(client, 0, { p_items: chosen, p_code: code, p_use_points: true, p_province_id: province, p_expected_total: price.total })
    if (codeError) expect(error?.message).toBe(codeError)
    else expect(data, JSON.stringify({ tier, code, points, chosen })).toMatchObject({ ...price, tier })
  }
}, 40_000)

test('a voucher never takes the free delivery away, on the server either', async () => {
  const { client, id } = await signUp()
  sql(`update public.profiles set tier = 'gold', expires_at = now() + interval '1 day', points = 5000 where id = '${id}'`)
  // 109.000đ and 119.000đ less 10% are 205.200đ. This tier has free delivery from 200.000đ in the centre and the south.
  const items = books.filter(({ price }) => price === 109_000 || price === 119_000).slice(0, 2).map(({ id: bookId }) => ({ bookId, quantity: 1 }))
  const buy = (total: number, options = {}) => order(client, 0, { p_items: items, p_province_id: 'da-nang', p_expected_total: total, ...options })
  expect((await buy(165_200, { p_code: 'GOLD40' })).data).toMatchObject({ shippingFee: 0, total: 165_200 })
  expect((await buy(155_200, { p_code: 'NEWMEMBER' })).error?.message).toContain('đơn đầu tiên')
  expect((await buy(144_200, { p_code: 'SILVER25', p_use_points: true })).data).toMatchObject({ shippingFee: 0, pointsDiscount: 36_000 })
})

test('an order takes shared stock, moves points, empties the cart, and repeats safely', async () => {
  const { client, id } = await signUp()
  sql(`update public.profiles set points = 1000 where id = '${id}'`)
  await client.from('cart_items').insert({ book_id: 'so-do', quantity: 2 })
  const request = { p_id: newId(), p_items: [{ bookId: 'so-do', quantity: 2 }], p_use_points: true }
  const answers = await Promise.all([order(client, 168_000, request), order(client, 168_000, request), order(client, 168_000, request)])
  for (const { data, error } of answers) expect(error ?? data).toEqual(answers[0].data)
  expect(answers[0].data).toMatchObject({ total: 168_000 + FEE, pointsUsed: 1_000, pointsEarned: 168 })
  expect(sold('so-do')).toBe(2)
  const { data: shop } = await client.rpc('get_my_shop')
  expect(shop).toMatchObject({ cart: [], account: { points: 0 } })
  expect(shop.orders).toHaveLength(1)
})

test('the last copy is sold once when many people order together', async () => {
  const people = await Promise.all(Array.from({ length: 6 }, signUp))
  const answers = await Promise.all(
    people.map(({ client }) => order(client, 159_000, { p_items: [{ bookId: 'may-tinh-nghi-gi', quantity: 1 }] })),
  )
  expect(answers.filter(({ error }) => !error)).toHaveLength(1)
  for (const { error } of answers) if (error) expect(error.message).toContain('không còn đủ số lượng')
  expect(sold('may-tinh-nghi-gi')).toBe(1)
})

test('orders that touch the same books in opposite order do not block each other', async () => {
  const people = await Promise.all(Array.from({ length: 6 }, signUp))
  const items = [{ bookId: 'so-do', quantity: 1 }, { bookId: 'chi-pheo', quantity: 1 }]
  const answers = await Promise.all(
    people.map(({ client }, i) => order(client, 154_000, { p_items: i % 2 ? items : [...items].reverse() })),
  )
  expect(answers.map(({ error }) => error)).toEqual(Array(6).fill(null))
})

test('bad requests change nothing', async () => {
  const { client } = await signUp()
  const bad: Record<string, unknown>[] = [
    { p_items: [] },
    { p_items: 'x' },
    { p_items: [{ bookId: 'so-do', quantity: -3 }] },
    { p_items: [{ bookId: 'so-do', quantity: 0 }] },
    { p_items: [{ bookId: 'khong-co', quantity: 1 }] },
    { p_items: [{ bookId: 'so-do', quantity: 1 }, { bookId: 'so-do', quantity: 1 }] },
    { p_items: [{ bookId: 'tat-den', quantity: 1 }], p_expected_total: 72_000 },
    { p_expected_total: 1 },
    { p_id: 'tu-dat-ma' },
    { p_recipient: { ...recipient, phone: '123' } },
    { p_recipient: { ...recipient, name: 'x'.repeat(5000) } },
    { p_recipient: null },
  ]
  for (const options of bad) expect((await order(client, 89_000, options)).error, JSON.stringify(options).slice(0, 90)).not.toBeNull()
  expect(sold('so-do')).toBe(0)
  expect((await client.rpc('get_my_shop')).data.orders).toEqual([])
})

test('a guest cannot fill a cart, try a code, order or buy a tier', async () => {
  const { client, id } = await guest()
  const refused = { code: 'BW001', message: 'Đăng nhập để đặt hàng.' }
  expect((await order(client, 89_000)).error).toMatchObject(refused)
  for (const p_code of ['BOOK10', 'KHONGCO']) expect((await client.rpc('check_promo', { p_code, p_subtotal: 200_000 })).error).toMatchObject(refused)
  expect((await client.from('cart_items').insert({ book_id: 'so-do', quantity: 1 })).error?.code).toBe('42501')
  expect((await client.from('cart_items').upsert({ book_id: 'so-do', quantity: 1 })).error?.code).toBe('42501')
  expect((await buyTier(client, 'gold'))?.code).toBe('BW001')
  expect(sold('so-do')).toBe(0)
  expect(sql(`select (select count(*) from public.orders where user_id = '${id}') + (select count(*) from public.cart_items where user_id = '${id}')`)).toBe('0')
  expect((await client.rpc('get_my_shop')).data).toMatchObject({ account: null, cart: [], orders: [] })
})

test('an account changes its own cart', async () => {
  const { client } = await signUp()
  const items = client.from('cart_items')
  const cart = async () => (await client.rpc('get_my_shop')).data.cart
  expect((await items.upsert({ book_id: 'so-do', quantity: 1 })).error).toBeNull()
  expect((await items.upsert({ book_id: 'so-do', quantity: 3 })).error).toBeNull()
  expect(await cart()).toEqual([{ bookId: 'so-do', quantity: 3 }])
  expect((await items.delete().eq('book_id', 'so-do')).error).toBeNull()
  expect(await cart()).toEqual([])
})

test('what a guest ordered before accounts were needed can still be seen, paid and cancelled', async () => {
  const [member, visitor] = await Promise.all([signUp(), guest()])
  const { data: placed } = await order(member.client, 89_000, { p_payment_method: 'qr' })
  sql(`update public.orders set user_id = '${visitor.id}', tier = null where id = '${placed.id}'`)
  const { client } = visitor
  expect((await client.rpc('get_my_shop')).data).toMatchObject({ account: null, orders: [{ id: placed.id, total: 89_000 + FEE, tier: null }] })
  // Sent again by a page that never got the answer.
  expect((await order(client, 89_000, { p_id: placed.id })).data).toMatchObject({ id: placed.id })
  expect((await client.rpc('confirm_qr_demo', { p_order_id: placed.id })).data).toMatchObject({ paymentStatus: 'paid' })
  expect((await client.rpc('cancel_my_order', { p_order_id: placed.id })).data).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' })
  expect(sold('so-do')).toBe(0)
})

test('a paid tier lasts 30 days and ends by itself', async () => {
  const { client, id } = await signUp()
  expect(await buyTier(client, 'gold')).toBeNull()
  const { account } = (await client.rpc('get_my_shop')).data
  expect(account.tier).toBe('gold')
  expect((Date.parse(account.expiresAt) - Date.parse(account.startedAt)) / 86_400_000).toBeCloseTo(30, 3)

  sql(`update public.profiles set expires_at = now() - interval '1 minute' where id = '${id}'`)
  // The order itself must notice, even before the page is loaded again.
  expect((await order(client, 80_100)).error?.message).toContain('Giá vừa thay đổi')
  const after = (await client.rpc('get_my_shop')).data.account
  expect(after).toMatchObject({ tier: 'free', expiresAt: null })
  expect(after.history[0]).toMatchObject({ tier: 'free', expired: true })
  expect((await client.rpc('get_my_shop')).data.account.history).toHaveLength(after.history.length)
})

test('questions are counted on the server, per tier and per day', async () => {
  const { client, id } = await signUp()
  const ask = (spend = true) => client.rpc('ask_assistant', { p_spend: spend })
  // Together, so a race cannot give a fourth question.
  const answers = await Promise.all(Array.from({ length: 6 }, () => ask()))
  expect(answers.filter(({ error }) => !error)).toHaveLength(3)
  expect((await ask(false)).data).toEqual({ used: 3, limit: 3 })
  expect((await client.from('assistant_usage').update({ used: 0 }).eq('user_id', id)).error?.code).toBe('42501')

  for (const tier of tiers) {
    if (tier.id !== 'free') await buyTier(client, tier.id)
    expect((await ask(false)).data, tier.id).toEqual({ used: 3, limit: tier.questions })
  }
  sql(`update public.assistant_usage set day = day - 1 where user_id = '${id}'`)
  expect((await ask()).data).toEqual({ used: 1, limit: null })
  expect((await (await guest()).client.rpc('ask_assistant', { p_spend: true })).error?.code).toBe('BW001')
})

test('a forgotten password is replaced with an emailed code', async () => {
  const { email } = await signUp()
  await new Promise((resolve) => setTimeout(resolve, 1100))
  const client = newClient()
  expect((await client.auth.resetPasswordForEmail(email)).error).toBeNull()
  await expect.poll(async () => (await client.auth.verifyOtp({ email, token: await readCode(email), type: 'recovery' })).error).toBeNull()
  expect((await client.auth.updateUser({ password: 'mat-khau-moi-2' })).error).toBeNull()
  expect((await newClient().auth.signInWithPassword({ email, password: 'mat-khau-moi-2' })).error).toBeNull()
  expect((await newClient().auth.signInWithPassword({ email, password })).error).not.toBeNull()
})
