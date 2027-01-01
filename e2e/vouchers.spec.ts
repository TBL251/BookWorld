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

test('the button of a code says that it is copied, or the card that the browser refuses', async ({ page, context, browserName }) => {
  await chooseAccount(page, 'Linh')
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/vouchers')
  // The others ask for a permission that a test cannot give.
  if (browserName !== 'chromium') await page.evaluate(() => void (navigator.clipboard.writeText = () => Promise.resolve()))
  const button = card(page, 'BOOK10').getByRole('button')
  await button.click()
  await expect(button).toHaveText('Đã chép')
  await expect(card(page, 'BOOK10').getByRole('status')).toContainText('Đã chép mã BOOK10.')
  if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('BOOK10')
  await expect(button).toHaveText('Chép mã')

  await page.evaluate(() => void (navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))))
  await button.click()
  await expect(card(page, 'BOOK10').getByText('Trình duyệt không cho chép. Gõ mã BOOK10 khi đặt hàng.')).toBeInViewport()
  await expect(button).toHaveText('Chép mã')
})

test('the cart says what the vouchers take off, and leads to them', async ({ page }) => {
  const cart = page.getByRole('dialog', { name: 'Giỏ hàng' })
  const vouchers = cart.getByRole('link', { name: /voucher dùng được/ })
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  // A code needs an account.
  await expect(cart.getByRole('link', { name: 'Đặt hàng' })).toBeVisible()
  await expect(vouchers).toHaveCount(0)

  await chooseAccount(page, 'Minh')
  await page.setViewportSize({ width: 390, height: 700 })
  await page.getByRole('button', { name: /^Giỏ hàng/ }).click()
  await expect(vouchers).toHaveText('Có 2 voucher dùng được, giảm tới 25.000đ')
  await vouchers.click()
  await expect(page).toHaveURL('/checkout#voucher')
  await expect(page.getByRole('heading', { name: 'Voucher của bạn' })).toBeInViewport()
  // From the page itself as well, after scrolling away.
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.getByRole('button', { name: /^Giỏ hàng/ }).click()
  await vouchers.click()
  await expect(cart).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Voucher của bạn' })).toBeInViewport()
})
