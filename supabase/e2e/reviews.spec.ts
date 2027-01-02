import { expect, test } from '@playwright/test'
import { sql } from '../tests/helpers.ts'
import { signUp } from './signUp.ts'

test('a reader reviews a delivered book, an admin hides it, and emails can be turned off', async ({ page, browser }) => {
  sql("delete from public.reviews where book_id = 'giong-to'")
  const email = await signUp(page)
  const user = `(select id from auth.users where email = '${email}')`
  const visitor = await (await browser.newContext({ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' })).newPage()
  await visitor.goto('/store/giong-to')
  await expect(visitor.getByText('Chưa có đánh giá nào.')).toBeVisible()
  await expect(visitor.getByRole('button', { name: 'Viết đánh giá' })).toHaveCount(0)

  sql(`update public.profiles set name = 'Nguyễn Thị Hoa' where id = ${user};
    insert into public.orders (id, user_id, subtotal, member_discount, code_discount, points_used, points_discount, total, points_earned, code, recipient, status, payment_status, paid_at, province_id)
      values ('BW-' || upper(substr(md5('${email}'), 1, 8)), ${user}, 99000, 0, 0, 0, 0, 99000, 99, '', '{}', 'delivered', 'paid', now(), 'ha-noi');
    insert into public.order_items select id, 'giong-to', 'Giông tố', 99000, 1 from public.orders where user_id = ${user}`)
  await page.goto('/store/giong-to')
  await page.getByRole('button', { name: 'Viết đánh giá' }).click()
  await expect(page.getByLabel('Tên hiển thị (mọi người thấy)')).toHaveValue('Hoa')
  await page.getByRole('button', { name: 'Lưu đánh giá' }).click()
  await expect(page.getByText('Chọn số sao.')).toBeVisible()
  await page.getByRole('radio', { name: '1 sao' }).focus()
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight')
  await page.getByLabel('Nhận xét (không bắt buộc)').fill('Đọc một mạch.\n<b>Đáng tiền</b>')
  await page.getByRole('button', { name: 'Lưu đánh giá' }).click()
  await expect(page.getByText('Đã lưu đánh giá.')).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByText('4 trên 5, 1 đánh giá')).toBeVisible()
  await expect(visitor.getByText('<b>Đáng tiền</b>')).toBeVisible()

  sql(`insert into public.admin_users (user_id) values (${user})`)
  await page.goto('/admin?tab=danh-gia')
  await page.getByRole('button', { name: 'Ẩn đánh giá của Hoa về Giông tố' }).click()
  await expect(page.getByText('Đã ẩn đánh giá của Hoa.')).toBeVisible()
  const again = page.getByRole('button', { name: 'Hiện lại đánh giá của Hoa về Giông tố' })
  await page.getByLabel('Số sao').selectOption('1 sao')
  await expect(again).toHaveCount(0)
  await page.getByLabel('Số sao').selectOption('4 sao')
  await page.getByLabel('Trạng thái').selectOption('Đang hiện')
  await expect(again).toHaveCount(0)
  await page.getByLabel('Trạng thái').selectOption('Đang ẩn')
  await expect(again).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByText('Chưa có đánh giá nào.')).toBeVisible()
  await page.goto('/store/giong-to')
  await expect(page.getByText('Đánh giá của bạn đang bị cửa hàng ẩn')).toBeVisible()
  await page.getByRole('button', { name: 'Xóa đánh giá' }).click()
  await expect(page.getByText('Đã xóa đánh giá.')).toBeVisible()

  await page.goto('/account')
  const wanted = page.getByLabel(/^Gửi email khi đơn/)
  await expect(wanted).toBeChecked()
  await wanted.uncheck()
  await expect.poll(() => sql(`select order_emails from public.profiles where id = ${user}`)).toBe('f')
  await page.reload()
  await expect(wanted).not.toBeChecked()
})
