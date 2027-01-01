import { beforeAll, expect, test } from 'vitest'
// @ts-expect-error The mailer is plain JavaScript, run by Node in its own container.
import { createMailer } from '../../mailer/mailer.mjs'
// @ts-expect-error As above.
import { compose } from '../../mailer/messages.mjs'
import { env, newClient, sql } from './helpers'
import { order, signUp, type Client } from './people'

let admin: Awaited<ReturnType<typeof signUp>>
let token: string
const mailer = (changes = {}) =>
  createMailer({
    SUPABASE_URL: env.VITE_SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: env.VITE_SUPABASE_PUBLISHABLE_KEY,
    MAILER_TOKEN: token,
    SITE_URL: 'https://example.test',
    SMTP_HOST: 'localhost',
    SMTP_PORT: '14325',
    MAIL_FROM: 'BookWorld <shop@example.com>',
    ...changes,
  })
const inbox = async (email: string) => {
  const answer = await fetch(`http://localhost:14324/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
  const { messages } = (await answer.json()) as { messages: { ID: string; Subject: string }[] }
  return messages.filter(({ Subject }) => Subject.includes('BW-')).reverse()
}
const read = async (id: string) => (await (await fetch(`http://localhost:14324/api/v1/message/${id}`)).json()) as { Text: string; HTML: string }
const move = (id: string, from: string, to: string, note = '') =>
  admin.client.rpc('admin_set_order_status', { p_order_id: id, p_from: from, p_to: to, p_note: note })
const place = async (client: Client, options = {}) => (await order(client, 89_000, options)).data as { id: string }

beforeAll(async () => {
  sql('delete from public.admin_users; delete from public.email_outbox; update public.books set sold = 0')
  admin = await signUp()
  sql(`insert into public.admin_users (user_id) values ('${admin.id}')`)
  token = sql('select private.new_mailer_token()')
})

test('one order brings one email per step, and one to the admin', async () => {
  const { client, email } = await signUp()
  const { id } = await place(client, { p_payment_method: 'qr' })
  await client.rpc('confirm_qr_demo', { p_order_id: id })
  // Two mailers at once share the work instead of sending twice.
  const [a, b] = await Promise.all([mailer().runOnce(), mailer().runOnce()])
  expect(a.sent + b.sent).toBe(2)
  await move(id, 'pending', 'confirmed')
  await move(id, 'confirmed', 'shipping')
  await admin.client.rpc('admin_add_tracking', { p_order_id: id, p_step: 'arrived' })
  await move(id, 'shipping', 'delivered', 'Cảm ơn <b>bạn</b>')
  expect(await mailer().runOnce()).toEqual({ sent: 2, failed: 0 })
  expect(await mailer().runOnce()).toEqual({ sent: 0, failed: 0 })

  const mine = await inbox(email)
  expect(mine.map(({ Subject }) => Subject)).toEqual([`Đã nhận đơn ${id}`, `Đơn ${id} đang trên đường`, `Đơn ${id} đã giao`])
  const last = await read(mine[2].ID)
  expect(last.Text).toContain('Số đỏ × 1: 89.000đ')
  expect(last.Text).toContain(`https://example.test/order/${id}`)
  expect(last.Text).toContain('không giao hàng, không thu tiền')
  expect(last.HTML).toContain('Cảm ơn &lt;b&gt;bạn&lt;/b&gt;')
  expect(last.Text).toContain('Giao hàng: 15.000đ')
  expect((await inbox(admin.email)).map(({ Subject }) => Subject)).toEqual([`Đơn mới ${id}, 104.000đ`])
})

test('the lines of an email add up to its total', () => {
  const line = { bookId: 'x', title: 'X', quantity: 2, unitPrice: 50_000 }
  const order = { id: 'BW-1', lines: [line], events: [], total: 100_000, memberDiscount: 5_000, codeDiscount: 9_500, pointsDiscount: 500, shippingFee: 15_000 }
  const { text } = compose({ kind: 'cancelled', order }, 'https://example.test')
  const lines = [...text.matchAll(/^- .*: (−?)([\d.]+)đ$/gm)].map(([, minus, digits]) => Number(digits.replaceAll('.', '')) * (minus ? -1 : 1))
  expect(lines).toEqual([100_000, -15_000, 15_000])
  expect(lines.reduce((sum, value) => sum + value)).toBe(order.total)
})

test('people who said no, and deleted accounts get nothing', async () => {
  const { client, email, id } = await signUp()
  expect((await client.from('profiles').update({ order_emails: false }).eq('id', id)).error).toBeNull()
  expect((await client.rpc('get_my_shop')).data.account.orderEmails).toBe(false)
  await place(client)
  const leaving = await signUp()
  await place(leaving.client)
  await leaving.client.rpc('delete_my_account')
  // Two orders, so two emails, both to the admin.
  expect(await mailer().runOnce()).toEqual({ sent: 2, failed: 0 })
  expect(await inbox(email)).toEqual([])
  expect(await inbox(leaving.email)).toEqual([])
})

test('emails to people who said no meanwhile are not tried, and hold nobody up', async () => {
  sql('delete from public.email_outbox; delete from public.admin_users')
  const [changed, other] = await Promise.all([signUp(), signUp()])
  // As many as are taken at once. There are not that many copies, so each order finds the shelf full again.
  for (const client of [...Array(10).fill(changed.client), other.client]) {
    sql('update public.books set sold = 0')
    await place(client)
  }
  expect(sql('select count(*) from public.email_outbox')).toBe('11')
  sql(`update public.profiles set order_emails = false where id = '${changed.id}'; insert into public.admin_users (user_id) values ('${admin.id}')`)
  const { data } = await newClient().rpc('claim_emails', { p_token: token })
  expect(data.map(({ to }: { to: string }) => to)).toEqual([other.email])
  expect(sql(`select max(attempts) from public.email_outbox where user_id = '${changed.id}'`)).toBe('0')
  sql('delete from public.email_outbox')
})

test('a mail server that is down loses nothing and never blocks an order', async () => {
  const { client, email } = await signUp()
  await place(client)
  expect(await mailer({ SMTP_PORT: '1' }).runOnce()).toEqual({ sent: 0, failed: 2 })
  // Not again at once.
  expect(await mailer().runOnce()).toEqual({ sent: 0, failed: 0 })
  sql('update public.email_outbox set locked_until = null')
  expect(await mailer().runOnce()).toEqual({ sent: 2, failed: 0 })
  expect(await inbox(email)).toHaveLength(1)

  await place(client)
  sql("update public.email_outbox set created_at = now() - interval '25 hours' where sent_at is null")
  expect(await mailer().runOnce()).toEqual({ sent: 0, failed: 0 })
  await place(client)
  sql('update public.email_outbox set attempts = 5 where sent_at is null')
  expect(await mailer().runOnce()).toEqual({ sent: 0, failed: 0 })
})

test('the outbox opens only with the current token', async () => {
  const anyone = newClient()
  for (const wrong of ['', 'x', null]) {
    expect((await anyone.rpc('claim_emails', { p_token: wrong })).error?.code).toBe('BW001')
    expect((await anyone.rpc('finish_email', { p_token: wrong, p_id: 1 })).error?.code).toBe('BW001')
  }
  const { client } = await signUp()
  expect((await client.from('email_outbox').select()).error?.code).toBe('42501')
  expect((await client.rpc('claim_emails', { p_token: token })).error?.code).toBe('42501')
  const old = token
  token = sql('select private.new_mailer_token()')
  expect((await anyone.rpc('claim_emails', { p_token: old })).error?.code).toBe('BW001')
  expect((await anyone.rpc('claim_emails', { p_token: token })).error).toBeNull()
  expect(sql('select count(*) from private.mailer_token')).toBe('1')
})
