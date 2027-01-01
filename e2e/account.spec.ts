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
  await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toContainText('Gói Platinum, 89.000đ cho 30 ngày, giảm thêm 7.450đ cho giỏ này.')
  await page.getByRole('dialog', { name: 'Giỏ hàng' }).getByRole('link', { name: 'Đặt hàng' }).click()
  await expect(page.getByLabel('Họ tên')).toHaveValue('Linh (mẫu)')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Mua với gói Gold, nhận 402 điểm.')).toBeVisible()
  const id = page.url().split('/').at(-1)!

  await leaveTier(page)
  await page.goto('/account')
  await page.getByRole('link', { name: id }).click()
  await expect(page.locator('dd').last()).toHaveText('134.100đ')
})

test('the way up costs the difference, is paid for once and can be renewed, and there is no way down meanwhile', async ({ page }) => {
  await chooseAccount(page, 'Minh')
  await page.goto('/membership/pay?goi=platinum')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thanh toán gói Platinum')
  await expect(page.getByText('Gói Platinum 89.000đ, trừ 26.000đ chưa dùng của gói Gold, còn 63.000đ.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Chuyển khoản 63.000đ' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: 'Đọc trọn mọi ebook, gồm sách mới' })).toBeVisible()
  await expect(page.getByText('Mã này không quét được và không có tài khoản nào nhận tiền.')).toBeVisible()
  const payment = (await page.getByText(/^Nội dung: GT-/).textContent())!.slice('Nội dung: '.length)
  await page.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' }).dblclick()
  await expect(page.getByRole('status').filter({ hasText: 'Đã thanh toán 63.000đ cho gói Platinum, dùng tới' })).toBeVisible()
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

  await page.goto('/membership/pay?goi=gold')
  await expect(page.getByText(/^Gói Platinum của bạn có nhiều quyền lợi hơn và còn tới .+ Gói Gold mua được sau ngày đó\.$/)).toBeVisible()
  await expect(page.getByRole('button', { name: /^Xác nhận/ })).toHaveCount(0)

  for (const wrong of ['free', 'kim-cuong', '']) {
    await page.goto(`/membership/pay?goi=${wrong}`)
    await expect(page).toHaveURL('/membership')
  }
})

test('months paid ahead cover a higher tier, which then costs nothing', async ({ page }) => {
  await chooseAccount(page, 'An')
  await page.goto('/membership')
  for (let paid = 1; paid <= 3; paid++) {
    await page.getByRole('link', { name: 'Gia hạn 30 ngày' }).click()
    await page.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' }).click()
    await expect(page.getByText(/mã giao dịch GT-/)).toHaveCount(paid)
  }
  // Ninety-one days of 15.000đ are worth 45.000đ: a month of gold and four days more.
  await page.getByRole('link', { name: 'Lên Gold, không trả thêm' }).click()
  await expect(page.getByText('Gói Silver còn 45.000đ chưa dùng, đủ cho gói Gold 39.000đ. Phần dư đã đổi thành thêm ngày.')).toBeVisible()
  await expect(page.getByRole('img', { name: 'Mã QR minh họa, không quét được' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Xác nhận đổi gói' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đã nâng lên gói Gold bằng phần chưa dùng của gói cũ, dùng tới' })).toBeVisible()
})

test('the tiers are compared side by side, with the current one marked', async ({ page }) => {
  await chooseAccount(page, 'Minh')
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto('/membership')
  const table = page.getByRole('region', { name: 'So sánh từng quyền lợi' })
  await expect(table.getByRole('columnheader', { name: 'Gold Đang dùng' })).toBeVisible()
  await expect(table.getByRole('row', { name: /^Miễn phí giao, Hà Nội/ }).getByRole('cell')).toHaveText(['Đơn từ 300.000đ', 'Đơn từ 210.000đ', 'Đơn từ 120.000đ', 'Mọi đơn'])
  await expect(table.getByRole('row', { name: /^Ebook đọc trọn/ }).getByRole('cell')).toHaveText(['1 cuốn', '2 cuốn', '3 cuốn', 'Tất cả, gồm sách mới'])
  await expect(table.getByRole('row', { name: /^Trợ lý tìm sách/ }).getByRole('cell')).toHaveText(Array(4).fill('Không giới hạn'))
  // The table moves inside its frame, with the keyboard too; the page does not.
  await table.focus()
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => table.evaluate((frame) => frame.scrollLeft)).toBeGreaterThan(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Mở menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Tài khoản Minh Gold' })).toBeVisible()
})

test('the page works out which tier pays for the way someone buys', async ({ page }) => {
  const tier = (name: string) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) })
  await page.goto('/membership')
  await expect(tier('Gold')).toContainText('BookWorld gợi ý')
  const [count, orders] = [page.getByLabel('Mỗi tháng mua'), page.getByLabel('Chia thành')]
  await expect(orders.getByRole('option')).toHaveCount(1)
  await count.selectOption('6 cuốn')
  await orders.selectOption('3 đơn')
  const answer = page.getByRole('status').filter({ hasText: 'Hợp với bạn nhất' })
  await expect(answer).toContainText('gói Platinum')
  await expect(answer).toContainText('Tính theo giá sách trung bình 115.000đ, chưa gồm phí giao; tính cho tháng đầu, đã kể mã NEWMEMBER')
  await expect(tier('Platinum')).toContainText('Hợp với bạn nhất')
  await expect(tier('Gold')).not.toContainText('BookWorld gợi ý')
  await expect(tier('Silver')).toContainText(/Tiết kiệm khoảng [\d.]+đ mỗi tháng, thêm \d+ điểm/)
  // One book cannot be split into three orders.
  await count.selectOption('1 cuốn')
  await expect(orders).toHaveValue('1')
  await expect(tier('Silver')).toContainText('Hợp với bạn nhất')
  await expect(tier('Platinum')).toContainText('Chưa lợi bằng gói Free')
  await count.selectOption('Chọn số cuốn')
  await expect(tier('Gold')).toContainText('BookWorld gợi ý')

  // Someone on a higher tier is not told to go down.
  await chooseAccount(page, 'Minh')
  await page.goto('/membership')
  await expect(tier('Gold')).toContainText('Gói của bạn')
  await expect(tier('Gold')).not.toContainText('BookWorld gợi ý')
  await expect(tier('Platinum').getByRole('link', { name: 'Lên Platinum, trả 63.000đ' })).toBeVisible()
  await expect(tier('Silver')).toContainText('Mua được khi gói Gold hết hạn')
})

test('a guest who wants a tier chooses an account first and comes back', async ({ page }) => {
  await page.goto('/membership')
  await page.getByRole('link', { name: 'Mua Silver, 15.000đ' }).click()
  await expect(page.getByText('Chọn một tài khoản để mua gói Silver.')).toBeVisible()
  await page.getByRole('button', { name: /^Linh/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thanh toán gói Silver')
  await expect(page).toHaveURL('/membership/pay?goi=silver')
  // Only once: the account page is itself again.
  await page.goto('/account')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chào Linh')
})

test('a guest fills a cart, and chooses an account to order', async ({ page }) => {
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  const cart = page.getByRole('dialog', { name: 'Giỏ hàng' })
  await expect(cart).toContainText('89.000đ')
  await expect(cartButton(page)).toContainText('1')
  await cart.getByRole('link', { name: 'Đặt hàng' }).click()
  await page.getByRole('main').getByRole('button', { name: 'Chọn tài khoản demo' }).click()
  await expect(page.getByText('Chọn một tài khoản để đặt hàng.')).toBeVisible()
  await page.getByRole('button', { name: /^Linh/ }).click()
  await expect(page).toHaveURL('/checkout')
  await expect(page.locator('dd').last()).toHaveText('89.000đ')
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
  await expect(page.getByRole('main')).toContainText('Giỏ của bạn có 2 cuốn, sẽ tự chuyển vào tài khoản.')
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
  await expect(page.getByText('992', { exact: true })).toBeVisible()
  await page.getByText('Điểm đã cộng và trừ').click()
  const changes = page.getByRole('group').filter({ hasText: 'Tính từ các đơn của bạn.' }).getByRole('listitem')
  await expect(changes).toHaveCount(1)
  await expect(changes).toContainText('+192')
  await expect(changes).toContainText('−1.600')
  await page.getByRole('link', { name: 'Lịch sử gói' }).click()
  await expect(page.getByRole('heading', { name: 'Lịch sử gói' })).toBeInViewport()
})

test('the list of orders names the books', async ({ page }) => {
  await chooseAccount(page, 'Linh')
  for (const slug of ['so-do', 'chi-pheo', 'giong-to']) {
    await page.goto(`/store/${slug}`)
    await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  }
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page).toHaveURL(/\/order\//)
  await page.goto('/account')
  await page.getByRole('link', { name: 'Số đỏ và 2 cuốn khác' }).click()
  await expect(page).toHaveURL(/\/order\/BW-/)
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
