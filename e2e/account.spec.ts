import { expect, test, type Page } from '@playwright/test'
import { buyTier, leaveTier } from './buyTier'
import { chooseAccount } from './chooseAccount'

const cartButton = (page: Page) => page.getByRole('button', { name: /^Giỏ hàng/ })

test('changing the tier reprices the cart, and the order lands in the account', async ({ page }) => {
  await chooseAccount(page, 'Linh')
  await page.goto('/store/quan-nho-co-lai')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.goto('/account')
  await expect(cartButton(page)).toContainText('1')

  await page.getByRole('link', { name: 'Xem và đổi gói' }).click()
  await buyTier(page, 'Gold')

  await page.getByRole('button', { name: /^Giỏ hàng/ }).click()
  await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toContainText('134.100đ')
  await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toContainText('Gói Platinum, 99.000đ cho 30 ngày, giảm thêm 7.450đ cho giỏ này.')
  await page.getByRole('dialog', { name: 'Giỏ hàng' }).getByRole('link', { name: 'Đặt hàng' }).click()
  await expect(page.getByLabel('Họ tên')).toHaveValue('Linh (mẫu)')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Mua với gói Gold, nhận 201 điểm.')).toBeVisible()
  const id = page.url().split('/').at(-1)!

  await leaveTier(page)
  await page.goto('/account')
  await page.getByRole('link', { name: id }).click()
  await expect(page.locator('dd').last()).toHaveText('134.100đ')
})

test('a tier is paid for once, can be renewed, and warns about days that are lost', async ({ page }) => {
  await chooseAccount(page, 'Minh')
  await page.goto('/membership/pay?goi=platinum')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thanh toán gói Platinum')
  await expect(page.getByText('Gói Gold còn 20 ngày sẽ kết thúc ngay, không bù trừ.')).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Đọc trọn ebook Truyện Kiều' })).toBeVisible()
  await expect(page.getByText('Mã này không quét được và không có tài khoản nào nhận tiền.')).toBeVisible()
  const payment = (await page.getByText(/^Nội dung: GT-/).textContent())!.slice('Nội dung: '.length)
  await page.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' }).dblclick()
  await expect(page.getByRole('status').filter({ hasText: 'Đã thanh toán 99.000đ cho gói Platinum, dùng tới' })).toBeVisible()
  await expect(page.getByText(payment)).toHaveCount(1)
  // Neither a reload nor the back button pays again.
  await page.reload()
  await expect(page.getByText(/mã giao dịch GT-/)).toHaveCount(1)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/Platinum/)

  await page.goto('/membership')
  await page.getByRole('link', { name: 'Gia hạn 30 ngày' }).click()
  await expect(page.getByText('Cộng thêm 30 ngày, dùng tới')).toBeVisible()
  await page.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' }).click()
  await expect(page.getByText('Gia hạn gói Platinum')).toBeVisible()
  await expect(page.getByText(/mã giao dịch GT-/)).toHaveCount(2)

  for (const wrong of ['free', 'kim-cuong', '']) {
    await page.goto(`/membership/pay?goi=${wrong}`)
    await expect(page).toHaveURL('/membership')
  }
})

test('the tiers are compared side by side, with the current one marked', async ({ page }) => {
  await chooseAccount(page, 'Minh')
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/membership')
  const table = page.getByRole('region', { name: 'So sánh từng quyền lợi' })
  await expect(table.getByRole('columnheader', { name: 'Gold Đang dùng' })).toBeVisible()
  await expect(table.getByRole('row', { name: /^Miễn phí giao, Hà Nội/ }).getByRole('cell')).toHaveText(['Đơn từ 300.000đ', 'Đơn từ 210.000đ', 'Đơn từ 120.000đ', 'Mọi đơn'])
  await expect(table.getByRole('row', { name: /^Ebook Truyện Kiều/ }).getByRole('cell')).toHaveText(['Đọc thử', 'Đọc thử', 'Đọc thử', 'Trọn cuốn'])
  // The table moves inside its frame, with the keyboard too; the page does not.
  await table.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => table.evaluate((frame) => frame.scrollLeft)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Mở menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Tài khoản Minh Gold' })).toBeVisible()
})

test('a guest who wants a tier chooses an account first and comes back', async ({ page }) => {
  await page.goto('/membership')
  await page.getByRole('link', { name: 'Mua Silver, 29.000đ' }).click()
  await expect(page.getByText('Chọn một tài khoản để mua gói Silver.')).toBeVisible()
  await page.getByRole('button', { name: /^Linh/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thanh toán gói Silver')
  await expect(page).toHaveURL('/membership/pay?goi=silver')
  // Only once: the account page is itself again.
  await page.goto('/account')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chào Linh')
})

test('a guest chooses an account before filling a cart, and comes back to the book', async ({ page }) => {
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(page.getByText('Chọn một tài khoản để thêm sách vào giỏ.')).toBeVisible()
  await expect(cartButton(page)).toContainText('0')
  // Opening the empty cart meanwhile does not change where to go back to.
  await cartButton(page).click()
  const cart = page.getByRole('dialog', { name: 'Giỏ hàng' })
  await expect(cart).toContainText('Chọn một tài khoản để thêm sách vào giỏ và đặt hàng.')
  await cart.getByRole('button', { name: 'Chọn tài khoản demo' }).click()
  await expect(cart).toBeHidden()
  await page.getByRole('button', { name: /^Linh/ }).click()
  await expect(page).toHaveURL('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(cart).toContainText('89.000đ')
  await expect(cartButton(page)).toContainText('1')
})

test('a cart filled before accounts were needed is announced and moves into the account', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() =>
    localStorage.setItem(
      'bookworld:shop:v2',
      JSON.stringify({ cart: [{ bookId: 'so-do', quantity: 2 }], orders: [], account: null, accountId: null, sold: {}, parked: {} }),
    ),
  )
  await page.goto('/checkout')
  await expect(page.getByRole('main')).toContainText('Giỏ cũ trên trình duyệt này còn 2 cuốn, sẽ tự chuyển vào tài khoản của bạn.')
  await expect(page.getByRole('button', { name: 'Xác nhận đơn minh họa' })).toHaveCount(0)
  await page.getByRole('main').getByRole('button', { name: 'Chọn tài khoản demo' }).click()
  await expect(page.getByText('Chọn một tài khoản để đặt hàng.')).toBeVisible()
  await page.getByRole('button', { name: /^Linh/ }).click()
  await expect(page).toHaveURL('/checkout')
  await expect(page.locator('dd').last()).toHaveText('178.000đ')
})

test('points reduce the total and leave the balance', async ({ page }) => {
  await chooseAccount(page, 'Minh')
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
  await chooseAccount(page, 'Minh')
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await chooseAccount(page, 'Linh')
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('0')
  await chooseAccount(page, 'Minh')
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('1')
  await page.getByRole('button', { name: 'Đăng xuất, về tư cách khách' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chọn tài khoản demo')
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('0')
})

test('an expired tier becomes free the next time the site opens', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-28T03:00:00Z') })
  await chooseAccount(page, 'An')
  await expect(page.getByRole('main').getByText('Silver', { exact: true })).toBeVisible()
  await page.clock.setSystemTime(new Date('2026-12-30T03:00:00Z'))
  await page.goto('/membership')
  await expect(page.getByText('Bạn đang dùng gói Free')).toBeVisible()
  await expect(page.getByText('Hết hạn, về gói Free')).toBeVisible()
})

test('a tier changed in another tab reprices the open checkout', async ({ page, context }) => {
  await chooseAccount(page, 'Minh')
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await page.goto('/checkout')
  await expect(page.locator('dd').last()).toHaveText('80.100đ')
  const other = await context.newPage()
  await leaveTier(other)
  await expect(page.locator('dd').last()).toHaveText('89.000đ')
})

test('the profile is checked, saved and used at checkout', async ({ page }) => {
  await chooseAccount(page, 'Linh')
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
