import { expect, test, type Page } from '@playwright/test'

const choose = async (page: Page, name: string) => {
  await page.goto('/account')
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Chào ${name}`)
}

test('changing the tier reprices the cart, and the order lands in the account', async ({ page }) => {
  await page.goto('/store/quan-nho-co-lai')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.keyboard.press('Escape')
  await choose(page, 'Linh')
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('1')

  await page.getByRole('link', { name: 'Xem và đổi gói' }).click()
  await page.getByRole('button', { name: 'Chọn Gold' }).click()
  await expect(page.getByRole('dialog')).toContainText('bạn không phải trả tiền')
  await page.getByRole('button', { name: 'Đổi sang Gold' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đã đổi sang gói Gold.' })).toBeVisible()

  await page.getByRole('button', { name: /^Giỏ hàng/ }).click()
  await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toContainText('134.100đ')
  await page.getByRole('dialog', { name: 'Giỏ hàng' }).getByRole('link', { name: 'Đặt hàng' }).click()
  await expect(page.getByLabel('Họ tên')).toHaveValue('Linh (mẫu)')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Mua với gói Gold, nhận 201 điểm.')).toBeVisible()
  const id = page.url().split('/').at(-1)!

  await page.goto('/membership')
  await page.getByRole('button', { name: 'Chọn Free' }).click()
  await page.getByRole('button', { name: 'Đổi sang Free' }).click()
  await page.goto('/account')
  await page.getByRole('link', { name: id }).click()
  await expect(page.locator('dd').last()).toHaveText('134.100đ')
})

test('points reduce the total and leave the balance', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.goto('/checkout')
  await page.getByLabel('Đổi 1.600 điểm để giảm 16.000đ').check()
  await expect(page.locator('dd').last()).toHaveText('64.100đ')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page).toHaveURL(/\/order\//)
  await page.goto('/account')
  await expect(page.getByText('896', { exact: true })).toBeVisible()
})

test('accounts do not see each other, and signing out returns to the guest', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await choose(page, 'Linh')
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('0')
  await choose(page, 'Minh')
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('1')
  await page.getByRole('button', { name: 'Đăng xuất, về tư cách khách' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chọn tài khoản demo')
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('0')
})

test('an expired tier becomes free the next time the site opens', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-28T03:00:00Z') })
  await choose(page, 'An')
  await expect(page.getByText('Silver', { exact: true })).toBeVisible()
  await page.clock.setSystemTime(new Date('2026-12-30T03:00:00Z'))
  await page.goto('/membership')
  await expect(page.getByText('Bạn đang dùng gói Free')).toBeVisible()
  await expect(page.getByText('Hết hạn, về gói Free')).toBeVisible()
})

test('a tier changed in another tab reprices the open checkout', async ({ page, context }) => {
  await choose(page, 'Minh')
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.goto('/checkout')
  await expect(page.locator('dd').last()).toHaveText('80.100đ')
  const other = await context.newPage()
  await other.goto('/membership')
  await other.getByRole('button', { name: 'Chọn Free' }).click()
  await other.getByRole('button', { name: 'Đổi sang Free' }).click()
  await expect(page.locator('dd').last()).toHaveText('89.000đ')
})

test('the profile is checked, saved and used at checkout', async ({ page }) => {
  await choose(page, 'Linh')
  await page.getByLabel('Số điện thoại').fill('12')
  await page.getByRole('button', { name: 'Lưu thông tin' }).click()
  await expect(page.getByLabel('Số điện thoại')).toBeFocused()
  await page.getByLabel('Số điện thoại').fill('0911 111 111')
  await page.getByRole('button', { name: 'Lưu thông tin' }).click()
  await expect(page.getByText('Đã lưu.')).toBeVisible()
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.goto('/checkout')
  await expect(page.getByLabel('Số điện thoại')).toHaveValue('0911 111 111')
})

test('orders saved by release 1 still open', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem(
      'bookworld:shop:v1',
      JSON.stringify({
        cart: [{ bookId: 'so-do', quantity: 1 }],
        sold: { 'chi-pheo': 1 },
        orders: [
          {
            id: 'BW-CU',
            createdAt: '2026-12-28T03:00:00.000Z',
            lines: [{ bookId: 'chi-pheo', title: 'Chí Phèo', unitPrice: 65000, quantity: 1 }],
            recipient: { name: 'An', phone: '0900000000', address: 'Hà Nội', note: '' },
            code: '',
            subtotal: 65000,
            memberDiscount: 0,
            codeDiscount: 0,
            total: 65000,
          },
        ],
      }),
    )
  })
  await page.goto('/order/BW-CU')
  await expect(page.locator('dd').last()).toHaveText('65.000đ')
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('1')
})
