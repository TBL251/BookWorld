import { expect, test, type Page } from '@playwright/test'
import { newEmail, readCode, sql } from '../tests/helpers.ts'
import { password, signUp } from './signUp.ts'

const pay = (page: Page) => page.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' })
const paidLines = (email: string) =>
  Number(sql(`select count(*) from public.membership_history h join auth.users u on u.id = h.user_id where u.email = '${email}' and h.payment_id is not null`))

test('a guest who wants a tier signs up and comes back to pay for it', async ({ page }) => {
  await page.goto('/membership')
  await page.getByRole('link', { name: 'Mua Gold, 59.000đ' }).click()
  await expect(page.getByText('Đăng nhập hoặc tạo tài khoản để mua gói Gold.')).toBeVisible()
  const email = newEmail()
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Mật khẩu/).fill(password)
  await page.getByLabel('Nhập lại mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click()
  await page.getByLabel('Mã 6 chữ số').fill(await readCode(email))
  await page.getByRole('button', { name: 'Xác nhận' }).click()

  await expect(page).toHaveURL('/membership/pay?goi=gold')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thanh toán gói Gold')
  await pay(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đã thanh toán 59.000đ cho gói Gold' })).toBeVisible()
  await expect(page.getByText(/mã giao dịch GT-/)).toBeVisible()
})

test('someone who forgot the password sets a new one before going back', async ({ page }) => {
  const email = await signUp(page)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  sql(`update auth.users set recovery_sent_at = now() - interval '1 hour', confirmation_sent_at = now() - interval '1 hour' where email = '${email}'`)
  const before = await readCode(email)
  await page.goto('/membership/pay?goi=silver')
  await page.getByRole('button', { name: 'Quên mật khẩu' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Gửi mã' }).click()
  await expect.poll(() => readCode(email)).not.toBe(before)
  await page.getByLabel('Mã 6 chữ số').fill(await readCode(email))
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  // Signed in by now, but not finished.
  await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  await expect(page).toHaveURL('/account')
  await page.getByLabel(/^Mật khẩu/).fill('mat-khau-moi-2')
  await page.getByLabel('Nhập lại mật khẩu').fill('mat-khau-moi-2')
  await page.getByRole('button', { name: 'Lưu mật khẩu' }).click()
  await expect(page).toHaveURL('/membership/pay?goi=silver')
})

test('a payment whose answer was lost is sent again and counts once', async ({ page }) => {
  const email = await signUp(page)
  await page.goto('/membership/pay?goi=gold')
  await page.route('**/rpc/buy_tier', async (route) => {
    await route.fetch()
    await route.abort()
  })
  await pay(page).click()
  await expect(page.getByRole('alert')).toContainText('Chưa kết nối được máy chủ')
  expect(paidLines(email)).toBe(1)
  await page.unroute('**/rpc/buy_tier')
  await pay(page).click()
  await expect(page.getByRole('status').filter({ hasText: 'cho gói Gold, dùng tới' })).toBeVisible()
  expect(paidLines(email)).toBe(1)
})

test('a slow account is not mistaken for a guest', async ({ page }) => {
  await signUp(page)
  await page.route('**/rpc/get_my_shop', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  // Being sent to sign in would end here again, so look at the way as well.
  const visited: string[] = []
  page.on('framenavigated', (frame) => visited.push(new URL(frame.url()).pathname))
  await page.goto('/membership/pay?goi=gold')
  await expect(page.getByText('Đang tải tài khoản…')).toBeVisible()
  await expect(pay(page)).toBeVisible()
  expect(new Set(visited)).toEqual(new Set(['/membership/pay']))
})
