import { expect, test } from 'vitest'
import { newClient, sql } from './helpers'
import { guest, signUp, type Client } from './people'

const save = async (client: Client, book_id: string, more = {}) =>
  (await client.from('favorites').upsert({ book_id, ...more }, { ignoreDuplicates: true })).error
const mine = async (client: Client) => (await client.rpc('get_my_shop')).data.favorites
const rows = (id: string) => Number(sql(`select count(*) from public.favorites where user_id = '${id}'`))

test('favorites are kept newest first, once each, and can be removed', async () => {
  const { client } = await signUp()
  expect(await mine(client)).toEqual([])
  for (const id of ['so-do', 'chi-pheo', 'so-do']) expect(await save(client, id)).toBeNull()
  expect(await mine(client)).toEqual(['chi-pheo', 'so-do'])
  expect((await client.from('favorites').delete().eq('book_id', 'chi-pheo')).error).toBeNull()
  expect(await mine(client)).toEqual(['so-do'])
  expect((await save(client, 'khong-co'))?.code).toBe('23503')
})

test('nobody reads or changes the favorites of someone else', async () => {
  const [a, b, visitor] = await Promise.all([signUp(), signUp(), guest()])
  expect(await save(a.client, 'so-do')).toBeNull()
  expect((await b.client.from('favorites').select()).data).toEqual([])
  expect((await save(b.client, 'chi-pheo', { user_id: a.id }))?.code).toBe('42501')
  await b.client.from('favorites').delete().eq('user_id', a.id)
  expect(await mine(a.client)).toEqual(['so-do'])
  expect((await save(visitor.client, 'so-do'))?.code).toBe('42501')
  expect((await newClient().from('favorites').select()).error?.code).toBe('42501')
})

test('a book that is no longer on sale stays, and everything leaves with the account', async () => {
  const { client, id } = await signUp()
  expect(await save(client, 'tat-den')).toBeNull()
  sql("update public.books set is_active = false where id = 'tat-den'")
  try {
    expect(await mine(client)).toEqual(['tat-den'])
  } finally {
    sql("update public.books set is_active = true where id = 'tat-den'")
  }
  expect((await client.rpc('delete_my_account')).error).toBeNull()
  expect(rows(id)).toBe(0)
})
