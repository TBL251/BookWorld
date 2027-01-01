import { beforeAll, expect, test } from 'vitest'
import { newClient, sql } from './helpers'
import { guest, signUp, type Client } from './people'

const day = (offset: number) => new Date(Date.now() + 7 * 3_600_000 + offset * 86_400_000).toISOString().slice(0, 10)
const feed = async (client: Client, club = 'cham-lai', meeting = day(1)) => {
  const { data, error } = await client.rpc('club_feed', { p_club: club, p_meeting: meeting, p_samples: ['mau-thach-lam'] })
  expect(error).toBeNull()
  return data
}
const post = (client: Client, changes = {}) =>
  client.rpc('save_club_post', { p_club: 'cham-lai', p_name: 'An', p_title: 'Mười trang', p_body: 'Đọc chậm.', ...changes })
const comment = (client: Client, changes = {}) =>
  client.rpc('add_club_comment', { p_post: null, p_sample: 'mau-thach-lam', p_name: 'An', p_body: 'Đúng.', ...changes })
const report = (client: Client, id: string, kind = 'post') => client.rpc('report_club_item', { p_kind: kind, p_id: id })

let admin: Awaited<ReturnType<typeof signUp>>
beforeAll(async () => {
  sql('delete from public.club_posts; delete from public.club_comments; delete from public.club_attendees; delete from public.club_usage; delete from public.club_bans')
  admin = await signUp()
  sql(`insert into public.admin_users (user_id) values ('${admin.id}')`)
})

test('everyone reads, only accounts write, and nobody learns who wrote', async () => {
  const [writer, visitor] = await Promise.all([signUp(), guest()])
  expect((await post(visitor.client)).error?.message).toContain('Đăng nhập')
  expect((await post(newClient())).error?.code).toBe('42501')
  for (const bad of [{ p_title: ' ' }, { p_title: 'x'.repeat(121) }, { p_body: null }, { p_body: 'x'.repeat(2001) }, { p_name: ' ' }, { p_club: 'khac' }]) {
    expect((await post(writer.client, bad)).error?.code, JSON.stringify(bad)).toBe('BW001')
  }
  for (const name of ['BookWorld', 'Quản  Trị viên', 'ADMIN']) expect((await post(writer.client, { p_name: name })).error?.message).toContain('dành cho cửa hàng')

  const { data: id, error } = await post(writer.client, { p_body: ' <b>Chậm</b>\nhttps://example.com ' })
  expect(error).toBeNull()
  expect((await comment(writer.client, { p_post: id, p_sample: null })).error).toBeNull()
  expect((await comment(writer.client)).error).toBeNull()
  for (const bad of [{ p_body: ' ' }, { p_sample: 'khác' }, { p_sample: null }, { p_post: id }]) {
    expect((await comment(writer.client, bad)).error?.code, JSON.stringify(bad)).toBe('BW001')
  }
  const seen = await feed(newClient())
  expect(seen.posts).toMatchObject([{ id, name: 'An', text: '<b>Chậm</b>\nhttps://example.com', mine: false, comments: [{ text: 'Đúng.' }] }])
  expect(seen.samples['mau-thach-lam']).toHaveLength(1)
  expect(JSON.stringify(seen)).not.toContain(writer.id)
  expect(JSON.stringify(seen)).not.toContain(writer.email)
  expect((await feed(newClient(), 'tien-va-viec')).posts).toEqual([])
  expect((await feed(writer.client)).posts[0]).toMatchObject({ mine: true })
  for (const table of ['club_posts', 'club_comments', 'club_attendees', 'club_reports', 'club_usage', 'club_bans']) {
    expect((await writer.client.from(table).select()).error?.code, table).toBe('42501')
  }
})

test('writers change and delete only their own', async () => {
  const [writer, other] = await Promise.all([signUp(), signUp()])
  const { data: id } = await post(writer.client)
  expect((await other.client.rpc('edit_club_post', { p_id: id, p_title: 'x', p_body: 'x' })).error?.code).toBe('BW001')
  await other.client.rpc('delete_club_post', { p_id: id })
  expect((await writer.client.rpc('edit_club_post', { p_id: id, p_title: '', p_body: 'x' })).error?.code).toBe('BW001')
  expect((await writer.client.rpc('edit_club_post', { p_id: id, p_title: 'Sửa', p_body: 'Mới' })).error).toBeNull()
  await comment(other.client, { p_post: id, p_sample: null, p_body: 'Của người khác' })
  const mine = (await feed(writer.client)).posts.find((item: { id: string }) => item.id === id)
  expect(mine).toMatchObject({ title: 'Sửa', text: 'Mới', edited: true, comments: [{ mine: false }] })
  await writer.client.rpc('delete_club_comment', { p_id: mine.comments[0].id })
  expect(sql(`select count(*) from public.club_comments where post_id = '${id}'`)).toBe('1')
  await other.client.rpc('delete_my_account')
  expect(sql(`select count(*) from public.club_comments where post_id = '${id}'`)).toBe('0')
  await writer.client.rpc('delete_club_post', { p_id: id })
  expect(sql(`select count(*) from public.club_posts where id = '${id}'`)).toBe('0')
})

test('five posts a day, also when they are deleted or sent together', async () => {
  const { client, id } = await signUp()
  const answers = await Promise.all(Array.from({ length: 7 }, () => post(client)))
  expect(answers.filter(({ error }) => !error)).toHaveLength(5)
  for (const { data } of answers) if (data) await client.rpc('delete_club_post', { p_id: data })
  expect((await post(client)).error?.message).toContain('tối đa 5 bài')
  sql(`update public.club_usage set comments = 30 where user_id = '${id}'`)
  expect((await comment(client)).error?.message).toContain('30 bình luận')
  sql(`update public.club_usage set day = day - 1 where user_id = '${id}'`)
  expect((await post(client)).error).toBeNull()
})

test('three reports hide a post until an admin decides, and a ban stops the writer', async () => {
  const [writer, ...readers] = await Promise.all([signUp(), signUp(), signUp(), signUp(), signUp()])
  const { data: id } = await post(writer.client, { p_title: 'Quảng cáo' })
  const visible = async (client: Client) => (await feed(client)).posts.find((item: { id: string }) => item.id === id)
  expect((await report(writer.client, id)).error?.message).toContain('của bạn')
  expect((await report((await guest()).client, id)).error?.message).toContain('Đăng nhập')
  // One account counts once.
  for (let i = 0; i < 3; i++) await report(readers[0].client, id)
  await report(readers[1].client, id)
  expect(await visible(newClient())).toBeDefined()
  await report(readers[2].client, id)
  expect(await visible(newClient())).toBeUndefined()
  expect(await visible(writer.client)).toMatchObject({ hidden: true })
  expect((await comment(readers[0].client, { p_post: id, p_sample: null })).error?.message).toContain('không còn')

  for (const [name, args] of [
    ['admin_club_items', {}],
    ['admin_hide_club_item', { p_kind: 'post', p_id: id, p_hidden: false }],
    ['admin_ban_club_writer', { p_kind: 'post', p_id: id, p_banned: true }],
  ] as const) expect((await writer.client.rpc(name, args)).error?.message, name).toContain('quyền quản trị')
  const items = (await admin.client.rpc('admin_club_items')).data
  expect(items[0]).toMatchObject({ kind: 'post', id, reports: 3, waiting: true, hidden: true, banned: false })
  expect(JSON.stringify(items)).not.toContain(writer.id)

  await admin.client.rpc('admin_hide_club_item', { p_kind: 'post', p_id: id, p_hidden: false })
  await report(readers[3].client, id)
  expect(await visible(newClient())).toBeDefined()
  await admin.client.rpc('admin_hide_club_item', { p_kind: 'post', p_id: id, p_hidden: true })
  await writer.client.rpc('edit_club_post', { p_id: id, p_title: 'Vô hại', p_body: 'x' })
  expect(await visible(newClient())).toBeUndefined()

  expect((await admin.client.rpc('admin_ban_club_writer', { p_kind: 'post', p_id: id, p_banned: true })).error).toBeNull()
  expect((await post(writer.client)).error?.message).toContain('bị khóa')
  expect((await writer.client.rpc('edit_club_post', { p_id: id, p_title: 'x', p_body: 'x' })).error?.message).toContain('bị khóa')
  // Three reports hide a post, so someone banned has no say there either.
  const { data: other } = await post(readers[0].client)
  expect((await report(writer.client, other)).error?.message).toContain('bị khóa')
  expect((await feed(writer.client)).banned).toBe(true)
  await admin.client.rpc('admin_ban_club_writer', { p_kind: 'post', p_id: id, p_banned: false })
  expect((await post(writer.client)).error).toBeNull()
})

test('once an admin has kept something, it takes three people again to hide it', async () => {
  const [writer, ...readers] = await Promise.all([signUp(), signUp(), signUp(), signUp()])
  const { data: id } = await post(writer.client, { p_title: 'Được giữ' })
  const isHidden = (table: string, item: string) => sql(`select is_hidden from public.${table} where id = '${item}'`) === 't'
  for (const { client } of readers) await report(client, id)
  expect(isHidden('club_posts', id)).toBe(true)
  await admin.client.rpc('admin_hide_club_item', { p_kind: 'post', p_id: id, p_hidden: false })
  await writer.client.rpc('edit_club_post', { p_id: id, p_title: 'Được giữ', p_body: 'Đọc chậm!' })
  const item = (await admin.client.rpc('admin_club_items')).data.find((one: { id: string }) => one.id === id)
  expect(item).toMatchObject({ reports: 0, waiting: false })

  for (const [i, { client }] of readers.entries()) {
    expect((await report(client, id)).error).toBeNull()
    expect(isHidden('club_posts', id), `${i + 1} of three`).toBe(i === 2)
  }
  // Hidden by the admin: the reports stay, as the reason.
  await admin.client.rpc('admin_hide_club_item', { p_kind: 'post', p_id: id, p_hidden: true })
  expect(sql(`select count(*) from public.club_reports where post_id = '${id}'`)).toBe('3')

  await comment(writer.client, { p_body: 'Được giữ' })
  const said = sql(`select id from public.club_comments where user_id = '${writer.id}'`)
  await report(readers[0].client, said, 'comment')
  await admin.client.rpc('admin_hide_club_item', { p_kind: 'comment', p_id: said, p_hidden: false })
  expect(sql(`select count(*) from public.club_reports where comment_id = '${said}'`)).toBe('0')
})

test('a sign-up counts once and only for the coming week', async () => {
  const [one, two] = await Promise.all([signUp(), signUp()])
  const go = (client: Client, meeting: string, going = true) => client.rpc('set_club_attendance', { p_club: 'cham-lai', p_meeting: meeting, p_going: going })
  expect((await go((await guest()).client, day(1))).error?.code).toBe('BW001')
  for (const wrong of [day(-1), day(9)]) expect((await go(one.client, wrong)).error?.code).toBe('BW001')
  await go(one.client, day(1))
  expect((await go(one.client, day(1))).error).toBeNull()
  await go(two.client, day(1))
  expect(await feed(one.client)).toMatchObject({ attendees: 2, going: true })
  await go(one.client, day(1), false)
  expect(await feed(one.client)).toMatchObject({ attendees: 1, going: false })
  expect(await feed(newClient())).toMatchObject({ attendees: 1, going: false })
})
