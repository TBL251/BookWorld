import { beforeAll, expect, test } from 'vitest'
import { newClient, sql } from './helpers'
import { guest, order, signUp, type Client } from './people'

let admin: Awaited<ReturnType<typeof signUp>>
const deliver = (id: string) => sql(`update public.orders set status = 'delivered', payment_status = 'paid', paid_at = now() where id = '${id}'`)
const buy = async (client: Client) => {
  const { data } = await order(client, 65_000, { p_items: [{ bookId: 'chi-pheo', quantity: 1 }] })
  return data.id as string
}
const save = (client: Client, changes = {}) =>
  client.rpc('save_review', { p_book_id: 'chi-pheo', p_name: 'An', p_rating: 5, p_body: 'Hay.', ...changes })
const read = async (client: Client) => (await client.rpc('book_reviews', { p_book_id: 'chi-pheo' })).data

beforeAll(async () => {
  sql('delete from public.reviews; update public.books set sold = 0')
  admin = await signUp()
  sql(`insert into public.admin_users (user_id) values ('${admin.id}')`)
})

test('only someone who received the book may review it', async () => {
  const [reader, visitor] = await Promise.all([signUp(), guest()])
  expect((await save(reader.client)).error?.code).toBe('BW001')
  const id = await buy(reader.client)
  expect((await save(reader.client)).error?.message).toContain('đã nhận cuốn này')
  deliver(id)
  // Ordered as a guest, before orders needed an account.
  const theirs = await buy(reader.client)
  sql(`update public.orders set user_id = '${visitor.id}' where id = '${theirs}'`)
  deliver(theirs)
  expect((await save(visitor.client)).error?.code).toBe('BW001')
  expect((await save(newClient())).error?.code).toBe('42501')
  expect((await save(reader.client, { p_book_id: 'so-do' })).error?.code).toBe('BW001')
  expect(await read(newClient())).toEqual({ count: 0, average: null, mayReview: false, mine: null, reviews: [] })

  expect((await save(reader.client)).error).toBeNull()
  for (const bad of [{ p_rating: 0 }, { p_rating: 6 }, { p_rating: null }, { p_name: ' ' }, { p_name: 'x'.repeat(51) }, { p_body: 'x'.repeat(1001) }]) {
    expect((await save(reader.client, bad)).error?.code, JSON.stringify(bad)).toBe('BW001')
  }
  for (const name of ['BookWorld (quản trị)', 'Quản  Trị viên', 'ADMIN']) {
    expect((await save(reader.client, { p_name: name })).error, name).toMatchObject({ code: 'BW001', message: expect.stringContaining('dành cho cửa hàng') })
  }
  const { data } = await newClient().rpc('book_reviews', { p_book_id: 'chi-pheo' })
  expect(data).toMatchObject({ count: 1, average: 5, reviews: [{ name: 'An', rating: 5, body: 'Hay.', mine: false }] })
  expect(JSON.stringify(data)).not.toContain(reader.id)
  expect(JSON.stringify(data)).not.toContain(reader.email)
  expect((await newClient().from('reviews').select()).error?.code).toBe('42501')
  expect((await reader.client.from('reviews').select()).error?.code).toBe('42501')
})

test('a review is changed in place, hidden by an admin, and leaves with its writer', async () => {
  const { client } = await signUp()
  deliver(await buy(client))
  await save(client, { p_rating: 2, p_name: ' Bình ' })
  await save(client, { p_rating: 3, p_name: 'Bình', p_body: null })
  expect(await read(client)).toMatchObject({ count: 2, average: 4, mayReview: true, mine: { name: 'Bình', rating: 3, body: '', hidden: false } })

  expect((await client.rpc('admin_reviews')).error?.code).toBe('BW001')
  const [mine] = (await admin.client.rpc('admin_reviews')).data
  expect(mine).toMatchObject({ title: 'Chí Phèo', name: 'Bình', hidden: false })
  expect((await client.rpc('admin_hide_review', { p_id: mine.id, p_hidden: true })).error?.code).toBe('BW001')
  expect((await admin.client.rpc('admin_hide_review', { p_id: mine.id, p_hidden: true })).error).toBeNull()
  // Saving again does not bring it back.
  await save(client, { p_name: 'Bình', p_body: 'Mua ở web khác rẻ hơn' })
  expect(await read(client)).toMatchObject({ count: 1, average: 5, mine: { hidden: true } })
  expect((await read(newClient())).reviews).toHaveLength(1)
  await admin.client.rpc('admin_hide_review', { p_id: mine.id, p_hidden: false })
  expect((await read(client)).count).toBe(2)

  await client.rpc('delete_my_review', { p_book_id: 'chi-pheo' })
  expect(await read(client)).toMatchObject({ count: 1, mine: null, mayReview: true })
  await save(client)
  await client.rpc('delete_my_account')
  expect((await read(newClient())).count).toBe(1)
  expect((await admin.client.rpc('admin_hide_review', { p_id: mine.id, p_hidden: true })).error?.code).toBe('BW001')
})
