import { beforeAll, beforeEach, expect, test } from 'vitest'
import { newClient, readCode, sql } from './helpers'
import { FEE, guest, newPromo, order, password, recipient, signUp, sold, type Client } from './people'

const set = (client: Client, id: string, from: string, to: string, note = '') =>
  client.rpc('admin_set_order_status', { p_order_id: id, p_from: from, p_to: to, p_note: note })
const points = (id: string) => Number(sql(`select points from public.profiles where id = '${id}'`))
const used = (code: string) => Number(sql(`select used_count from public.promo_codes where code = '${code}'`))
const place = async (client: Client, total: number, options: Record<string, unknown> = {}) => {
  const { data, error } = await order(client, total, options)
  expect(error).toBeNull()
  return data
}
const makeAdmin = (id: string) => sql(`insert into public.admin_users (user_id) values ('${id}')`)
const newBook = (changes: Record<string, unknown> = {}) => ({
  id: `sach-${crypto.randomUUID().slice(0, 8)}`,
  title: 'Sách thử',
  author: 'Người thử',
  description: 'Mô tả.',
  category: 'lich-su',
  mood: 'cham-lai',
  price: 50_000,
  cover: { background: '#14162b', foreground: '#ffffff', layout: 'title' },
  fictional: true,
  isActive: true,
  ...changes,
})

let admin: Awaited<ReturnType<typeof signUp>>
beforeAll(async () => {
  admin = await signUp()
  makeAdmin(admin.id)
})
beforeEach(() => void sql('update public.books set sold = 0'))

test('orders of the previous release became delivered, once, with the same money and points', () => {
  expect(points('00000000-0000-4000-8000-000000000001')).toBe(1000 + 148 + 133 + 65)
  expect(
    sql(`select string_agg(concat_ws(' ', o.id, o.status, o.payment_status, o.paid_at = o.created_at, o.total,
        (select string_agg(i.book_id || 'x' || i.quantity, '+' order by i.book_id) from public.order_items i where i.order_id = o.id),
        (select count(*) from public.order_events e where e.order_id = o.id)), '|' order by o.id)
      from public.orders o where o.id like 'BW-0000000_'`).split('|'),
  ).toEqual([
    'BW-00000001 delivered paid t 148000 so-dox2 1',
    'BW-00000002 delivered paid t 133000 chi-pheox1+gio-dau-muax1 1',
    'BW-00000003 delivered paid t 89000 so-dox1 1',
    'BW-00000004 delivered paid t 65000 chi-pheox1 1',
  ])
})

test('an order needs a province, and there is one place_order', async () => {
  const { client } = await signUp()
  for (const p_province_id of [undefined, null, 'ha-tay']) {
    const { error } = await order(client, 89_000, { p_province_id, p_recipient: { ...recipient, address: '1 Đường Minh Họa, Hà Nội' } })
    expect(error).toMatchObject({ code: 'BW001', message: 'Chọn tỉnh hoặc thành phố nhận hàng.' })
  }
  expect(sold('so-do')).toBe(0)
  expect(await place(client, 89_000)).toMatchObject({ status: 'pending', paymentMethod: 'cod', paymentStatus: 'unpaid' })
  expect(sql("select count(*) from pg_proc where proname = 'place_order'")).toBe('1')
})

test('visitors without a session can only read reviews, clubs, vouchers and the flash sale', () => {
  expect(
    sql(`select coalesce(string_agg(p.oid::regprocedure::text, ', ' order by p.proname), '') from pg_proc p
      where p.pronamespace in ('public'::regnamespace, 'private'::regnamespace) and has_function_privilege('anon', p.oid, 'execute')`),
    // Reviews, clubs, vouchers, the sale, ebook samples and the right to an ebook are public, and the other two ask for the mailer's token.
  ).toBe('book_reviews(text), claim_emails(text), club_feed(text,date,text[]), ebook_access(text), finish_email(text,bigint,text), flash_sale(), get_ebook(text), my_vouchers()')
  expect(
    sql(`select coalesce(string_agg(p.oid::regprocedure::text, ', '), '') from pg_proc p
      where p.pronamespace = 'private'::regnamespace and has_function_privilege('authenticated', p.oid, 'execute')`),
  ).toBe('')
})

test('only an admin reaches the admin functions and tables', async () => {
  const people = [(await signUp()).client, (await guest()).client]
  const calls: [string, Record<string, unknown>][] = [
    ['admin_dashboard', {}],
    ['admin_orders', {}],
    ['admin_set_order_status', { p_order_id: 'BW-00000001', p_from: 'delivered', p_to: 'cancelled' }],
    ['admin_add_tracking', { p_order_id: 'BW-00000001', p_step: 'arrived' }],
    ['admin_save_book', { p_book: newBook(), p_is_new: true }],
    ['admin_add_stock', { p_book_id: 'so-do', p_change: 5 }],
    ['admin_promos', {}],
    ['admin_reviews', {}],
    ['admin_hide_review', { p_id: 1, p_hidden: true }],
    ['admin_save_promo', { p_promo: { code: 'HACK' } }],
    ['admin_club_items', {}],
    ['admin_hide_club_item', { p_kind: 'post', p_id: crypto.randomUUID(), p_hidden: true }],
    ['admin_flash_sales', {}],
    ['admin_save_flash_sale', { p_sale: { title: 'x', items: [] } }],
    ['admin_stop_flash_sale', { p_id: 1 }],
    ['admin_ban_club_writer', { p_kind: 'post', p_id: crypto.randomUUID(), p_banned: true }],
  ]
  const known = sql("select string_agg(proname, ',' order by proname) from pg_proc where proname like 'admin\\_%'").split(',')
  expect(calls.map(([name]) => name).sort()).toEqual(known)
  for (const client of people) {
    for (const [name, args] of calls) expect((await client.rpc(name, args)).error, name).toMatchObject({ code: 'BW001' })
    for (const table of ['admin_users', 'promo_codes', 'order_items', 'order_events', 'flash_sales', 'flash_sale_items']) {
      expect((await client.from(table).select()).error?.code, table).toBe('42501')
    }
    expect((await client.from('admin_users').insert({ user_id: admin.id })).error?.code).toBe('42501')
    expect((await client.rpc('get_my_shop')).data.isAdmin).toBe(false)
  }
  expect((await admin.client.rpc('get_my_shop')).data.isAdmin).toBe(true)
})

test('an admin needs the emailed code: the password alone is refused, also after a refresh', async () => {
  const { client, email, id } = await signUp()
  makeAdmin(id)
  expect((await client.rpc('admin_promos')).error).toBeNull()
  expect((await client.auth.refreshSession()).error).toBeNull()
  expect((await client.rpc('admin_promos')).error).toBeNull()

  const thief = newClient()
  expect((await thief.auth.signInWithPassword({ email, password })).error).toBeNull()
  expect((await thief.rpc('admin_promos')).error?.code).toBe('BW001')
  await thief.auth.refreshSession()
  expect((await thief.rpc('admin_promos')).error?.code).toBe('BW001')

  const before = await readCode(email)
  await new Promise((resolve) => setTimeout(resolve, 1100))
  const again = newClient()
  expect((await again.auth.signInWithOtp({ email, options: { shouldCreateUser: false } })).error).toBeNull()
  await expect.poll(() => readCode(email)).not.toBe(before)
  expect((await again.auth.verifyOtp({ email, token: await readCode(email), type: 'email' })).error).toBeNull()
  expect((await again.rpc('admin_promos')).error).toBeNull()
})

test('a delivery moves through every step, takes the money, and gives the points once', async () => {
  const { client, id } = await signUp()
  const placed = await place(client, 89_000)
  expect(points(id)).toBe(0)
  expect((await set(admin.client, placed.id, 'pending', 'confirmed')).error).toBeNull()
  expect((await client.rpc('cancel_my_order', { p_order_id: placed.id })).error?.message).toContain('không tự hủy được')
  expect((await set(admin.client, placed.id, 'confirmed', 'shipping', 'Giao buổi sáng')).error).toBeNull()
  const answers = await Promise.all([1, 2, 3].map(() => set(admin.client, placed.id, 'shipping', 'delivered')))
  expect(answers.filter(({ error }) => !error)).toHaveLength(1)
  expect(points(id)).toBe(89)
  expect(sold('so-do')).toBe(1)

  const [mine] = (await client.rpc('get_my_shop')).data.orders
  expect(mine).toMatchObject({ status: 'delivered', paymentStatus: 'paid', lines: [{ bookId: 'so-do', quantity: 1, unitPrice: 89_000 }] })
  expect(mine.events.map((event: { status: string; note: string }) => [event.status, event.note])).toEqual([
    ['pending', ''],
    ['confirmed', ''],
    ['shipping', 'Giao buổi sáng'],
    ['delivered', ''],
  ])
})

test('shipping depends on the zone and what the books cost, and earns no points', async () => {
  const { client, id } = await signUp()
  sql(`update public.profiles set points = 1000, tier = 'gold', expires_at = now() + interval '1 day' where id = '${id}'`)
  const send = (total: number, p_province_id: string, options = {}) =>
    order(client, total, { p_province_id, p_recipient: { ...recipient, address: '1 Tràng Tiền', ward: 'Hoàn Kiếm' }, ...options })
  expect((await newClient().from('provinces').select('id')).data).toHaveLength(34)

  // 89.000 with 10% off is 80.100, then 15.000 for Hà Nội. Points come from the books only: 80.100 x 30 / 10.000.
  const { data, error } = await send(95_100, 'ha-noi')
  expect(error).toBeNull()
  expect(data).toMatchObject({ shippingFee: 15_000, total: 95_100, pointsEarned: 240, trackingCode: null })
  expect(data.recipient).toMatchObject({ address: '1 Tràng Tiền', ward: 'Hoàn Kiếm', province: 'Hà Nội' })
  expect((Date.parse(data.expectedTo) - Date.parse(data.expectedFrom)) / 86_400_000).toBe(1)
  expect((await send(105_100, 'bac-ninh')).data.shippingFee).toBe(25_000)
  expect((await send(115_100, 'ca-mau', { p_payment_method: 'qr' })).data.shippingFee).toBe(35_000)
  expect((await send(80_100, 'ha-noi')).error?.message).toContain('Giá vừa thay đổi')
  // A code and points lower the books, never the fee.
  expect((await send(76_090, 'ha-noi', { p_code: 'BOOK10', p_use_points: true })).error?.message).toContain('Giá vừa thay đổi')
  expect((await send(77_090, 'ha-noi', { p_code: 'BOOK10', p_use_points: true })).data).toMatchObject({ pointsUsed: 1000, shippingFee: 15_000 })

  // Exactly at the limit is free, one đồng below is not.
  sql(`update public.profiles set tier = 'free', expires_at = null, points = 0 where id = '${id}'; update public.books set price = 300000 where id = 'chi-pheo'`)
  const items = { p_items: [{ bookId: 'chi-pheo', quantity: 1 }] }
  expect((await send(300_000, 'ha-noi', items)).data?.shippingFee).toBe(0)
  expect((await send(335_000, 'da-nang', items)).data?.shippingFee).toBe(35_000)
  sql("update public.books set price = 299999 where id = 'chi-pheo'")
  expect((await send(314_999, 'ha-noi', items)).data?.shippingFee).toBe(15_000)
  sql("update public.books set price = 65000 where id = 'chi-pheo'")

  expect((await send(89_000, 'ha-tay')).error?.message).toContain('Chọn tỉnh')
  expect((await send(104_000, 'ha-noi', { p_recipient: { ...recipient, ward: '' } })).error?.message).toContain('người nhận')
  expect((await client.from('shipping_zones').update({ fee: 0 }).eq('id', 'nam')).error?.code).toBe('42501')
  expect((await client.from('profiles').update({ ward: 'Hoàn Kiếm', province_id: 'ha-noi' }).eq('id', id)).error).toBeNull()
  expect((await client.rpc('get_my_shop')).data.account.profile).toMatchObject({ ward: 'Hoàn Kiếm', provinceId: 'ha-noi' })
})

test('a parcel gets a tracking code and stops on the way', async () => {
  const { client } = await signUp()
  const placed = await place(client, 89_000)
  const stop = (step: string | null, note = '') => admin.client.rpc('admin_add_tracking', { p_order_id: placed.id, p_step: step, p_note: note })
  expect((await stop('arrived')).error?.message).toContain('đang giao')
  await set(admin.client, placed.id, 'pending', 'confirmed')
  const shipped = (await set(admin.client, placed.id, 'confirmed', 'shipping')).data
  expect(shipped.trackingCode).toMatch(/^BWX\d{9}$/)
  expect((await stop('picked_up')).error).toBeNull()
  expect((await stop('attempt_failed', 'Khách vắng nhà')).data.status).toBe('shipping')
  for (const bad of ['bay', null]) expect((await stop(bad)).error?.code).toBe('BW001')
  const done = (await set(admin.client, placed.id, 'shipping', 'delivered')).data
  expect(done.trackingCode).toBe(shipped.trackingCode)
  expect(done.events.map((event: { step: string | null }) => event.step)).toEqual([null, null, null, 'picked_up', 'attempt_failed', null])
})

test('no step can be skipped or undone', async () => {
  const { client } = await signUp()
  const all = ['pending', 'confirmed', 'shipping', 'delivered', 'cancelled']
  const allowed = ['pending>confirmed', 'pending>cancelled', 'confirmed>shipping', 'confirmed>cancelled', 'shipping>delivered', 'shipping>cancelled']
  const placed = await place(client, 89_000)
  for (const from of all) {
    for (const to of all.filter((to) => !allowed.includes(`${from}>${to}`))) {
      const paid = from === 'delivered' ? "'paid', paid_at = now()" : "'unpaid', paid_at = null"
      sql(`update public.orders set status = '${from}', payment_status = ${paid} where id = '${placed.id}'`)
      expect((await set(admin.client, placed.id, from, to)).error?.code, `${from}>${to}`).toBe('BW001')
    }
  }
  sql(`update public.orders set status = 'pending' where id = '${placed.id}'`)
  expect((await set(admin.client, placed.id, 'confirmed', 'shipping')).error?.message).toContain('vừa được thay đổi')
  expect((await admin.client.rpc('admin_set_order_status', { p_order_id: placed.id, p_from: 'pending', p_to: null })).error?.code).toBe('BW001')
})

test('cancelling returns stock, points and the code use exactly once', async () => {
  const { client, id } = await signUp()
  sql(`update public.profiles set points = 1000 where id = '${id}'`)
  const before = used('BOOK10')
  const placed = await place(client, 158_000, { p_items: [{ bookId: 'so-do', quantity: 2 }], p_code: 'book10', p_use_points: true })
  expect([sold('so-do'), points(id), used('BOOK10')]).toEqual([2, 0, before + 1])

  const answers = await Promise.all([1, 2, 3, 4].map(() => client.rpc('cancel_my_order', { p_order_id: placed.id })))
  for (const { data, error } of answers) expect(error ?? data).toMatchObject({ status: 'cancelled', paymentStatus: 'unpaid' })
  expect(answers[0].data.events).toHaveLength(2)
  expect([sold('so-do'), points(id), used('BOOK10')]).toEqual([0, 1000, before])
  expect((await client.rpc('cancel_my_order', { p_order_id: 'BW-00000001' })).error?.message).toContain('Không tìm thấy')
})

test('a customer cancels while an admin confirms: one wins and nobody waits forever', async () => {
  const { client, id } = await signUp()
  for (let round = 0; round < 6; round++) {
    sql(`update public.books set sold = 0; update public.profiles set points = 500 where id = '${id}'`)
    const placed = await place(client, 84_000, { p_use_points: true })
    const [cancelled, confirmed] = await Promise.all([
      client.rpc('cancel_my_order', { p_order_id: placed.id }),
      set(admin.client, placed.id, 'pending', 'confirmed'),
    ])
    expect([cancelled.error, confirmed.error].filter(Boolean)).toHaveLength(1)
    expect([sold('so-do'), points(id)]).toEqual(cancelled.error ? [1, 0] : [0, 500])
  }
})

test('an account leaves while others order the same books, and nobody waits for the other', async () => {
  const ids = ['chi-pheo', 'gio-dau-mua', 'so-do', 'truyen-kieu']
  const prices = Object.fromEntries(sql('select id, price from public.books').split('\n').map((line) => line.trim().split('|')))
  const all = ids.map((bookId) => ({ bookId, quantity: 1 }))
  const goods = ids.reduce((sum, id) => sum + Number(prices[id]), 0)
  for (let round = 0; round < 6; round++) {
    sql('update public.books set sold = 0')
    const [leaving, ...others] = await Promise.all([signUp(), signUp(), signUp(), signUp()])
    // One book for each order, in the opposite way of the others.
    for (const bookId of [...ids, ...ids].reverse()) await place(leaving.client, Number(prices[bookId]), { p_items: [{ bookId, quantity: 1 }] })
    const answers = await Promise.all([leaving.client.rpc('delete_my_account'), ...others.map(({ client }) => order(client, goods, { p_items: all }))])
    expect(answers.map(({ error }) => error)).toEqual([null, null, null, null])
    expect(ids.map(sold)).toEqual([3, 3, 3, 3])
  }
})

test('a pretend transfer is paid once, waits for an admin, and is refunded when cancelled', async () => {
  const [{ client }, other] = await Promise.all([signUp(), signUp()])
  const placed = await place(client, 89_000, { p_payment_method: 'qr' })
  expect((await set(admin.client, placed.id, 'pending', 'confirmed')).error?.message).toContain('chưa được thanh toán')
  expect((await admin.client.rpc('admin_orders', { p_unpaid_qr: true })).data.map((item: { id: string }) => item.id)).toContain(placed.id)
  expect((await other.client.rpc('confirm_qr_demo', { p_order_id: placed.id })).error?.code).toBe('BW001')
  const answers = await Promise.all([1, 2].map(() => client.rpc('confirm_qr_demo', { p_order_id: placed.id })))
  for (const { data } of answers) expect(data).toMatchObject({ status: 'pending', paymentStatus: 'paid' })
  expect(sql(`select count(*) from public.order_events where order_id = '${placed.id}'`)).toBe('2')
  expect((await client.rpc('cancel_my_order', { p_order_id: placed.id })).data).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' })
  expect((await client.rpc('confirm_qr_demo', { p_order_id: placed.id })).error?.code).toBe('BW001')
  expect((await client.rpc('confirm_qr_demo', { p_order_id: (await place(client, 89_000)).id })).error?.message).toContain('khi nhận hàng')
  expect((await order(client, 89_000, { p_payment_method: 'the' })).error?.code).toBe('BW001')
})

test('a code follows its own rules, and its last use is given once', async () => {
  const code = `T${crypto.randomUUID().slice(0, 8).toUpperCase()}`
  const promo = { ...newPromo, code, value: 20, maxDiscount: 10_000, minOrder: 80_000, firstOrderOnly: true, usageLimit: 1 }
  const save = (changes = {}) => admin.client.rpc('admin_save_promo', { p_promo: { ...promo, ...changes } })
  expect((await save()).error).toBeNull()

  const people = await Promise.all(Array.from({ length: 5 }, signUp))
  const answers = await Promise.all(people.map(({ client }) => order(client, 79_000, { p_code: code })))
  expect(answers.filter(({ error }) => !error)).toHaveLength(1)
  for (const { error } of answers) if (error) expect(error.message).toContain('hết lượt')
  const winner = people[answers.findIndex(({ error }) => !error)].client
  const check = (client: Client, subtotal = 89_000) => client.rpc('check_promo', { p_code: code.toLowerCase(), p_subtotal: subtotal })

  // Saving keeps the count.
  expect((await save({ usageLimit: 5 })).error).toBeNull()
  expect(used(code)).toBe(1)
  expect((await check(winner)).error?.message).toContain('đơn đầu tiên')
  const [mine] = (await winner.rpc('get_my_shop')).data.orders
  await winner.rpc('cancel_my_order', { p_order_id: mine.id })
  expect((await check(winner)).data).toEqual({ code, kind: 'percent', value: 20, maxDiscount: 10_000, minOrder: 80_000, firstOrderOnly: true, minTier: 'free' })
  expect((await check(winner, 79_999)).error?.message).toBe(`${code} cần tổng tiền hàng từ 80.000đ.`)
  await save({ expiresAt: '2020-01-01T00:00:00Z' })
  expect((await check(winner)).error?.message).toContain('hết hạn')
  await save({ active: false })
  expect((await check(winner)).error?.message).toContain('Không có mã này')
  expect((await order(winner, 79_000, { p_code: code })).error?.message).toContain('Không có mã này')

  for (const bad of [{ value: 0 }, { value: 101 }, { kind: 'x' }, { code: 'a b' }, { minOrder: -1 }, { value: 'mười' }, { active: null }]) {
    expect((await save(bad)).error?.code, JSON.stringify(bad)).toBe('BW001')
  }
})

test('an admin adds, edits, hides and restocks a book', async () => {
  const { client } = await signUp()
  const book = newBook()
  const save = (changes = {}, isNew = false, stock?: number) =>
    admin.client.rpc('admin_save_book', { p_book: { ...book, ...changes }, p_is_new: isNew, p_initial_stock: stock })
  const stock = (change: number) => admin.client.rpc('admin_add_stock', { p_book_id: book.id, p_change: change })
  const buy = (quantity: number, total: number) => order(client, total, { p_items: [{ bookId: book.id, quantity }] })
  const left = () => Number(sql(`select stock from public.books where id = '${book.id}'`))

  expect((await save({}, true, 3)).error).toBeNull()
  expect((await save({}, true, 3)).error?.message).toContain('Đã có sách')
  expect((await buy(2, 100_000)).error).toBeNull()
  expect((await stock(-2)).error?.message).toContain('tối đa 1 cuốn')
  expect((await save({ price: 60_000 })).error).toBeNull()
  expect(left()).toBe(3)
  const together = await Promise.all([stock(5), buy(1, 60_000), stock(5)])
  expect(together.map(({ error }) => error)).toEqual([null, null, null])
  expect([left(), sold(book.id)]).toEqual([13, 3])
  // The old order keeps the price it was placed at.
  expect((await client.rpc('get_my_shop')).data.orders[1].lines[0].unitPrice).toBe(50_000)

  expect((await save({ isActive: false })).error).toBeNull()
  expect((await buy(1, 50_000)).error?.message).toContain('không còn bán')
  expect((await newClient().from('books').select('is_active').eq('id', book.id)).data).toEqual([{ is_active: false }])

  const bad = [
    { id: 'Có Dấu' },
    { title: ' ' },
    { price: 0 },
    { price: 'x' },
    { category: 'khac' },
    { cover: { background: 'url(x)', foreground: '#ffffff', layout: 'title' } },
    { cover: null },
    { author: null },
  ]
  for (const changes of bad) {
    const { id = `x${book.id}` } = changes as { id?: string }
    expect((await save({ ...changes, id }, true)).error?.code, JSON.stringify(changes)).toBe('BW001')
  }
  expect((await save({}, true, -1)).error?.code).toBe('BW001')
  expect((await save({ id: 'khong-co' })).error?.message).toContain('Không tìm thấy')
  sql(`delete from public.order_items where book_id = '${book.id}'; delete from public.books where id = '${book.id}'`)
})

test('paging skips and repeats nothing when orders share a moment', async () => {
  sql(`insert into public.orders (id, created_at, subtotal, member_discount, code_discount, points_used, points_discount,
      total, points_earned, code, recipient, province_id)
    select 'BW-FFFF' || lpad(upper(to_hex(n)), 4, '0'), '2020-01-01', 1, 0, 0, 0, 0, 1, 0, '', '{}', 'ha-noi' from generate_series(1, 120) n`)
  const seen: string[] = []
  let last: { createdAt: string; id: string } | undefined
  for (;;) {
    const { data, error } = await admin.client.rpc('admin_orders', { p_before_at: last?.createdAt ?? null, p_before_id: last?.id ?? null })
    expect(error).toBeNull()
    seen.push(...data.map((item: { id: string }) => item.id))
    last = data.at(-1)
    if (data.length < 50) break
  }
  expect(new Set(seen).size).toBe(seen.length)
  expect(seen).toHaveLength(Number(sql('select count(*) from public.orders')))
  sql("delete from public.orders where id like 'BW-FFFF%'")
})

test('the figures count collected money on the right day in Vietnam', async () => {
  const read = async () => (await admin.client.rpc('admin_dashboard')).data
  const before = await read()
  const [, late, early, refunded] = await Promise.all(
    ['cod', 'qr', 'qr', 'qr'].map(async (method) => {
      const placed = await place((await signUp()).client, 89_000, { p_payment_method: method })
      return placed.id as string
    }),
  )
  const midnight = "(date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh')"
  const pay = (id: string, at: string, status = 'paid') =>
    sql(`update public.orders set payment_status = '${status}', paid_at = ${at} where id = '${id}'`)
  pay(late, `${midnight} - interval '30 minutes'`)
  pay(early, `${midnight} + interval '30 minutes'`)
  pay(refunded, 'now()', 'refunded')
  const after = await read()
  expect(after.collected - before.collected).toBe(2 * (89_000 + FEE))
  expect(after.awaiting - before.awaiting).toBe(89_000 + FEE)
  expect(after.days).toHaveLength(7)
  for (const day of [5, 6]) expect(after.days[day].total - before.days[day].total).toBe(89_000 + FEE)
  expect(after.counts.pending - (before.counts.pending ?? 0)).toBe(4)
  expect(after.lowStock.map((item: { bookId: string }) => item.bookId)).toContain('tat-den')
  expect(after.top[0].quantity).toBeGreaterThan(0)
})

test('a deleted account leaves its orders without anything about the person', async () => {
  const { client, email, id } = await signUp()
  sql(`update public.profiles set points = 1000 where id = '${id}'`)
  const done = await place(client, 65_000, { p_items: [{ bookId: 'chi-pheo', quantity: 1 }] })
  for (const [from, to] of [['pending', 'confirmed'], ['confirmed', 'shipping'], ['shipping', 'delivered']]) {
    await set(admin.client, done.id, from, to, 'Gọi cô An 0900 000 000')
  }
  const waiting = await place(client, 79_000, { p_use_points: true })
  // An admin working on the same order must not block the goodbye, nor be blocked by it.
  const [gone] = await Promise.all([client.rpc('delete_my_account'), set(admin.client, waiting.id, 'pending', 'cancelled')])
  expect(gone.error).toBeNull()

  expect(sql(`select (select count(*) from auth.users where id = '${id}') + (select count(*) from public.profiles where id = '${id}')`)).toBe('0')
  expect(
    sql(`select string_agg(concat_ws(' ', o.status, o.user_id is null, o.recipient, (select string_agg(e.note, '') from public.order_events e where e.order_id = o.id)), '|' order by o.created_at)
      from public.orders o where o.id in ('${done.id}', '${waiting.id}')`),
  ).toBe('delivered t {} |cancelled t {}')
  expect([sold('chi-pheo'), sold('so-do')]).toEqual([1, 0])
  expect((await newClient().auth.signInWithPassword({ email, password })).error?.code).toBe('invalid_credentials')
  expect((await admin.client.rpc('admin_orders')).error).toBeNull()
})

test('an account removed in the dashboard is released the same way', async () => {
  const { client, id } = await signUp()
  sql(`update public.profiles set points = 500 where id = '${id}'`)
  const placed = await place(client, 84_000, { p_use_points: true })
  sql(`delete from auth.users where id = '${id}'`)
  expect(sql(`select concat_ws(' ', status, user_id is null, recipient) from public.orders where id = '${placed.id}'`)).toBe('cancelled t {}')
  expect(sold('so-do')).toBe(0)
})
