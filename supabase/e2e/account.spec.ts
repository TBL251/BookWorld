import { expect, test, type Page } from '@playwright/test'
import { newEmail, readCode, sql } from '../tests/helpers.ts'

test.describe.configure({ mode: 'default' })
const password = 'mat-khau-thu-1'
const cartButton = (page: Page) => page.getByRole('button', { name: /^Giỏ/ })
const cart = (page: Page) => page.getByRole('dialog', { name: 'Giỏ hàng' })

async function signUp(page: Page) {
  const email = newEmail()
  await page.goto('/account')
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Mật khẩu/).fill(password)
  await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click()
  await expect(page.getByRole('heading', { name: 'Nhập mã OTP trong email' })).toBeFocused()
  await page.getByLabel('Mã 6 chữ số').fill(await readCode(email))
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
  return email
}

async function submitSignIn(page: Page, email: string, secret = password) {
  await page.goto('/account')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu').fill(secret)
  await page.getByRole('button', { name: 'Tiếp tục & gửi mã OTP', exact: true }).click()
}

async function signIn(page: Page, email: string, secret = password) {
  sql(`update auth.users set confirmation_sent_at = now() - interval '1 hour', recovery_sent_at = now() - interval '1 hour' where email = '${email}'`)
  const before = await readCode(email).catch(() => '')
  await submitSignIn(page, email, secret)
  await expect(page.getByRole('heading', { name: 'Nhập mã OTP trong email' })).toBeFocused()
  await expect.poll(() => readCode(email)).not.toBe(before)
  await page.getByLabel('Mã 6 chữ số').fill(await readCode(email))
  await page.getByRole('button', { name: 'Xác nhận' }).click()
}

const add = async (page: Page, slug: string) => {
  await page.goto(`/store/${slug}`)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(cart(page)).toBeVisible()
  await page.keyboard.press('Escape')
}

test('sign up with a code, then find everything again in another browser', async ({ page, browser }) => {
  await add(page, 'chi-pheo')
  const email = await signUp(page)
  await expect(cartButton(page)).toContainText('1')

  await page.goto('/membership')
  await page.getByRole('button', { name: 'Chọn Gold' }).click()
  await page.getByRole('button', { name: 'Đổi sang Gold' }).click()
  await expect(page.getByText('Đã đổi sang gói Gold.')).toBeVisible()

  await page.goto('/account')
  await page.getByLabel('Họ tên').fill('Người Thử')
  await page.getByLabel('Số điện thoại').fill('0900 000 000')
  await page.getByLabel('Tỉnh, thành phố').selectOption('Hà Nội')
  await page.getByLabel('Phường, xã').fill('Hoàn Kiếm')
  await page.getByLabel('Số nhà, tên đường').fill('1 Tràng Tiền')
  await page.getByRole('button', { name: 'Lưu thông tin' }).click()
  await expect(page.getByText('Đã lưu.')).toBeVisible()

  await page.goto('/checkout')
  await expect(page.getByLabel('Họ tên')).toHaveValue('Người Thử')
  await expect(page.locator('dd').last()).toHaveText('73.500đ')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Mua với gói Gold, nhận 87 điểm khi đơn giao thành công.')).toBeVisible()
  const orderId = page.url().split('/').at(-1)!

  await page.goto('/ebook/nam-cao-hai-truyen-ngan')
  await page.locator('#d20').evaluate((block) => block.scrollIntoView())
  await expect(page.locator('.is-current')).toHaveId('d20')
  const saved = page.waitForResponse((response) => response.url().includes('reading_progress') && response.ok())
  await page.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await saved

  const other = await (await browser.newContext({ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' })).newPage()
  await signIn(other, email)
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Chào Người Thử')
  await expect(other.getByRole('link', { name: orderId })).toBeVisible()
  // Points arrive when the order is delivered, not when it is placed.
  expect(sql(`select points from public.profiles p join auth.users u on u.id = p.id where u.email = '${email}'`)).toBe('0')
  await other.goto('/ebook/nam-cao-hai-truyen-ngan')
  await expect(other.locator('#d20')).toHaveClass(/is-marked/)
  await expect(other.locator('.is-current')).toHaveId('d20')
})

test('the reading notebook follows the account and leaves with it', async ({ page, browser }) => {
  const email = await signUp(page)
  await page.goto('/tracker')
  const saved = page.waitForResponse((response) => response.url().includes('/trackers') && response.request().method() === 'POST')
  await page.getByLabel('Cuốn sách').selectOption({ label: 'Số đỏ' })
  await page.getByLabel('Số trang').fill('30')
  await page.getByRole('button', { name: 'Ghi vào sổ' }).click()
  expect((await saved).ok()).toBe(true)

  const other = await (await browser.newContext({ baseURL: 'http://localhost:4173' })).newPage()
  await signIn(other, email)
  await expect(other.getByRole('heading', { level: 1 })).toContainText('Chào')
  await other.goto('/tracker')
  await expect(other.getByText('30 trang', { exact: true })).toBeVisible()

  await page.goto('/account')
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('bookworld:tracker:v1'))).toBe('{}')
})

test('wrong password, wrong code, and a forgotten password', async ({ page }) => {
  const email = await signUp(page)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await submitSignIn(page, email, 'sai-mat-khau')
  await expect(page.getByRole('alert')).toHaveText('Email hoặc mật khẩu chưa đúng.')

  await page.getByRole('button', { name: 'Quên mật khẩu' }).click()
  await expect(page.getByLabel('Email')).toHaveValue(email)
  sql(`update auth.users set recovery_sent_at = now() - interval '1 hour', confirmation_sent_at = now() - interval '1 hour' where email = '${email}'`)
  const before = await readCode(email)
  await page.getByRole('button', { name: 'Gửi mã' }).click()
  await page.getByLabel('Mã 6 chữ số').fill(before)
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(page.getByRole('alert')).toContainText('Mã không đúng')
  await expect.poll(() => readCode(email)).not.toBe(before)
  await page.getByLabel('Mã 6 chữ số').fill(await readCode(email))
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeVisible()
  await page.getByLabel(/^Mật khẩu/).fill('mat-khau-moi-2')
  await page.getByRole('button', { name: 'Lưu mật khẩu' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')

  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await signIn(page, email, 'mat-khau-moi-2')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
})

test('stock is shared: a guest buys the last copy and others see it gone', async ({ page, browser }) => {
  sql(`update public.books set sold = 0 where id = 'may-tinh-nghi-gi'`)
  const other = await (await browser.newContext({ baseURL: 'http://localhost:4173' })).newPage()
  await add(other, 'may-tinh-nghi-gi')
  await add(page, 'may-tinh-nghi-gi')
  for (const tab of [page, other]) {
    await tab.goto('/checkout')
    await tab.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
    await tab.getByLabel('Tỉnh, thành phố').selectOption('Cà Mau')
  }
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đã ghi nhận đơn minh họa')
  const orderUrl = page.url()
  await page.reload()
  await expect(page.getByText('194.000đ').first()).toBeVisible()

  await other.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(other.getByRole('alert')).toContainText('không còn đủ số lượng')
  await other.goto('/store/may-tinh-nghi-gi')
  await expect(other.getByRole('button', { name: 'Hết hàng' })).toBeDisabled()
  await other.goto(orderUrl)
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Không tìm thấy trang này')
})

test('the cart follows the account, quick clicks included', async ({ page }) => {
  await signUp(page)
  await add(page, 'so-do')
  await cartButton(page).click()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Thêm một cuốn Số đỏ' }).click()
  await page.getByRole('button', { name: 'Bớt một cuốn Số đỏ' }).click()
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect(cartButton(page)).toContainText('3')
  await page.goto('/account')
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(cartButton(page)).toContainText('0')
})

test('a book added while the account is still loading is kept', async ({ page }) => {
  await signUp(page)
  await page.route('**/rpc/get_my_shop', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  await add(page, 'so-do')
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  await expect(cartButton(page)).toContainText('1')
  await cartButton(page).click()
  await page.getByRole('button', { name: 'Thêm một cuốn Số đỏ' }).click()
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  await expect(cartButton(page)).toContainText('2')
})

test('the book finder counts questions on the server', async ({ page }) => {
  await signUp(page)
  await page.goto('/assistant')
  await expect(page.getByText('Còn 3 trên 3 lượt hôm nay.')).toBeVisible()
  await page.getByLabel('Câu hỏi của bạn').fill('truyện buồn của Nam Cao')
  await page.getByRole('button', { name: 'Tìm sách' }).click()
  await expect(page.getByRole('link', { name: /Chí Phèo/ })).toBeVisible()
  await page.evaluate(() => localStorage.removeItem('bookworld:assistant:v1'))
  await page.reload()
  await expect(page.getByText('Còn 2 trên 3 lượt hôm nay.')).toBeVisible()
})

test('club posts stay in this browser after signing out, and go with the account', async ({ page }) => {
  const email = await signUp(page)
  await page.goto('/club')
  await page.getByLabel('Tiêu đề').fill('Ghi chú riêng')
  await page.getByLabel('Nội dung').fill('Chỉ ở máy này')
  await page.getByRole('button', { name: 'Lưu bài viết' }).click()
  await expect(page.getByRole('article', { name: 'Ghi chú riêng' })).toBeVisible()
  const stored = () => page.evaluate(() => localStorage.getItem('bookworld:club:v1'))

  await page.goto('/account')
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  expect(await stored()).toContain('Ghi chú riêng')
  await page.goto('/club')
  await expect(page.getByRole('link', { name: 'Đăng nhập để viết' })).toBeVisible()
  await expect(page.getByText('Ghi chú riêng')).toHaveCount(0)

  await signIn(page, email)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
  await page.goto('/club')
  await expect(page.getByRole('article', { name: 'Ghi chú riêng' })).toBeVisible()
  await page.goto('/account')
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  await page.getByRole('button', { name: 'Xóa vĩnh viễn' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await expect.poll(stored).not.toContain('Ghi chú riêng')
})

test('an account can be deleted', async ({ page }) => {
  const email = await signUp(page)
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  await page.getByRole('button', { name: 'Xóa vĩnh viễn' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  expect(sql(`select count(*) from auth.users where email = '${email}'`)).toBe('0')
})

test('Google is offered only when the project has it', async ({ page }) => {
  await page.goto('/account')
  await expect(page.getByRole('button', { name: 'Tạo tài khoản' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tiếp tục với Google' })).toBeHidden()

  await page.route('**/auth/v1/settings', (route) => route.fulfill({ json: { external: { google: true } } }))
  await page.route('**/auth/v1/authorize**', (route) => route.fulfill({ body: 'google' }))
  await page.reload()
  const request = page.waitForRequest(/auth\/v1\/authorize/)
  await page.getByRole('button', { name: 'Tiếp tục với Google' }).click()
  const url = new URL((await request).url())
  expect(url.searchParams.get('provider')).toBe('google')
  expect(url.searchParams.get('redirect_to')).toBe('http://localhost:4173/account')
  expect(url.searchParams.get('code_challenge')).toBeTruthy()
})

test('the shop stays readable when the server is down', async ({ page }) => {
  await page.route('http://localhost:54321/**', (route) => route.abort())
  await page.goto('/store')
  await expect(page.getByRole('article')).toHaveCount(16)
  await expect(page.getByRole('alert')).toContainText('Chưa kết nối được máy chủ', { timeout: 15_000 })
})
