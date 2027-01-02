import { expect, test, type Page, type Route } from '@playwright/test'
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
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
}

async function signIn(page: Page, email: string, secret = password) {
  await submitSignIn(page, email, secret)
  // Not the heading: whoever came from another page is led back there.
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeAttached()
}

const add = async (page: Page, slug: string) => {
  await addToCart(page, slug)
  await page.keyboard.press('Escape')
}

test('sign up with a code, then find everything again in another browser', async ({ page, browser }) => {
  await page.goto('/store/chi-pheo')
  await page.getByRole('button', { name: 'Thêm Chí Phèo vào yêu thích' }).click()
  await expect(page.getByText('Đăng nhập hoặc tạo tài khoản để lưu sách yêu thích.')).toBeVisible()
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

test('the password is enough, can be looked at, and no letter is sent', async ({ page }) => {
  const email = await signUp(page)
  const letters = async () =>
    ((await (await fetch(`http://localhost:14324/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json()) as { messages: unknown[] }).messages.length
  expect(await letters()).toBe(1)
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  const secret = page.getByLabel('Mật khẩu')
  await secret.fill(password)
  await expect(secret).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).click()
  await expect(secret).toHaveAttribute('type', 'text')
  await expect(secret).toHaveValue(password)
  await expect(page.getByRole('button', { name: 'Hiện mật khẩu' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
  await page.waitForTimeout(1000)
  expect(await letters()).toBe(1)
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
  await expect(page.getByRole('main')).toContainText('Giỏ của bạn có 2 cuốn')
  await page.getByRole('main').getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByText('Đăng nhập hoặc tạo tài khoản để đặt hàng.')).toBeVisible()
  const email = await createAccount(page)
  await expect(page).toHaveURL('/checkout')
  await expect(page.locator('dd').last()).toHaveText('130.000đ')
  expect(sql(`select quantity from public.cart_items c join auth.users u on u.id = c.user_id where u.email = '${email}'`)).toBe('2')
})

const inAccount = (email: string) =>
  sql(`select string_agg(book_id || ':' || quantity, ',' order by book_id) from public.cart_items c join auth.users u on u.id = c.user_id where u.email = '${email}'`)
const buy = (page: Page) => page.locator('.book-hero').getByRole('button', { name: 'Thêm vào giỏ' })

test('a guest fills a cart, finds it again after a reload, and signs up to order it', async ({ page }) => {
  for (const slug of ['chi-pheo', 'so-do']) {
    await page.goto(`/store/${slug}`)
    await buy(page).click()
    await expect(cart(page)).toBeVisible()
    await page.keyboard.press('Escape')
  }
  await page.reload()
  await expect(cartButton(page)).toContainText('2')
  await cartButton(page).click()
  await expect(cart(page)).toContainText('Tạm tính 154.000đ')
  await cart(page).getByRole('link', { name: 'Đặt hàng' }).click()
  await page.getByRole('main').getByRole('button', { name: 'Đăng nhập' }).click()
  const email = await createAccount(page)
  await expect(page).toHaveURL('/checkout')
  await expect.poll(() => inAccount(email)).toBe('chi-pheo:1,so-do:1')
})

test('a guest who presses while the books are still on their way keeps the book', async ({ page }) => {
  await page.route('**/rest/v1/books**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  await page.goto('/store/chi-pheo')
  await buy(page).click()
  await expect(cartButton(page)).toContainText('1')
  await page.waitForTimeout(500)
  await expect(cartButton(page)).toContainText('1')
  await expect(page).toHaveURL('/store/chi-pheo')
})

test('the tabs of a guest share one cart, which moves into the account once', async ({ page, context }) => {
  const tab = await context.newPage()
  await page.goto('/store/chi-pheo')
  await tab.goto('/store/so-do')
  await expect(buy(tab)).toBeVisible()
  await tab.waitForTimeout(800)
  await buy(page).click()
  await expect(cartButton(page)).toContainText('1')
  await buy(tab).click()
  await expect(cartButton(tab)).toContainText('2')

  // The other tab learns of the account by itself. Here it asks for it before the first one has moved the cart, and gets
  // the answer after that.
  let answer = () => {}
  const moved = new Promise<void>((resolve) => (answer = resolve))
  await tab.route('**/rpc/get_my_shop', async (route) => {
    await moved
    await route.continue()
  })
  await page.goto('/account')
  const asked = tab.waitForRequest('**/rpc/get_my_shop')
  const email = await createAccount(page)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
  await asked
  answer()
  await expect(tab.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  await expect(cartButton(tab)).toContainText('2')
  await tab.waitForTimeout(500)
  expect(inAccount(email)).toBe('chi-pheo:1,so-do:1')
})

test('a tab that hears of the account before its storage has the session still gets it, and lets go of it', async ({ page, context }) => {
  const tab = await context.newPage()
  await tab.goto('/store/so-do')
  await expect(buy(tab)).toBeVisible()
  await page.goto('/account')
  /** As in Firefox now and then: the other tab is told, and reads what was there before. */
  const fallBehind = () =>
    tab.evaluate(() => {
      const read = Storage.prototype.getItem
      const before = Object.fromEntries(Object.entries(localStorage))
      const isSession = (key: string | null) => key !== null && /^sb-.+-auth-token$/.test(key)
      const hold = (event: StorageEvent) => isSession(event.key) && event.stopImmediatePropagation()
      let name = ''
      Storage.prototype.getItem = function (key) {
        if (isSession(key)) name = key
        return isSession(key) ? (before[key] ?? null) : read.call(this, key)
      }
      // In the way of the event on its way to the page.
      window.addEventListener('storage', hold, true)
      Object.assign(window, {
        catchUp: () => {
          Storage.prototype.getItem = read
          window.removeEventListener('storage', hold, true)
          window.dispatchEvent(new StorageEvent('storage', { key: name }))
        },
      })
    })
  const catchUp = () => tab.evaluate(() => (window as unknown as { catchUp: () => void }).catchUp())
  const account = tab.getByRole('link', { name: /^Tài khoản ./ })

  await fallBehind()
  let told = tab.waitForResponse('**/rpc/flash_sale')
  await createAccount(page)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
  await told
  await tab.waitForTimeout(300)
  await expect(account).toHaveCount(0)
  await catchUp()
  await expect(account).toBeVisible()

  await fallBehind()
  told = tab.waitForResponse('**/rpc/flash_sale')
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await told
  await tab.waitForTimeout(300)
  await expect(account).toBeVisible()
  await catchUp()
  await expect(account).toHaveCount(0)
})

test('a line of the cart stops at 99, and an old cart on top of it does not block the shop', async ({ page }) => {
  const email = await signUp(page)
  sql(`insert into public.books (id, title, author, description, category, mood, price, stock, cover) values ('rat-nhieu', 'Rất nhiều', 'Người Thử', 'x',
      'van-hoc', 'cham-lai', 1000, 500, '{"background":"#ff7a59","foreground":"#14162b","layout":"circle"}') on conflict do nothing;
    insert into public.cart_items (user_id, book_id, quantity) select id, 'rat-nhieu', 97 from auth.users where email = '${email}'`)
  try {
    await page.evaluate(() =>
      localStorage.setItem('bookworld:shop:v2', JSON.stringify({ cart: [{ bookId: 'rat-nhieu', quantity: 5 }], orders: [], account: null, accountId: null, sold: {}, parked: {} })),
    )
    await page.goto('/store/rat-nhieu')
    await expect(page.getByRole('alert')).toContainText('Mỗi cuốn có tối đa 99 bản trong giỏ')
    await expect(cartButton(page)).toContainText('99')
    await expect(page.getByRole('main').getByRole('button', { name: 'Thêm vào giỏ' })).toHaveCount(0)
    await page.getByRole('main').getByRole('button', { name: 'Xem giỏ hàng' }).click()
    await expect(cart(page).getByRole('button', { name: 'Thêm một cuốn Rất nhiều' })).toBeDisabled()
    await cart(page).getByRole('button', { name: 'Bớt một cuốn Rất nhiều' }).click()
    await expect(cartButton(page)).toContainText('98')
  } finally {
    sql(`delete from public.cart_items where book_id = 'rat-nhieu'; delete from public.books where id = 'rat-nhieu'`)
  }
})

test('someone whose session is gone is asked to sign in, not told about the network', async ({ page }) => {
  await signUp(page)
  await page.goto('/store/chi-pheo')
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  await page.evaluate(() => Object.keys(localStorage).forEach((key) => key.startsWith('sb-') && localStorage.removeItem(key)))
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(page.getByRole('alert')).toHaveText(/^Phiên đăng nhập đã hết/)
  // A guest by now, whose cart is another one.
  await expect(cart(page)).toContainText('Giỏ chưa có cuốn nào.')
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
  const remove = page.getByRole('button', { name: 'Xóa vĩnh viễn' })
  await expect(remove).toBeDisabled()
  await page.getByLabel('Gõ XOA để xác nhận').fill('XOA')
  await page.getByRole('button', { name: 'Giữ tài khoản' }).click()
  // Asked again each time.
  await page.getByRole('button', { name: 'Xóa tài khoản' }).click()
  await expect(remove).toBeDisabled()
  await page.getByLabel('Gõ XOA để xác nhận').fill('xóa')
  await remove.click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  expect(sql(`select count(*) from auth.users where email = '${email}'`)).toBe('0')
})

test('an account deleted on another device leaves this one as a guest', async ({ page }) => {
  const email = await signUp(page)
  sql(`delete from auth.users where email = '${email}'`)
  await page.goto('/store')
  await expect(page.getByRole('alert')).toHaveText(/^Phiên đăng nhập đã hết/)
  await expect(page.getByRole('article')).toHaveCount(24)
  await expect(page.getByRole('link', { name: 'Tài khoản', exact: true }).first()).toBeVisible()
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => /^sb-|:(tracker|reading|confirmed):/.test(key) && localStorage.getItem(key) !== '{}'))).toEqual([])
  await page.goto('/account')
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
})

test('when no new code can be sent, the one that is there still opens the account', async ({ page }) => {
  const codeStep = (tab: Page) => tab.getByRole('heading', { name: 'Nhập mã OTP trong email' })
  const alert = (tab: Page) => tab.locator('form').getByRole('alert')
  const tooSoon = (route: Route) => route.fulfill({ status: 429, json: { code: 429, error_code: 'over_email_send_rate_limit', msg: 'x' } })
  const use = async (tab: Page, code: string) => {
    await tab.getByLabel('Mã 6 chữ số').fill(code)
    await tab.getByRole('button', { name: 'Xác nhận' }).click()
    await expect(tab.getByRole('heading', { level: 1 })).toContainText('Chào')
  }

  // Signed up, and came back without having typed the code.
  await page.goto('/account')
  const email = newEmail()
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Mật khẩu/).fill(password)
  await page.getByLabel('Nhập lại mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click()
  await expect(codeStep(page)).toBeFocused()
  const first = await readCode(email)
  await page.route('**/auth/v1/resend**', (route) => route.abort())
  await submitSignIn(page, email)
  await expect(codeStep(page)).toBeFocused()
  await expect(alert(page)).toContainText('Kiểm tra kết nối mạng')
  await expect(page.getByText('mã gồm 6 chữ số đã được gửi')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Gửi lại mã', exact: true })).toBeEnabled()
  await page.unroute('**/auth/v1/resend**')
  await page.route('**/auth/v1/resend**', tooSoon)
  await submitSignIn(page, email)
  await expect(codeStep(page)).toBeFocused()
  await expect(alert(page)).toContainText('Nếu bạn vừa nhận mã thì dùng mã đó')
  await expect(page.getByText('mã gồm 6 chữ số đã được gửi')).toBeHidden()
  // A wrong code says so, which has nothing to do with the sending.
  await page.getByLabel('Mã 6 chữ số').fill('000000')
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(alert(page)).toContainText('Mã không đúng')
  await use(page, first)

  // The code for the admin page, asked for twice within a minute.
  sql(`update auth.users set confirmation_sent_at = now() - interval '1 hour', recovery_sent_at = now() - interval '1 hour' where email = '${email}'`)
  await page.goto('/admin')
  const ask = page.getByRole('button', { name: `Gửi mã tới ${email}` })
  const answer = page.getByRole('main').getByRole('alert')
  await ask.click()
  await expect(page.getByLabel('Mã 6 chữ số')).toBeFocused()
  await expect.poll(() => readCode(email)).not.toBe(first)
  const second = await readCode(email)
  await page.reload()
  await page.route('**/auth/v1/otp**', tooSoon)
  await ask.click()
  await expect(answer).toContainText('Nếu bạn vừa nhận mã thì dùng mã đó')
  await page.getByLabel('Mã 6 chữ số').fill(second)
  await page.getByRole('button', { name: 'Mở trang quản trị' }).click()
  // The right code, but of somebody who is no admin.
  await expect(answer).toHaveText('Tài khoản này không có quyền quản trị.')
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

test('the button that buys a book stays where it is when the fonts come late and when the session has run out', async ({ browser }) => {
  for (const width of [390, 768, 1280]) {
    const context = await browser.newContext({ baseURL: 'http://localhost:4173', viewport: { width, height: width === 768 ? 1024 : 800 }, hasTouch: width < 1000, reducedMotion: 'reduce' })
    const page = await context.newPage()
    const place = () => page.getByRole('button', { name: 'Thêm vào giỏ' }).evaluate((button) => [button.getBoundingClientRect().left, button.getBoundingClientRect().top].map(Math.round))
    /** Its place beside or under the price. The words above break into lines as the fonts of the device have it. */
    const byThePrice = async () => {
      const [left, top] = await place()
      return [left, top - (await page.locator('.book-hero-price').evaluate((price) => Math.round(price.getBoundingClientRect().top)))]
    }
    /** Holds back what the address names until the returned function is called. */
    const hold = async (url: string) => {
      let send = () => {}
      const wanted = new Promise<void>((resolve) => (send = resolve))
      await page.route(url, async (route) => {
        await wanted
        await route.continue()
      })
      return send
    }
    const loadFonts = () => page.evaluate(() => Promise.allSettled([...document.fonts].map((font) => font.load())))

    const sendFonts = await hold('**/*.woff2')
    // Safari counts the fonts among what a page has to load.
    await page.goto('/store/chi-pheo', { waitUntil: 'commit' })
    await expect(page.getByText('Chưa gồm phí giao hàng')).toBeVisible()
    const early = await byThePrice()
    sendFonts()
    await loadFonts()
    expect(await byThePrice(), `fonts, ${width}px`).toEqual(early)
    const before = await place()

    await page.evaluate(() => {
      const session = { access_token: 'a.b.c', refresh_token: 'gone', token_type: 'bearer', expires_in: 3600, expires_at: 1, user: { id: crypto.randomUUID() } }
      localStorage.setItem('sb-localhost-auth-token', JSON.stringify(session))
    })
    const sendAnswer = await hold('**/auth/v1/token**')
    await page.reload()
    await loadFonts()
    expect(await place(), `session, ${width}px`).toEqual(before)
    sendAnswer()
    await expect.poll(() => page.evaluate(() => localStorage.getItem('sb-localhost-auth-token'))).toBeNull()
    await page.waitForTimeout(300)
    expect(await place(), `no session, ${width}px`).toEqual(before)
    await context.close()
  }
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
