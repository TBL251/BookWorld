import { afterAll, beforeAll, expect, test } from 'vitest'
import { newClient, sql } from './helpers'
import { buyTier, newId, order, recipient, signUp, sold, type Client } from './people'

/** Two books of 1.000đ with far more copies than any limit. */
const books = ['gioi-han-mot', 'gioi-han-hai']
const buy = (client: Client, quantities: number[], options = {}) =>
  order(client, quantities.reduce((sum, quantity) => sum + quantity * 1_000, 0), {
    p_items: quantities.map((quantity, i) => ({ bookId: books[i], quantity })),
    ...options,
  })
const waiting = (id: string) => Number(sql(`select count(*) from public.orders where user_id = '${id}' and status = 'pending'`))
const emails = (id: string, kind: string) =>
  Number(sql(`select count(*) from public.email_outbox where user_id = '${id}' and kind = '${kind}' and created_at > now() - interval '24 hours'`))
/** Orders of nobody, each with an email that this person got `ago`. */
const earlierEmails = (id: string, kind: string, count: number, ago = '1 hour') =>
  sql(`delete from public.orders where id like 'BW-EEEE%';
    insert into public.orders (id, subtotal, member_discount, code_discount, points_used, points_discount, total, points_earned, code, recipient, province_id)
      select 'BW-EEEE' || lpad(n::text, 4, '0'), 1, 0, 0, 0, 0, 1, 0, '', '{}', 'ha-noi' from generate_series(1, ${count}) n;
    insert into public.email_outbox (order_id, user_id, kind, created_at, sent_at)
      select id, '${id}', '${kind}', now() - interval '${ago}', now() from public.orders where id like 'BW-EEEE%'`)

let admin: Awaited<ReturnType<typeof signUp>>
const cleanUp = () =>
  sql(`delete from public.orders where id like 'BW-EEEE%' or id in (select order_id from public.order_items where book_id like 'gioi-han-%');
    delete from public.books where id like 'gioi-han-%'`)
beforeAll(async () => {
  cleanUp()
  sql(`delete from public.admin_users; delete from public.email_outbox;
    insert into public.books (id, title, author, description, category, mood, price, stock, cover)
      select id, id, 'x', 'x', 'van-hoc', 'cham-lai', 1000, 5000, '{"background":"#ff7a59","foreground":"#14162b","layout":"circle"}'
      from unnest(array['${books.join("','")}']) id`)
  admin = await signUp()
  sql(`insert into public.admin_users (user_id) values ('${admin.id}')`)
})
afterAll(cleanUp)

test('an order has at most 30 copies, over all its lines', async () => {
  const member = await signUp()
  expect((await buy(member.client, [16, 14])).error).toBeNull()
  sql(`update public.profiles set points = 1000 where id = '${member.id}'`)
  const state = () => [...books.map(sold), sql(`select points from public.profiles where id = '${member.id}'`), sql("select used_count from public.promo_codes where code = 'BOOK10'")]
  const before = state()

  // 31.000đ, minus 10% for the code, minus 5 blocks of points.
  const tooMany = await buy(member.client, [16, 15], { p_code: 'BOOK10', p_use_points: true, p_expected_total: 31_000 - 3_100 - 5_000 + 15_000 })
  expect(tooMany.error).toMatchObject({ code: 'BW001', message: expect.stringContaining('tối đa 30 cuốn') })
  expect(state()).toEqual(before)
})

test('an account has at most 10 orders waiting, also when two are sent at once', async () => {
  const { client, id } = await signUp()
  const first = newId()
  expect((await buy(client, [1], { p_id: first })).error).toBeNull()
  const placed = await Promise.all(Array.from({ length: 8 }, () => buy(client, [1])))
  expect(placed.map(({ error }) => error)).toEqual(Array(8).fill(null))
  const together = await Promise.all([buy(client, [1]), buy(client, [1])])
  expect(together.filter(({ error }) => !error)).toHaveLength(1)
  expect(together.find(({ error }) => error)!.error).toMatchObject({ code: 'BW001', message: expect.stringContaining('10 đơn') })
  expect(waiting(id)).toBe(10)

  // Sending an order again, because the answer was lost, is not a new order.
  expect((await buy(client, [1], { p_id: first })).data).toMatchObject({ id: first })
  expect((await client.rpc('cancel_my_order', { p_order_id: first })).error).toBeNull()
  expect((await buy(client, [1])).error).toBeNull()
  expect((await buy(client, [1])).error?.code).toBe('BW001')
  // Confirmed ones do not count.
  sql(`update public.orders set status = 'confirmed' where id = '${placed[0].data.id}'`)
  expect((await buy(client, [1])).error).toBeNull()
  expect(waiting(id)).toBe(10)
})

test('an account places at most 20 orders a day, cancelled ones included', async () => {
  const { client, id } = await signUp()
  const placed: string[] = []
  for (let i = 0; i < 20; i++) {
    const { data, error } = await buy(client, [1])
    expect(error, `order ${i + 1}`).toBeNull()
    placed.push(data.id)
    expect((await client.rpc('cancel_my_order', { p_order_id: data.id })).error).toBeNull()
  }
  const before = sold(books[0])
  expect((await buy(client, [1])).error).toMatchObject({ code: 'BW001', message: expect.stringContaining('20 đơn') })
  expect(sold(books[0])).toBe(before)
  // Asking again for one that is there is not a new order, and yesterday's do not count.
  expect((await buy(client, [1], { p_id: placed[0] })).data).toMatchObject({ id: placed[0] })
  sql(`update public.orders set created_at = now() - interval '25 hours' where id = '${placed[0]}'`)
  expect((await buy(client, [1])).error).toBeNull()
  expect(waiting(id)).toBe(1)
  expect((await buy(client, [1])).error?.code).toBe('BW001')
})

test('orders go on when a day has had enough emails, and only the emails stop', async () => {
  sql('delete from public.email_outbox')
  earlierEmails(admin.id, 'admin_new', 49)
  const other = await signUp()
  expect((await buy(other.client, [1])).error).toBeNull()
  expect(emails(admin.id, 'admin_new')).toBe(50)
  expect((await buy(other.client, [1])).error).toBeNull()
  expect(emails(admin.id, 'admin_new')).toBe(50)

  const { client, id } = await signUp()
  earlierEmails(id, 'shipping', 19)
  const { data } = await buy(client, [1])
  expect(emails(id, 'placed')).toBe(1)
  expect((await client.rpc('cancel_my_order', { p_order_id: data.id })).data.status).toBe('cancelled')
  expect(emails(id, 'cancelled')).toBe(0)
  // Yesterday's emails do not count.
  earlierEmails(id, 'shipping', 30, '25 hours')
  await buy(client, [1])
  expect(emails(id, 'placed')).toBe(2)
})

test('the mailer is not told who receives the parcel', async () => {
  sql('delete from public.email_outbox')
  const { client } = await signUp()
  const { data: placed } = await buy(client, [1])
  const { data } = await newClient().rpc('claim_emails', { p_token: sql('select private.new_mailer_token()') })
  expect(data).toHaveLength(2)
  for (const { order } of data) {
    expect(order).toMatchObject({ id: placed.id, total: placed.total, lines: placed.lines, events: placed.events })
    expect(order).not.toHaveProperty('recipient')
    expect(JSON.stringify(order)).not.toContain(recipient.phone)
  }
})

test('a reading place needs a real ebook, and is still kept', async () => {
  const { client } = await signUp()
  const save = (ebook_id: string) => client.from('reading_progress').upsert({ ebook_id, chapter: 0, block: 1, percent: 1, marks: [] })
  expect((await save('truyen-kieu')).error).toBeNull()
  expect((await save('khong-co')).error?.code).toBe('23503')
})

test('the tier changes ten times a day at most', async () => {
  const { client, id } = await signUp()
  const leave = async () => (await client.rpc('change_tier', { p_tier: 'free' })).error
  const history = () => Number(sql(`select count(*) from public.membership_history where user_id = '${id}'`))
  const start = history()
  // Free already, so this changes nothing.
  expect(await leave()).toBeNull()
  expect(history()).toBe(start)
  for (let i = 0; i < 5; i++) {
    expect(await buyTier(client, i % 2 ? 'gold' : 'silver')).toBeNull()
    expect(await leave()).toBeNull()
  }
  expect(history()).toBe(start + 10)
  expect(await buyTier(client, 'silver')).toMatchObject({ code: 'BW001', message: expect.stringContaining('10 lần') })
  expect(sql(`select tier from public.profiles where id = '${id}'`)).toBe('free')
  sql(`update public.membership_history set changed_at = changed_at - interval '25 hours' where user_id = '${id}'`)
  expect(await buyTier(client, 'silver')).toBeNull()
})
