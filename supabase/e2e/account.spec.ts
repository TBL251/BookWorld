import { expect, test, type Page } from '@playwright/test'
import { newEmail, readCode, sql } from '../tests/helpers.ts'
import { buyTier } from '../../e2e/buyTier.ts'
import { addToCart } from './addToCart.ts'
import { createAccount, password, signUp } from './signUp.ts'

test.describe.configure({ mode: 'default' })
const cartButton = (page: Page) => page.getByRole('button', { name: /^Giỏ/ })
const cart = (page: Page) => page.getByRole('dialog', { name: 'Giỏ hàng' })
/** Fills with every quantity the server has stored, because leaving the page earlier would stop the last one. */
const storedQuantities = (page: Page) => {
  const all: number[] = []
  page.on('response', (response) => {
    const quantity = response.url().includes('cart_items') && /"quantity":(\d+)/.exec(response.request().postData() ?? '')
    if (quantity) all.push(Number(quantity[1]))
  })
  return all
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
  await addToCart(page, slug)
  await page.keyboard.press('Escape')
}

test('sign up with a code, then find everything again in another browser', async ({ page, browser }) => {
  await page.goto('/store/chi-pheo')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(page.getByText('Đăng nhập hoặc tạo tài khoản để thêm sách vào giỏ.')).toBeVisible()
  const email = await createAccount(page)
  await expect(page).toHaveURL('/store/chi-pheo')
  await add(page, 'chi-pheo')
  await expect(cartButton(page)).toContainText('1')

  await buyTier(page, 'Gold')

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
  await expect(page.getByText('Mua với gói Gold, nhận 175 điểm khi đơn giao thành công.')).toBeVisible()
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

test('a new account needs the same password twice', async ({ page }) => {
  const sent: string[] = []
  page.on('request', (request) => request.url().includes('/auth/v1/signup') && sent.push(request.url()))
  await page.goto('/account')
  await expect(page.getByLabel('Nhập lại mật khẩu')).toHaveCount(0)
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await page.getByLabel('Email').fill(newEmail())
  await page.getByLabel(/^Mật khẩu/).fill(password)
  const again = page.getByLabel('Nhập lại mật khẩu')
  await again.fill(`${password}x`)
  await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click()
  await expect(again).toBeFocused()
  await expect(again).toHaveAccessibleDescription('Hai mật khẩu chưa giống nhau.')
  expect(sent).toEqual([])

  await again.fill(password)
  await expect(page.getByText('Hai mật khẩu chưa giống nhau.')).toBeHidden()
  await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click()
  await expect(page.getByRole('heading', { name: 'Nhập mã OTP trong email' })).toBeFocused()
  expect(sent).toHaveLength(1)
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
  await page.getByLabel('Nhập lại mật khẩu').fill('mat-khau-moi-3')
  await page.getByRole('button', { name: 'Lưu mật khẩu' }).click()
  await expect(page.getByText('Hai mật khẩu chưa giống nhau.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Đặt mật khẩu mới' })).toBeVisible()
  await page.getByLabel('Nhập lại mật khẩu').fill('mat-khau-moi-2')
  await page.getByRole('button', { name: 'Lưu mật khẩu' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')

  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await signIn(page, email, 'mat-khau-moi-2')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
})

test('stock is shared: one person buys the last copy and others see it gone', async ({ page, browser }) => {
  sql(`update public.books set sold = 0 where id = 'may-tinh-nghi-gi'`)
  const other = await (await browser.newContext({ baseURL: 'http://localhost:4173' })).newPage()
  await Promise.all([signUp(page), signUp(other)])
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
  await expect(other.getByRole('heading', { level: 1 })).toHaveText('Đơn này không nằm trong tài khoản của bạn')
})

test('the link in an order email leads a guest through sign-in to the order', async ({ page, browser }) => {
  const email = await signUp(page)
  await add(page, 'giong-to')
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đã ghi nhận đơn minh họa')
  const link = page.url()

  const phone = await (await browser.newContext({ baseURL: 'http://localhost:4173' })).newPage()
  const title = phone.getByRole('heading', { level: 1 })
  const titles: string[] = []
  await phone.exposeFunction('sawTitle', (text: string) => titles.push(text))
  await phone.addInitScript(() =>
    new MutationObserver(() => {
      const text = document.querySelector('main h1')?.textContent
      if (text) (window as unknown as { sawTitle: (text: string) => void }).sawTitle(text)
    }).observe(document, { childList: true, subtree: true }),
  )
  await phone.goto(link)
  await expect(phone.getByText('Đăng nhập hoặc tạo tài khoản để xem đơn.')).toBeVisible()
  // Nothing that is not true in between.
  expect([...new Set(titles)]).toEqual(['Tài khoản'])
  await signIn(phone, email)
  await expect(phone).toHaveURL(link)
  await expect(title).toHaveText('Đã ghi nhận đơn minh họa')

  await phone.route('http://localhost:14321/**', (route) => route.abort())
  await phone.reload()
  await expect(title).toHaveText('Chưa tải được đơn này', { timeout: 15_000 })
  await phone.unroute('http://localhost:14321/**')
  await phone.getByRole('button', { name: 'Thử lại' }).click()
  await expect(title).toHaveText('Đã ghi nhận đơn minh họa')
})

test('an order from before accounts opens without one', async ({ page }) => {
  const order = {
    ...{ id: 'BW-AAAA0001', createdAt: '2026-12-01T00:00:00Z', lines: [], code: '', tier: null, subtotal: 89_000, total: 89_000 },
    ...{ memberDiscount: 0, codeDiscount: 0, pointsUsed: 0, pointsDiscount: 0, shippingFee: 0, pointsEarned: 0 },
    recipient: { name: 'An', phone: '0900 000 000', address: '1 Đường Minh Họa', note: '' },
  }
  await page.addInitScript(
    (shop) => localStorage.setItem('bookworld:shop:v2', JSON.stringify(shop)),
    { cart: [], favorites: [], orders: [order], account: null, accountId: null, sold: {}, parked: {} },
  )
  const loaded = page.waitForResponse(/rest\/v1\/rpc\/flash_sale/)
  await page.goto('/order/BW-AAAA0001')
  await loaded
  // Time to be sent away, once it is known that nobody is signed in.
  await page.waitForTimeout(500)
  await expect(page).toHaveURL('/order/BW-AAAA0001')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đã ghi nhận đơn minh họa')
})

test('the cart follows the account, quick clicks included', async ({ page }) => {
  await signUp(page)
  await add(page, 'so-do')
  await cartButton(page).click()
  const stored = storedQuantities(page)
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Thêm một cuốn Số đỏ' }).click()
  await page.getByRole('button', { name: 'Bớt một cuốn Số đỏ' }).click()
  await expect.poll(() => stored.slice(-2)).toEqual([4, 3])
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
  const stored = storedQuantities(page)
  await page.getByRole('button', { name: 'Thêm một cuốn Số đỏ' }).click()
  await expect.poll(() => stored.at(-1)).toBe(2)
  await page.reload()
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  await expect(cartButton(page)).toContainText('2')
})

test('a cart filled before accounts were needed moves into the account', async ({ page }) => {
  await page.goto('/store')
  await page.evaluate(() =>
    localStorage.setItem(
      'bookworld:shop:v2',
      JSON.stringify({ cart: [{ bookId: 'chi-pheo', quantity: 2 }], orders: [], account: null, accountId: null, sold: {}, parked: {} }),
    ),
  )
  await page.goto('/checkout')
  await expect(page.getByRole('main')).toContainText('Giỏ cũ trên trình duyệt này còn 2 cuốn')
  await page.getByRole('main').getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByText('Đăng nhập hoặc tạo tài khoản để đặt hàng.')).toBeVisible()
  const email = await createAccount(page)
  await expect(page).toHaveURL('/checkout')
  await expect(page.locator('dd').last()).toHaveText('130.000đ')
  expect(sql(`select quantity from public.cart_items c join auth.users u on u.id = c.user_id where u.email = '${email}'`)).toBe('2')
})

test('someone whose session is gone is asked to sign in, not told about the network', async ({ page }) => {
  await signUp(page)
  await page.goto('/store/chi-pheo')
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  await page.evaluate(() => Object.keys(localStorage).forEach((key) => key.startsWith('sb-') && localStorage.removeItem(key)))
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(page.getByRole('alert')).toHaveText(/^Phiên đăng nhập đã hết/)
  await cart(page).getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByText('Đăng nhập hoặc tạo tài khoản để xem giỏ hàng.')).toBeVisible()
  await createAccount(page)
  await expect(page).toHaveURL('/store/chi-pheo')
})

test('without the server nobody is sent away to sign in', async ({ page }) => {
  await page.route('**/rest/v1/**', (route) => route.abort())
  await page.goto('/store/chi-pheo')
  // The reviews on the page have an alert of their own.
  const notice = page.getByRole('banner').getByRole('alert')
  await expect(notice).toContainText('Chưa kết nối được máy chủ', { timeout: 15_000 })
  await page.getByRole('button', { name: 'Đã hiểu' }).click()
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(notice).toContainText('Chưa kết nối được máy chủ')
  await expect(page).toHaveURL('/store/chi-pheo')
})

test('the book finder answers without asking the server', async ({ page }) => {
  await signUp(page)
  await page.goto('/assistant')
  await expect(page.getByLabel('Câu hỏi của bạn')).toBeVisible()
  await page.route('**/rest/v1/**', (route) => route.abort())
  await page.getByLabel('Câu hỏi của bạn').fill('truyện buồn của Nam Cao')
  await page.getByRole('button', { name: 'Tìm sách' }).click()
  await expect(page.getByRole('link', { name: /Chí Phèo/ })).toBeVisible()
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
  await page.route('http://localhost:14321/**', (route) => route.abort())
  await page.goto('/store')
  await expect(page.getByRole('article')).toHaveCount(24)
  await expect(page.getByRole('alert')).toContainText('Chưa kết nối được máy chủ', { timeout: 15_000 })
})

test('the button that buys a book stays where it is while the account loads', async ({ page }) => {
  await signUp(page)
  // Only on these the words of the book are centred, so that anything new among them moves all of them.
  for (const [width, height] of [[1280, 800], [768, 1024]]) {
    await page.setViewportSize({ width, height })
    let send = () => {}
    const wanted = new Promise<void>((resolve) => (send = resolve))
    await page.route('**/rpc/get_my_shop', async (route) => {
      await wanted
      await route.continue()
    })
    await page.goto('/store/chi-pheo')
    // Not `document.fonts.ready`: it is true as well while no text has asked for a font yet.
    await page.evaluate(() => Promise.allSettled([...document.fonts].map((font) => font.load())))
    const shelf = page.getByRole('combobox', { name: /^Kệ trong sổ đọc/ })
    const top = () => page.getByRole('button', { name: 'Thêm vào giỏ' }).evaluate((button) => button.getBoundingClientRect().top)
    const before = await top()
    await expect(shelf).toHaveCount(0)
    send()
    await expect(shelf).toBeVisible()
    expect(await top(), `${width}px`).toBeCloseTo(before, 0)
    await page.unroute('**/rpc/get_my_shop')
  }
})
