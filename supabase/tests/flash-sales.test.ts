import { execFile } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { promisify } from 'node:util'
import { afterEach, beforeAll, beforeEach, expect, test } from 'vitest'
import { calculatePrice } from '../../src/services/pricing'
import { promos } from '../../src/data/promos'
import { newClient, sql } from './helpers'
import { buyTier, FEE, guest, newId, order, signUp, sold, type Client } from './people'

const HOUR = 3_600_000
let admin: Awaited<ReturnType<typeof signUp>>
const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString()
const item = (bookId: string, price: number, slots: number, perUserLimit = 2) => ({ bookId, price, slots, perUserLimit })
/** Runs from now on for an hour, unless told otherwise. */
const save = async (items: object[], changes = {}) =>
  (await admin.client.rpc('admin_save_flash_sale', { p_sale: { id: null, title: 'Giờ vàng', startsAt: null, endsAt: at(1), items, ...changes } })).error
interface Deal {
  bookId: string
  price: number
  slots: number
  left: number
  mine: number
  earlyLeft: number | null
  earlyMine: number | null
}
const running = async (client: Client = newClient()) =>
  (await client.rpc('flash_sale')).data.sale as { id: number; title: string; startsAt: string; opensAt: string; endsAt: string; items: Deal[] } | null
const deal = async (client?: Client, bookId = 'so-do') => (await running(client))?.items.find((one) => one.bookId === bookId)
const buy = (client: Client, quantity: number, goods: number, options = {}) => order(client, goods, { p_items: [{ bookId: 'so-do', quantity }], ...options })
const slotsSold = (bookId = 'so-do') => Number(sql(`select coalesce(sum(sold), 0) from public.flash_sale_items where book_id = '${bookId}'`))
const clear = () =>
  sql(`delete from public.orders where id in (select order_id from public.order_items where flash_sale_id is not null);
    delete from public.flash_sales; update public.books set sold = 0`)

beforeAll(async () => {
  admin = await signUp()
  sql(`insert into public.admin_users (user_id) values ('${admin.id}')`)
})
beforeEach(() => void clear())
// Another file must never meet a sale.
afterEach(() => void clear())

test('the sale price counts for the order, which remembers the normal one', async () => {
  const { client } = await signUp()
  expect(await save([item('so-do', 62_300, 5)])).toBeNull()
  expect(await running(client)).toMatchObject({ title: 'Giờ vàng', items: [{ bookId: 'so-do', price: 62_300, slots: 5, left: 5, perUserLimit: 2, mine: 2 }] })
  // At the price of a page that does not know of the sale.
  expect((await buy(client, 1, 89_000)).error?.message).toContain('Giá vừa thay đổi')
  expect([slotsSold(), sold('so-do')]).toEqual([0, 0])

  const items = [{ bookId: 'so-do', quantity: 2 }, { bookId: 'chi-pheo', quantity: 1 }]
  const { data, error } = await order(client, 2 * 62_300 + 65_000, { p_items: items })
  expect(error).toBeNull()
  expect(data).toMatchObject({ subtotal: 189_600, total: 189_600 + FEE })
  expect(data.lines).toEqual([
    { bookId: 'chi-pheo', title: 'Chí Phèo', unitPrice: 65_000, quantity: 1, listPrice: null },
    { bookId: 'so-do', title: 'Số đỏ', unitPrice: 62_300, quantity: 2, listPrice: 89_000 },
  ])
  expect(slotsSold()).toBe(2)
  expect(await deal(client)).toMatchObject({ left: 3, mine: 0 })
})

test('a sale counts from its first moment until just before its last', async () => {
  const { client, id } = await signUp()
  // Inside one transaction now() stands still, so both edges can be hit exactly.
  const total = (starts: string, ends: string) =>
    sql(`begin;
      with s as (insert into public.flash_sales (title, starts_at, ends_at) values ('x', ${starts}, ${ends}) returning id)
        insert into public.flash_sale_items (sale_id, book_id, sale_price, slots) select id, 'so-do', 60000, 5 from s;
      select set_config('request.jwt.claims', '{"sub":"${id}","role":"authenticated"}', true);
      select 'subtotal ' || (public.place_order('${newId()}', '[{"bookId":"so-do","quantity":1}]', '', false, price + 15000,
        '{"name":"An","phone":"0900000000","address":"1 Minh Họa","ward":"Hoàn Kiếm"}', 'cod', 'ha-noi') ->> 'subtotal')
        from (select case when starts_at <= now() and ends_at > now() then 60000 else 89000 end as price from public.flash_sales) as expected;
      rollback;`).split('\n').map((line) => line.trim()).find((line) => line.startsWith('subtotal'))
  expect(total('now()', "now() + interval '1 hour'")).toBe('subtotal 60000')
  expect(total("now() + interval '1 microsecond'", "now() + interval '1 hour'")).toBe('subtotal 89000')
  expect(total("now() - interval '1 hour'", 'now()')).toBe('subtotal 89000')
  expect(total("now() - interval '1 hour'", "now() + interval '1 microsecond'")).toBe('subtotal 60000')
  expect(await running(client)).toBeNull()
})

test('many people get exactly the slots there are, and the rest pay the normal price', async () => {
  const people = await Promise.all(Array.from({ length: 8 }, signUp))
  expect(await save([item('so-do', 60_000, 3, 1)])).toBeNull()
  const answers = await Promise.all(people.map(({ client }) => buy(client, 1, 60_000)))
  expect(answers.filter(({ error }) => !error)).toHaveLength(3)
  // Those who came too late are told that the price has changed, and may still buy at the normal one.
  for (const { error } of answers) if (error) expect(error.message).toContain('Giá vừa thay đổi')
  expect([slotsSold(), sold('so-do')]).toEqual([3, 3])
  const late = people[answers.findIndex(({ error }) => error)].client
  expect(await deal(late)).toMatchObject({ left: 0, mine: 0 })
  expect((await buy(late, 1, 89_000)).data.lines[0]).toMatchObject({ unitPrice: 89_000, listPrice: null })
  expect(slotsSold()).toBe(3)
}, 40_000)

test('the limit for each person holds over several orders, and cancelling gives the slots back once', async () => {
  const [{ client }, visitor] = await Promise.all([signUp(), guest()])
  expect(await save([item('so-do', 60_000, 5, 3)])).toBeNull()
  const first = (await buy(client, 2, 120_000)).data
  expect(await deal(client)).toMatchObject({ left: 3, mine: 1 })
  expect(await deal(visitor.client)).toMatchObject({ mine: 3 })
  expect((await buy(client, 2, 120_000)).error).toMatchObject({ code: 'BW001', message: 'Số đỏ chỉ còn 1 suất giá flash sale cho bạn. Giảm số lượng rồi đặt tiếp.' })
  expect((await buy(client, 1, 60_000)).error).toBeNull()
  // The limit is reached: the normal price from here on.
  expect((await buy(client, 1, 89_000)).error).toBeNull()
  expect(slotsSold()).toBe(3)

  const answers = await Promise.all([1, 2, 3].map(() => client.rpc('cancel_my_order', { p_order_id: first.id })))
  for (const { data } of answers) expect(data.status).toBe('cancelled')
  expect(slotsSold()).toBe(1)
  expect(await deal(client)).toMatchObject({ mine: 2 })
  // Also after the sale, and by leaving.
  sql('update public.flash_sales set active = false')
  expect((await client.rpc('delete_my_account')).error).toBeNull()
  expect(slotsSold()).toBe(0)
})

test('a deal that is not below the normal price is none, and takes no slots', async () => {
  const { client } = await signUp()
  expect(await save([item('so-do', 60_000, 5)])).toBeNull()
  sql("update public.books set price = 60000 where id = 'so-do'")
  try {
    expect(await deal(client)).toBeUndefined()
    expect((await buy(client, 1, 60_000)).data.lines[0]).toMatchObject({ unitPrice: 60_000, listPrice: null })
    expect(slotsSold()).toBe(0)
  } finally {
    sql("update public.books set price = 89000 where id = 'so-do'")
  }
})

test('tier, voucher, points and delivery come after the sale price, as on the site', async () => {
  const { client, id } = await signUp()
  expect(await buyTier(client, 'gold')).toBeNull()
  sql(`update public.profiles set points = 450 where id = '${id}'`)
  expect(await save([item('so-do', 62_300, 5)])).toBeNull()
  const { codeError, ...price } = calculatePrice(2 * 62_300 + 65_000, {
    tier: 'gold', memberPercent: 10, pointRate: 30, points: 450, freeShipShare: 40,
    promo: promos.find(({ code }) => code === 'SILVER25'),
    zone: { id: 'ha-noi', name: '', fee: 15_000, freeFrom: 300_000, daysMin: 1, daysMax: 2 },
  })
  expect(codeError).toBeUndefined()
  const items = [{ bookId: 'so-do', quantity: 2 }, { bookId: 'chi-pheo', quantity: 1 }]
  const { data, error } = await order(client, 0, { p_items: items, p_code: 'SILVER25', p_use_points: true, p_expected_total: price.total })
  expect(error ?? data).toMatchObject(price)
})

test('what is shown as left never exceeds the stock, and hidden books are not shown', async () => {
  expect(await save([item('so-do', 60_000, 8), item('chi-pheo', 50_000, 4)])).toBeNull()
  sql("update public.books set sold = 5 where id = 'so-do'; update public.books set is_active = false where id = 'chi-pheo'")
  try {
    expect((await running())!.items).toMatchObject([{ bookId: 'so-do', slots: 8, left: 3 }])
    // A deal that is gone comes last, however good it was.
    sql("update public.books set is_active = true where id = 'chi-pheo'; update public.flash_sale_items set sale_price = 1, sold = slots where book_id = 'chi-pheo'")
    expect((await running())!.items).toMatchObject([{ bookId: 'so-do' }, { bookId: 'chi-pheo', left: 0 }])
  } finally {
    sql("update public.books set is_active = true where id = 'chi-pheo'")
  }
})

test('an admin plans, changes and stops a sale, and mistakes are explained', async () => {
  const planned = { startsAt: at(3), endsAt: at(4) }
  expect(await save([item('so-do', 60_000, 5)], planned)).toBeNull()
  const list = async () => (await admin.client.rpc('admin_flash_sales')).data as { id: number; status: string; items: object[] }[]
  const [{ id }] = await list()
  // Within a day it is announced, with the prices still normal.
  expect(await running()).toMatchObject({ id, items: [{ price: 60_000 }] })
  expect((await buy((await signUp()).client, 1, 89_000)).error).toBeNull()

  expect((await save([item('chi-pheo', 50_000, 1)], { startsAt: at(3.5), endsAt: at(5) }))?.message).toContain('Trùng giờ')
  // One may begin when the other ends.
  expect(await save([item('chi-pheo', 50_000, 1)], { startsAt: planned.endsAt, endsAt: at(5) })).toBeNull()
  expect(await save([item('so-do', 55_000, 4, 1), item('giong-to', 70_000, 2)], { ...planned, id, title: 'Đổi tên' })).toBeNull()
  expect((await list()).find((sale) => sale.id === id)).toMatchObject({
    title: 'Đổi tên', status: 'planned', items: [{ bookId: 'giong-to' }, { bookId: 'so-do', price: 55_000, listPrice: 89_000, slots: 4, sold: 0, perUserLimit: 1 }],
  })

  const messages = async (items: object[], changes = {}) => (await save(items, { startsAt: at(10), endsAt: at(11), ...changes }))?.message
  expect(await messages([])).toContain('Chọn từ 1 đến 50 cuốn')
  expect(await messages([item('so-do', 89_000, 1)])).toBe('Giá sale của Số đỏ phải thấp hơn giá đang bán.')
  expect(await messages([item('chi-pheo', 50_000, 11)])).toBe('Chí Phèo chỉ còn 10 cuốn, không đủ cho 11 suất.')
  expect(await messages([item('khong-co', 1, 1)])).toContain('không còn bán')
  expect(await messages([item('so-do', 1, 1), item('so-do', 2, 1)])).toContain('một lần')
  for (const bad of [{ endsAt: at(9) }, { endsAt: at(10 + 24 * 7.1) }, { title: ' ' }, { endsAt: null }]) expect(await messages([item('so-do', 1, 1)], bad), JSON.stringify(bad)).toContain('chưa hợp lệ')
  for (const bad of [item('so-do', 0, 1), item('so-do', 1, 0), item('so-do', 1, 1, 0)]) expect(await messages([bad]), JSON.stringify(bad)).toContain('chưa hợp lệ')

  sql(`update public.flash_sales set starts_at = now() where id = ${id}`)
  expect((await save([item('so-do', 1, 1)], { ...planned, id }))?.message).toContain('không sửa được nữa')
  expect((await deal())?.price).toBe(55_000)
  expect((await admin.client.rpc('admin_stop_flash_sale', { p_id: id })).error).toBeNull()
  expect((await running())?.id).not.toBe(id)
  expect((await list()).find((sale) => sale.id === id)?.status).toBe('stopped')
  expect((await admin.client.rpc('admin_stop_flash_sale', { p_id: id })).error?.message).toContain('đã dừng')
})

/** Someone who has bought a tier. */
const member = async (tier: 'silver' | 'gold' | 'platinum') => {
  const person = await signUp()
  expect(await buyTier(person.client, tier)).toBeNull()
  return person
}
/** Platinum pays no delivery. */
const free = { p_province_id: 'ha-noi' }
const early = (minutes: number) => ({ startsAt: at(minutes / 60), endsAt: at(minutes / 60 + 1) })

test('each tier gets in from its own minute on, to the microsecond, and the list says the same', async () => {
  const { id } = await signUp()
  const first = (tier: string, starts: string, price: number, percent: number, fee: number) =>
    sql(`begin;
      update public.profiles set tier = '${tier}', expires_at = ${tier === 'free' ? 'null' : "now() + interval '9 days'"} where id = '${id}';
      with s as (insert into public.flash_sales (title, starts_at, ends_at) values ('x', ${starts}, ${starts} + interval '1 hour') returning id)
        insert into public.flash_sale_items (sale_id, book_id, sale_price, slots) select id, 'so-do', 60000, 4 from s;
      select set_config('request.jwt.claims', '{"sub":"${id}","role":"authenticated"}', true);
      select 'open ' || ((s -> 'sale' ->> 'opensAt')::timestamptz <= now()) from public.flash_sale() as s;
      select 'subtotal ' || (public.place_order('${newId()}', '[{"bookId":"so-do","quantity":1}]', '', false, ${(price * (100 - percent)) / 100 + fee},
        '{"name":"An","phone":"0900000000","address":"1 Minh Họa","ward":"Hoàn Kiếm"}', 'cod', 'ha-noi') ->> 'subtotal');
      rollback;`).split('\n').map((line) => line.trim()).filter((line) => /^(open|subtotal) /.test(line))
  for (const [tier, minutes, percent, fee] of [['free', 0, 0, FEE], ['silver', 0, 5, FEE], ['gold', 30, 10, FEE], ['platinum', 120, 15, 0]] as const) {
    const edge = `now() + interval '${minutes} minutes'`
    expect(first(tier, edge, 60_000, percent, fee), tier).toEqual(['open true', 'subtotal 60000'])
    expect(first(tier, `${edge} + interval '1 microsecond'`, 89_000, percent, fee), tier).toEqual(['open false', 'subtotal 89000'])
  }
})

test('before the general time only Gold and Platinum get the sale price, whatever is sent', async () => {
  const [plain, silver, gold, platinum] = await Promise.all([signUp(), member('silver'), member('gold'), member('platinum')])
  expect(await save([item('so-do', 60_000, 5)], early(20))).toBeNull()
  for (const [client, percent] of [[plain.client, 0], [silver.client, 5]] as const) {
    const sale = (await running(client))!
    expect(sale.opensAt).toBe(sale.startsAt)
    expect(sale.items[0]).toMatchObject({ earlyLeft: null, earlyMine: null })
    expect((await buy(client, 1, 60_000 * (1 - percent / 100))).error?.message).toContain('Giá vừa thay đổi')
    expect((await buy(client, 1, 89_000 * (1 - percent / 100))).data.lines[0]).toMatchObject({ unitPrice: 89_000, listPrice: null })
  }
  expect(slotsSold()).toBe(0)
  expect(await running()).toMatchObject({ items: [{ earlyLeft: null }] })
  expect((await buy(gold.client, 1, 54_000)).data.lines[0]).toMatchObject({ unitPrice: 60_000, listPrice: 89_000 })
  expect(await deal(platinum.client)).toMatchObject({ slots: 5, left: 4, earlyLeft: 1, earlyMine: 1 })
  // A tier that has run out gets nobody in.
  sql(`update public.profiles set expires_at = now() where id = '${platinum.id}'`)
  expect((await running(platinum.client))!.items[0].earlyLeft).toBeNull()
})

test('many who get in early take half of the slots together, and the rest waits for everyone', async () => {
  const people = await Promise.all(Array.from({ length: 8 }, () => member('platinum')))
  expect(await save([item('so-do', 60_000, 5, 1), item('chi-pheo', 50_000, 1, 1)], early(60))).toBeNull()
  const answers = await Promise.all(people.map(({ client }) => buy(client, 1, 51_000, free)))
  expect(answers.filter(({ error }) => !error)).toHaveLength(2)
  for (const { error } of answers) if (error) expect(error.message).toContain('Giá vừa thay đổi')
  expect([slotsSold(), sold('so-do')]).toEqual([2, 2])
  const late = people[answers.findIndex(({ error }) => error)].client
  expect(await deal(late)).toMatchObject({ left: 3, mine: 1, earlyLeft: 0, earlyMine: 0 })
  // Half of a single slot is none.
  expect(await deal(late, 'chi-pheo')).toMatchObject({ left: 1, earlyLeft: 0 })
  expect((await order(late, 55_250, { ...free, p_items: [{ bookId: 'chi-pheo', quantity: 1 }] })).data.lines[0]).toMatchObject({ unitPrice: 65_000 })

  sql('update public.flash_sales set starts_at = now()')
  const { client } = await signUp()
  expect((await buy(late, 1, 51_000, free)).error).toBeNull()
  expect((await buy(client, 1, 60_000)).error).toBeNull()
  // The limit counts what was bought early.
  const first = people[answers.findIndex(({ error }) => !error)].client
  expect((await buy(first, 1, 51_000, free)).error?.message).toContain('Giá vừa thay đổi')
  expect(slotsSold()).toBe(4)
}, 60_000)

test('asking for more than the early slots says when the others come', async () => {
  const { client } = await member('platinum')
  expect(await save([item('so-do', 60_000, 6, 4), item('chi-pheo', 50_000, 8, 2)], early(60))).toBeNull()
  const starts = new Date((await running(client))!.startsAt)
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hourCycle: 'h23', ...options }).format(starts)
  expect((await buy(client, 4, 204_000, free)).error).toMatchObject({
    code: 'BW001',
    message: `Số đỏ chỉ còn 3 suất vào sớm. Giảm số lượng, hoặc chờ mở bán chung lúc ${part({ hour: '2-digit', minute: '2-digit' })} ngày ${part({ day: 'numeric', month: 'numeric' })}.`,
  })
  // Waiting does not help against the limit for each person.
  expect((await order(client, 127_500, { ...free, p_items: [{ bookId: 'chi-pheo', quantity: 3 }] })).error?.message).toBe('Chí Phèo chỉ còn 2 suất giá flash sale cho bạn. Giảm số lượng rồi đặt tiếp.')
  expect((await buy(client, 3, 153_000, free)).error).toBeNull()
  expect((await buy(client, 1, 75_650, free)).data.lines[0]).toMatchObject({ unitPrice: 89_000 })
})

test('while a sale runs, nobody is in the next one', async () => {
  const { client } = await member('platinum')
  expect(await save([item('chi-pheo', 50_000, 4)], { endsAt: at(0.5) })).toBeNull()
  expect(await save([item('so-do', 60_000, 4)], { ...early(45), title: 'Đợt sau' })).toBeNull()
  expect(await running(client)).toMatchObject({ title: 'Giờ vàng', items: [{ bookId: 'chi-pheo' }] })
  expect((await buy(client, 1, 51_000, free)).error?.message).toContain('Giá vừa thay đổi')
  expect((await buy(client, 1, 75_650, free)).error).toBeNull()
  sql("update public.flash_sales set starts_at = now() - interval '1 hour', ends_at = now() where title = 'Giờ vàng'")
  const next = (await running(client))!
  expect(next.title).toBe('Đợt sau')
  expect(Date.parse(next.opensAt)).toBeLessThan(Date.now())
  expect((await buy(client, 1, 51_000, free)).error).toBeNull()
})

test('from two hours before the start a sale can only be stopped', async () => {
  const { client } = await member('platinum')
  expect(await save([item('so-do', 60_000, 4)], early(121))).toBeNull()
  const [{ id }] = (await admin.client.rpc('admin_flash_sales')).data
  const status = async () => (await admin.client.rpc('admin_flash_sales')).data.find((sale: { id: number }) => sale.id === id).status
  expect(await status()).toBe('planned')
  expect(await save([item('so-do', 60_000, 6)], { ...early(121), id })).toBeNull()
  sql(`update public.flash_sales set starts_at = now() + interval '2 hours' where id = ${id}`)
  expect(await status()).toBe('early')
  expect((await buy(client, 1, 51_000, free)).error).toBeNull()
  const refused = async () => expect((await save([item('so-do', 60_000, 6)], { ...early(200), id }))?.message).toContain('mở sớm cho Platinum nên không sửa được nữa')
  await refused()
  // Also when another one comes first: the slot that is sold must stay counted.
  expect(await save([item('chi-pheo', 50_000, 4)], { endsAt: at(0.5) })).toBeNull()
  await refused()
  expect(slotsSold()).toBe(1)
  expect((await admin.client.rpc('admin_stop_flash_sale', { p_id: id })).error).toBeNull()
  expect(await status()).toBe('stopped')
})

test('taking the release back opens a sale to everyone at the same time again', async () => {
  const { id } = await member('platinum')
  expect(await save([item('so-do', 60_000, 4)], early(60))).toBeNull()
  const back = readFileSync('supabase/rollback/024_early_sale.sql', 'utf8').replace(/^begin;$/m, '').replace(/^commit;$/m, '')
  // Before and after in one session, whose plans must not go on with the function that was replaced.
  const buyFor = (total: number) => `select 'subtotal ' || (public.place_order('${newId()}', '[{"bookId":"so-do","quantity":1}]', '', false, ${total},
    '{"name":"An","phone":"0900000000","address":"1 Minh Họa","ward":"Hoàn Kiếm"}', 'cod', 'ha-noi') ->> 'subtotal');`
  const answers = sql(`begin; select set_config('request.jwt.claims', '{"sub":"${id}","role":"authenticated"}', true);
    ${buyFor(51_000)} ${back}; ${buyFor(75_650)}
    select concat_ws('|', 'back', to_regprocedure('private.open_sale(integer,timestamptz)'), (public.flash_sale() -> 'sale') ? 'opensAt',
      has_function_privilege('authenticated', 'public.ask_assistant(boolean)', 'execute'), has_function_privilege('anon', 'public.ask_assistant(boolean)', 'execute'),
      has_function_privilege('authenticated', 'private.tier_info(text)', 'execute'));
    rollback`).split('\n').map((line) => line.trim())
  expect(answers.filter((line) => /^(subtotal|back)/.test(line))).toEqual(['subtotal 60000', 'subtotal 89000', 'back|f|t|f|f'])
})

test('saving a sale at the moment it begins never locks an order out', async () => {
  const { client } = await signUp()
  const planned = { endsAt: at(2) }
  expect(await save([item('chi-pheo', 50_000, 4), item('so-do', 60_000, 4)], { ...planned, startsAt: at(1) })).toBeNull()
  const id = Number(sql('select id from public.flash_sales'))
  // Someone else holds the first book, so that saving has to wait in the middle of its work.
  const holder = promisify(execFile)('docker', ['exec', 'bookworld-supabase-db-1', 'psql', '-U', 'postgres', '-c',
    "begin; select 1 from public.books where id = 'chi-pheo' for update; select pg_sleep(2.5); commit"])
  await new Promise((resolve) => setTimeout(resolve, 600))
  sql(`update public.flash_sales set starts_at = clock_timestamp() + interval '700 milliseconds' where id = ${id}`)
  const saving = save([item('chi-pheo', 50_000, 3), item('so-do', 60_000, 3)], { ...planned, id, startsAt: at(1) })
  await new Promise((resolve) => setTimeout(resolve, 1000))
  // It has begun. With the sale locked before the books, this order and the saving would wait for each other.
  const { data, error } = await buy(client, 1, 60_000)
  expect(error).toBeNull()
  expect(data.lines[0]).toMatchObject({ unitPrice: 60_000, listPrice: 89_000 })
  expect(await saving).toMatchObject({ code: 'BW001', message: expect.stringContaining('không sửa được nữa') })
  await holder
  expect(slotsSold()).toBe(1)
})
