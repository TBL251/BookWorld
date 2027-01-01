import { expect, test, type Route } from '@playwright/test'
import { sql } from '../tests/helpers.ts'
import { signUp } from './signUp.ts'

// Both tests empty the clubs first.
test.describe.configure({ mode: 'serial' })
const clear = () => sql('delete from public.club_posts; delete from public.club_comments; delete from public.club_attendees')
/** So that a second click comes before the answer. */
const slowly = async (route: Route) => {
  await new Promise((resolve) => setTimeout(resolve, 400))
  await route.continue()
}
test.beforeEach(clear)
test.afterAll(clear)

test('a post is seen by everyone, answered, reported, and moderated', async ({ page, browser }) => {
  const other = async () => (await browser.newContext({ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' })).newPage()
  const [reader, visitor] = [await other(), await other()]
  const email = await signUp(page)
  const user = (address: string) => `(select id from auth.users where email = '${address}')`
  sql(`update public.profiles set name = 'Nguyễn Thị Hoa' where id = ${user(email)}`)

  await page.goto('/club?nhom=cham-lai')
  await expect(page.getByLabel('Tên hiển thị (mọi người thấy)')).toHaveValue('Hoa')
  await page.getByLabel('Tiêu đề').fill('Mười trang <b>mỗi tối</b>')
  await page.getByLabel('Nội dung').fill('Dòng một\nhttps://example.com')
  await page.getByRole('button', { name: 'Đăng bài' }).click()
  await expect(page.getByText('Đã đăng bài viết.')).toBeVisible()
  const post = (tab: typeof page) => tab.getByRole('article', { name: 'Mười trang <b>mỗi tối</b>' })
  await expect(post(page)).toContainText('Bạn viết ngày')
  await expect(post(page)).toBeFocused()

  await visitor.goto('/club?nhom=cham-lai')
  await expect(post(visitor)).toContainText('Hoa, ngày')
  await expect(post(visitor).getByRole('link')).toHaveCount(0)
  await expect(visitor.getByRole('button', { name: /^(Bình luận|Báo cáo|Xóa|Sửa) / })).toHaveCount(0)

  const readerEmail = await signUp(reader)
  await reader.goto('/club?nhom=cham-lai')
  await post(reader).getByRole('button', { name: /^Bình luận/ }).click()
  await post(reader).getByLabel('Tên hiển thị (mọi người thấy)').fill('Admin')
  await post(reader).getByLabel('Bình luận của bạn').fill('Tôi cũng vậy')
  await post(reader).getByRole('button', { name: 'Gửi bình luận' }).click()
  await expect(post(reader).getByText('Tên này dành cho cửa hàng.')).toBeVisible()
  await post(reader).getByLabel('Tên hiển thị (mọi người thấy)').fill('Bình')
  await reader.route('**/rpc/add_club_comment', slowly)
  await post(reader).getByRole('button', { name: 'Gửi bình luận' }).dblclick()
  await expect(post(reader)).toContainText('Tôi cũng vậy')
  expect(sql('select count(*) from public.club_comments')).toBe('1')
  await reader.getByRole('button', { name: 'Đăng ký tham gia' }).click()
  await expect(reader.getByText('1 người đăng ký')).toBeVisible()
  await post(reader).getByRole('button', { name: /^Báo cáo bài/ }).click()
  await expect(post(reader).getByText('Đã báo cáo bài này.')).toBeVisible()

  await page.reload()
  await expect(post(page)).toContainText('Tôi cũng vậy')
  await expect(page.getByText('1 người đăng ký')).toBeVisible()
  await post(page).getByRole('button', { name: /^Sửa bài/ }).click()
  await post(page).getByLabel('Nội dung').fill('Đã đổi ý')
  await post(page).getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(post(page)).toContainText('Đã đổi ý')
  await expect(post(page)).toContainText('đã sửa')

  sql(`insert into public.admin_users (user_id) values (${user(readerEmail)})`)
  await reader.goto('/admin?tab=cau-lac-bo')
  await expect(reader.getByText('1 nội dung bị báo cáo đang chờ bạn xem.')).toBeVisible()
  await reader.getByRole('button', { name: 'Ẩn bài “Mười trang <b>mỗi tối</b>”' }).click()
  await expect(reader.getByText('Không có báo cáo nào đang chờ.')).toBeVisible()
  await reader.getByRole('button', { name: 'Khóa người viết bài “Mười trang <b>mỗi tối</b>”' }).click()
  await expect(reader.getByText('Đã khóa quyền viết của Hoa.')).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByRole('article', { name: 'Thạch Lam hợp với buổi tối' })).toBeVisible()
  await expect(visitor.getByText('Chưa ai đăng ký').or(visitor.getByText('1 người đăng ký'))).toBeVisible()
  await expect(post(visitor)).toHaveCount(0)
  await page.reload()
  await expect(post(page)).toContainText('Bài này đang bị ẩn')
  await expect(page.getByText('Tài khoản này đang bị khóa quyền viết')).toBeVisible()
  await post(page).getByRole('button', { name: /^Xóa bài/ }).click()
  await page.getByRole('button', { name: 'Xóa bài viết' }).click()
  await expect(post(page)).toHaveCount(0)
})

test('notes from before stay private until their writer publishes them, and go with the account', async ({ page }) => {
  await signUp(page)
  await page.evaluate(() => {
    const at = '2026-12-01T10:00:00.000Z'
    const id = (Object.values(JSON.parse(localStorage.getItem('sb-localhost-auth-token')!)) as { id?: string }[]).find((value) => value?.id)!.id!
    const note = (key: string, title: string) => ({ id: key, clubId: 'van-hoc-viet', title, text: 'Chỉ ở máy này', at })
    localStorage.setItem('bookworld:club:v1', JSON.stringify({ [id]: { posts: [note('a', 'Bài cũ một'), note('b', 'Bài cũ hai')], comments: [], events: [] } }))
  })
  const stored = () => page.evaluate(() => localStorage.getItem('bookworld:club:v1'))
  await page.goto('/club')
  await expect(page.getByRole('heading', { name: 'Còn trong trình duyệt này' })).toBeVisible()
  expect(sql('select count(*) from public.club_posts')).toBe('0')
  await page.getByLabel('Tên hiển thị (mọi người thấy)').first().fill('An')
  await page.route('**/rpc/save_club_post', slowly)
  await page.getByRole('button', { name: 'Đăng lên câu lạc bộ: Bài cũ một' }).dblclick()
  await expect(page.getByRole('article', { name: 'Bài cũ một' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Đăng lên câu lạc bộ: Bài cũ một' })).toHaveCount(0)
  expect(sql('select string_agg(title, \',\') from public.club_posts')).toBe('Bài cũ một')
  expect(await stored()).toContain('Bài cũ hai')

  await page.goto('/account')
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  await page.getByLabel('Gõ XOA để xác nhận').fill('XOA')
  await page.getByRole('button', { name: 'Xóa vĩnh viễn' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await expect.poll(stored).not.toContain('Bài cũ hai')
  expect(sql('select count(*) from public.club_posts')).toBe('0')
})
