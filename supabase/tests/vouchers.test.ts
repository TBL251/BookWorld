import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { newClient, sql } from './helpers'
import { buyTier, FEE, guest, newPromo, order, signUp, type Client } from './people'

const code = 'THUVOUCHER'
let admin: Awaited<ReturnType<typeof signUp>>
const save = async (changes = {}) => (await admin.client.rpc('admin_save_promo', { p_promo: { ...newPromo, code, isPublic: true, ...changes } })).error
/** 89.000đ without a tier. */
const spend = (client: Client, options = {}) => order(client, 80_100, { p_code: code, ...options })
interface Listed {
  code: string
  left: number | null
  refusal: string | null
}
const list = async (client: Client) => (await client.rpc('my_vouchers')).data as Listed[]
const listed = async (client: Client, name = code) => (await list(client)).find((item) => item.code === name)
/** The same words everywhere: in the list, when the code is tried, and when the order is placed. */
const refused = async (client: Client, message: string) => {
  expect((await listed(client))?.refusal).toBe(message)
  expect((await client.rpc('check_promo', { p_code: code, p_subtotal: 89_000 })).error?.message).toBe(message)
  expect((await spend(client)).error?.message).toBe(message)
}

beforeAll(async () => {
  admin = await signUp()
  sql(`insert into public.admin_users (user_id) values ('${admin.id}')`)
})
beforeEach(() => void sql(`update public.books set sold = 0; delete from public.promo_codes where code = '${code}'`))
afterAll(() => void sql(`delete from public.promo_codes where code = '${code}'`))

test('a voucher starts and ends on time', async () => {
  const { client } = await signUp()
  expect(await save({ startsAt: '2099-01-02T03:04:00+07:00' })).toBeNull()
  await refused(client, `${code} dùng được từ 03:04 ngày 2/1/2099.`)
  sql(`update public.promo_codes set starts_at = now() where code = '${code}'`)
  expect((await listed(client))?.refusal).toBeNull()
  sql(`update public.promo_codes set starts_at = null, expires_at = now() where code = '${code}'`)
  expect(await listed(client)).toBeUndefined()
  expect((await spend(client)).error?.message).toBe(`${code} đã hết hạn.`)
  expect((await save({ startsAt: '2099-01-02T00:00:00Z', expiresAt: '2099-01-01T00:00:00Z' }))?.code).toBe('BW001')
})

test('a voucher of a tier is for that tier and those above, until it ends', async () => {
  const { client, id } = await signUp()
  expect(await save({ minTier: 'gold' })).toBeNull()
  // With delivery, which Platinum does not pay.
  const total = { gold: 72_090 + FEE, platinum: 68_085 }
  const become = (tier: string, expires: string) => sql(`update public.profiles set tier = '${tier}', expires_at = ${expires} where id = '${id}'`)
  await refused(client, `${code} dành cho gói Gold trở lên.`)
  become('silver', "now() + interval '1 day'")
  await refused(client, `${code} dành cho gói Gold trở lên.`)
  for (const tier of ['gold', 'platinum'] as const) {
    become(tier, "now() + interval '1 day'")
    expect((await listed(client))?.refusal, tier).toBeNull()
    expect((await client.rpc('check_promo', { p_code: code, p_subtotal: 89_000 })).data).toMatchObject({ minTier: 'gold' })
    expect((await spend(client, { p_expected_total: total[tier] })).error, tier).toBeNull()
  }
  // Nobody has loaded the page since it ended, so the profile still says gold.
  become('gold', "now() - interval '1 second'")
  await refused(client, `${code} dành cho gói Gold trở lên.`)
  expect(await save({ minTier: 'platinum' })).toBeNull()
  await refused(client, `${code} dành cho gói Platinum.`)
})

test('one person uses a voucher only so often, also with two orders at once, and gets it back by cancelling', async () => {
  const [{ client }, other] = await Promise.all([signUp(), signUp()])
  expect(await save({ perUserLimit: 2 })).toBeNull()
  const first = await spend(client)
  expect(first.error).toBeNull()
  const together = await Promise.all([spend(client), spend(client)])
  expect(together.filter(({ error }) => !error)).toHaveLength(1)
  const spent = `${code} chỉ dùng được 2 lần cho mỗi người, bạn đã dùng hết.`
  expect(together.find(({ error }) => error)!.error!.message).toBe(spent)
  await refused(client, spent)
  expect((await listed(other.client))?.refusal).toBeNull()
  await client.rpc('cancel_my_order', { p_order_id: first.data.id })
  expect((await listed(client))?.refusal).toBeNull()
  expect((await spend(client)).error).toBeNull()
})

test('a voucher comes back some days after the order that used the last turn, whatever tier was bought meanwhile', async () => {
  const { client, id } = await signUp()
  expect(await save({ perUserLimit: 2, perUserDays: 30 })).toBeNull()
  const [older, newer] = [(await spend(client)).data.id, (await spend(client)).data.id]
  const placed = (order: string, when: string) => sql(`update public.orders set created_at = ${when} where id = '${order}'`)
  const again = 'dùng được 2 lần mỗi 30 ngày. Bạn dùng lại được từ'
  placed(older, "'2099-01-02T03:04:30+07:00'")
  placed(newer, "'2099-01-05T03:04:30+07:00'")
  await refused(client, `${code} ${again} 03:05 ngày 1/2/2099.`)

  // The second newest order decides, to the second.
  placed(newer, "now() - interval '10 days'")
  placed(older, "now() - interval '30 days' + interval '20 seconds'")
  expect((await listed(client))?.refusal).toContain(again)
  expect(await buyTier(client, 'silver')).toBeNull()
  expect((await listed(client))?.refusal).toContain(again)
  expect((await client.rpc('change_tier', { p_tier: 'free' })).error).toBeNull()
  placed(older, "now() - interval '30 days'")
  expect((await listed(client))?.refusal).toBeNull()
  const together = await Promise.all([spend(client), spend(client)])
  expect(together.filter(({ error }) => !error)).toHaveLength(1)
  expect(together.find(({ error }) => error)!.error!.message).toContain(again)
  expect(sql(`select count(*) from public.orders where user_id = '${id}'`)).toBe('3')
})

test('the codes of this release, and those they replace', async () => {
  const { client } = await signUp()
  const rules = (name: string) => sql(`select concat_ws('|', value, max_discount, min_order, min_tier, per_user_limit, per_user_days, is_public, active) from public.promo_codes where code = '${name}'`)
  expect(['BOOK10', 'SILVER25', 'GOLD40', 'PLATINUM60'].map(rules)).toEqual([
    '10|10000|0|free|1|30|t|t', '25000|50000|silver|1|30|t|t', '40000|200000|gold|1|30|t|t', '60000|200000|platinum|1|30|t|t',
  ])
  // Pages from before the release are gone.
  await buyTier(client, 'gold')
  for (const name of ['SILVER15', 'GOLD30']) {
    expect(await listed(client, name)).toBeUndefined()
    expect((await client.rpc('check_promo', { p_code: name, p_subtotal: 200_000 })).error?.message, name).toContain('Không có mã này')
  }
})

test('the list has only public vouchers, for guests too, and tells how many are left', async () => {
  const [{ client }, visitor] = await Promise.all([signUp(), guest()])
  expect(await save({ usageLimit: 2, minOrder: 500_000 })).toBeNull()
  for (const person of [client, visitor.client, newClient()]) {
    // The amount is not looked at here: the site knows the cart.
    expect(await listed(person)).toMatchObject({ left: 2, minOrder: 500_000, refusal: null })
    expect(await listed(person, 'GOLD40')).toMatchObject({ left: null, refusal: 'GOLD40 dành cho gói Gold trở lên.' })
  }
  expect((await list(client)).map((item) => item.code).filter((name) => name !== code)).toEqual(['BOOK10', 'NEWMEMBER', 'SILVER25', 'GOLD40', 'PLATINUM60'])
  sql(`update public.promo_codes set used_count = 2 where code = '${code}'`)
  expect(await listed(client)).toMatchObject({ left: 0, refusal: `${code} đã hết lượt dùng.` })

  expect(await save({ isPublic: false, minOrder: 0 })).toBeNull()
  expect(await listed(client)).toBeUndefined()
  expect((await spend(client)).error).toBeNull()
  expect(await save({ active: false })).toBeNull()
  expect(await listed(client)).toBeUndefined()
  expect((await newClient().rpc('check_promo', { p_code: code, p_subtotal: 1 })).error?.code).toBe('42501')
})

test('an admin page from before cannot wipe the rules of a voucher', async () => {
  expect(await save({ minTier: 'gold', perUserLimit: 1, perUserDays: 30, title: '  Quà  ' })).toBeNull()
  const row = () => sql(`select concat_ws('|', title, is_public, min_tier, per_user_limit, per_user_days, active) from public.promo_codes where code = '${code}'`)
  const before = row()
  expect(before).toBe('Quà|t|gold|1|30|t')
  for (const missing of [['title', 'isPublic', 'startsAt', 'minTier', 'perUserLimit', 'perUserDays'], ['perUserDays']]) {
    const old = Object.fromEntries(Object.entries({ ...newPromo, code }).filter(([key]) => !missing.includes(key)))
    expect((await admin.client.rpc('admin_save_promo', { p_promo: old })).error).toMatchObject({ code: 'BW001', message: expect.stringContaining('Tải lại trang') })
  }
  expect(row()).toBe(before)
  for (const bad of [{ minTier: 'kim-cuong' }, { perUserLimit: 0 }, { perUserDays: 0 }, { perUserDays: 366 }, { perUserLimit: null, perUserDays: 30 }, { title: 'x'.repeat(81) }, { isPublic: null }]) {
    expect((await save(bad))?.code, JSON.stringify(bad)).toBe('BW001')
  }
  expect(row()).toBe(before)
  expect((await admin.client.rpc('admin_promos')).data.find((item: Listed) => item.code === code)).toMatchObject({ title: 'Quà', isPublic: true, startsAt: null, minTier: 'gold', perUserLimit: 1, perUserDays: 30 })
})

test('taking the releases back leaves no voucher of a tier open to everyone, and the public one as it was', async () => {
  const { client } = await signUp()
  expect(await buyTier(client, 'platinum')).toBeNull()
  // Without their own begin and commit, so that everything here can be undone together.
  const back = (file: string) => readFileSync(`supabase/rollback/${file}.sql`, 'utf8').replace(/^begin;$/m, '').replace(/^commit;$/m, '')
  const active = `select 'on: ' || string_agg(concat(code, ' ', max_discount), ',' order by code) from public.promo_codes where active and code in ('BOOK10', 'NEWMEMBER', 'SILVER15', 'SILVER25', 'GOLD30', 'GOLD40', 'PLATINUM60')`
  const answers = sql(`begin; ${back('022_vouchers_again')}; ${active}; ${back('020_vouchers')}; ${active}; rollback`)
  expect(answers.split('\n').map((line) => line.trim()).filter((line) => line.startsWith('on: '))).toEqual([
    'on: BOOK10 50000,GOLD30 ,NEWMEMBER ,PLATINUM60 ,SILVER15 ',
    'on: BOOK10 50000,NEWMEMBER ',
  ].map((line) => line.trim()))
  expect((await listed(client, 'PLATINUM60'))?.refusal).toBeNull()
})
