import { expect, test, type Page } from '@playwright/test'
import { chooseAccount } from './chooseAccount'

const card = (page: Page, code: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: `Mã ${code}` })

test('a member picks a voucher with one press, and it is used up after the order', async ({ page }) => {
  await chooseAccount(page, 'Minh')
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.goto('/checkout')
  const total = page.locator('dd').last()
  await expect(total).toHaveText('80.100đ')
  await page.getByText('Chưa dùng được (3)').click()
  await expect(page.getByText('Mua thêm 111.000đ để dùng GOLD40.')).toBeVisible()
  for (const copies of ['2', '3']) {
    await page.goto('/store/so-do')
    await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
    await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText(copies)
  }
  await page.goto('/checkout')

  const gold = page.getByRole('button', { name: /^GOLD40/ })
  await gold.click()
  await expect(gold).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Đã áp dụng GOLD40.')).toBeVisible()
  await expect(total).toHaveText('200.300đ')
  // Another press takes it off again.
  await gold.click()
  await expect(total).toHaveText('240.300đ')
  await gold.click()
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Mã GOLD40')).toBeVisible()

  await page.goto('/vouchers')
  await expect(card(page, 'GOLD40')).toContainText('GOLD40 dùng được 1 lần mỗi 30 ngày. Bạn dùng lại được từ')
  await expect(card(page, 'PLATINUM60').getByRole('link', { name: 'Xem gói Platinum' })).toBeVisible()
  await expect(card(page, 'SILVER25').getByRole('button', { name: 'Chép mã SILVER25' })).toBeVisible()
})

test('on a phone the vouchers are one press away from the total', async ({ page }) => {
  await chooseAccount(page, 'Minh')
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.goto('/checkout')
  const heading = page.getByRole('heading', { name: 'Voucher của bạn' })
  await expect(heading).not.toBeInViewport()
  await page.getByLabel('Ghi chú').fill('Gọi trước')
  await page.getByRole('link', { name: 'Chọn voucher' }).click()
  await expect(heading).toBeInViewport()
  await expect(page.getByLabel('Ghi chú')).toHaveValue('Gọi trước')
})

test('a guest sees every voucher and is asked for an account to use one', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('contentinfo').getByRole('link', { name: 'Voucher' }).click()
  await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveCount(5)
  await card(page, 'BOOK10').getByRole('button', { name: 'Chọn tài khoản để dùng' }).click()
  await expect(page.getByText('Chọn một tài khoản để dùng voucher.')).toBeVisible()
  await page.getByRole('button', { name: /^Linh/ }).click()
  await expect(page).toHaveURL('/vouchers')

  await page.goto('/membership')
  const table = page.getByRole('region', { name: 'So sánh từng quyền lợi' })
  await expect(table.getByRole('row', { name: /^Voucher/ }).getByRole('cell')).toHaveText([
    '10%, tối đa 10.000đ',
    '10%, tối đa 10.000đ25.000đ cho đơn từ 50.000đ',
    '10%, tối đa 10.000đ25.000đ cho đơn từ 50.000đ40.000đ cho đơn từ 200.000đ',
    '10%, tối đa 10.000đ25.000đ cho đơn từ 50.000đ40.000đ cho đơn từ 200.000đ60.000đ cho đơn từ 200.000đ',
  ])
})

test('a code is copied, or read out when the browser refuses', async ({ page, context, browserName }) => {
  await chooseAccount(page, 'Linh')
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/vouchers')
  await page.getByRole('button', { name: 'Chép mã BOOK10' }).click()
  await expect(page.getByRole('main').getByRole('status')).toContainText('BOOK10')
  if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('BOOK10')
})
