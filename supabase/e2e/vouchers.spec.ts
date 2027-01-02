import { expect, test, type Page } from '@playwright/test'
import { buyTier } from '../../e2e/buyTier.ts'
import { sql } from '../tests/helpers.ts'
import { addToCart } from './addToCart.ts'
import { signUp } from './signUp.ts'

const card = (page: Page, code: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: `Mã ${code}` })
const tableRow = (page: Page) => page.getByRole('region', { name: 'So sánh từng quyền lợi' }).getByRole('row', { name: /^Voucher/ })

test('a gold member picks the voucher of the tier, orders, and finds it used', async ({ page }) => {
  await signUp(page)
  await buyTier(page, 'Gold')
  await addToCart(page, 'noi-it-hon')
  await addToCart(page, 'noi-it-hon')
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await page.getByRole('button', { name: /^GOLD40/ }).click()
  // Two of 109.000đ, minus 10%, minus 40.000đ. Free delivery for this tier.
  await expect(page.locator('dd').last()).toHaveText('156.200đ')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Dự kiến nhận từ')).toBeVisible()
  await expect(page.getByText('Mã GOLD40')).toBeVisible()
  await page.goto('/vouchers')
  await expect(card(page, 'GOLD40')).toContainText('GOLD40 dùng được 1 lần mỗi 30 ngày. Bạn dùng lại được từ')
  await expect(card(page, 'SILVER25').getByRole('button', { name: 'Chép mã SILVER25' })).toBeVisible()
})

test('a guest is not asked to sign in for a code that nobody can use now', async ({ page }) => {
  const id = crypto.randomUUID().slice(0, 5).toUpperCase()
  sql(`insert into public.promo_codes (code, kind, value, is_public, usage_limit, used_count, starts_at) values
    ('HET${id}', 'percent', 5, true, 1, 1, null), ('SAU${id}', 'percent', 5, true, null, 0, now() + interval '1 day'), ('NGAY${id}', 'percent', 5, true, 2, 1, null)`)
  try {
    await page.goto('/vouchers')
    await expect(card(page, `HET${id}`)).toContainText('đã hết lượt dùng')
    await expect(card(page, `HET${id}`).getByRole('button')).toHaveCount(0)
    await expect(card(page, `SAU${id}`)).toContainText('dùng được từ')
    await expect(card(page, `SAU${id}`).getByRole('button')).toHaveCount(0)
    await expect(card(page, `NGAY${id}`).getByRole('button', { name: 'Đăng nhập để dùng' })).toBeVisible()
  } finally {
    sql(`delete from public.promo_codes where code like '%${id}'`)
  }
})

test('a voucher made by an admin is found by guests, until it is switched off', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' })).newPage()
  const code = `VOU${crypto.randomUUID().slice(0, 5).toUpperCase()}`
  const email = await signUp(page)
  sql(`insert into public.admin_users (user_id) select id from auth.users where email = '${email}'`)
  try {
    await page.goto('/admin?tab=ma')
    await page.getByLabel('Mã', { exact: true }).fill(code)
    await page.getByLabel('Tên khách sẽ thấy').fill('Tuần lễ Gold')
    await page.getByLabel('Phần trăm giảm').fill('15')
    await page.getByLabel('Dành cho').selectOption('Gói Gold trở lên')
    await page.getByLabel('Dùng lại được sau bao nhiêu ngày').fill('7')
    await page.getByLabel(/^Bắt đầu/).fill('2026-12-31T20:00')
    await page.getByLabel(/^Hết hạn/).fill('2026-12-31T20:00')
    await page.getByLabel('Hiện ở trang Voucher cho mọi người thấy').check()
    await page.getByRole('button', { name: 'Lưu mã' }).click()
    await expect(page.getByText('Ghi số lượt mỗi người, vì đã ghi số ngày dùng lại.')).toBeVisible()
    await page.getByLabel('Số lượt mỗi người').fill('2')
    await page.getByRole('button', { name: 'Lưu mã' }).click()
    await expect(page.getByText('Giờ hết hạn phải sau giờ bắt đầu.')).toBeVisible()
    await page.getByLabel(/^Bắt đầu/).fill('')
    await page.getByLabel(/^Hết hạn/).fill('2099-12-31T22:00')
    await page.getByRole('button', { name: 'Lưu mã' }).click()
    await expect(page.getByText(`Đã lưu mã ${code}.`)).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: code })).toContainText('Giảm 15%, gói Gold trở lên, mỗi người 2 lần trong 7 ngày, hết hạn 22:00 ngày 31 tháng 12, 2099')

    await visitor.goto('/vouchers')
    await expect(card(visitor, code)).toContainText('Tuần lễ Gold')
    await expect(card(visitor, code).getByRole('link', { name: 'Xem gói Gold' })).toBeVisible()
    await expect(card(visitor, 'BOOK10').getByRole('button', { name: 'Đăng nhập để dùng' })).toBeVisible()
    await visitor.goto('/membership')
    // Not one that comes back after thirty days, so the tier page does not promise it.
    await expect(tableRow(visitor)).toContainText('40.000đ cho đơn từ 200.000đ')
    await expect(tableRow(visitor)).not.toContainText('15%')

    await page.getByRole('button', { name: `Sửa mã ${code}` }).click()
    await expect(page.getByLabel('Mã', { exact: true })).toHaveValue(code)
    await expect(page.getByLabel(/^Hết hạn/)).toHaveValue('2099-12-31T22:00')
    const shown = page.getByLabel('Lọc mã')
    await shown.selectOption('Đang tắt')
    await expect(page.getByRole('button', { name: `Tắt mã ${code}` })).toHaveCount(0)
    await shown.selectOption('Đang chạy')
    await page.getByRole('button', { name: `Tắt mã ${code}` }).click()
    await expect(page.getByText(`Đã tắt mã ${code}.`)).toBeVisible()
    await expect(page.getByRole('button', { name: `Bật mã ${code}` })).toHaveCount(0)
    await shown.selectOption('Đang tắt')
    await expect(page.getByRole('button', { name: `Bật mã ${code}` })).toBeVisible()
    await visitor.goto('/vouchers')
    await expect(card(visitor, 'GOLD40')).toBeVisible()
    await expect(card(visitor, code)).toHaveCount(0)
  } finally {
    sql(`delete from public.promo_codes where code = '${code}'`)
  }
})
