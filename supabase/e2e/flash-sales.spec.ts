import { expect, test, type Page } from '@playwright/test'
import { sql } from '../tests/helpers.ts'
import { addToCart } from './addToCart.ts'
import { signUp } from './signUp.ts'

// One after another: there is one sale at a time.
test.describe.configure({ mode: 'default' })

const total = (page: Page) => page.locator('dd').last()
const card = (page: Page, title: string) => page.getByRole('main').getByRole('article').filter({ hasText: title })
const strip = (page: Page) => page.locator('section[data-tone]').filter({ has: page.getByRole('heading', { name: /^Flash sale/ }) })
/** Two books on sale, from and until so many seconds from now. */
const open = (from: number, until: number, slots = 5, limit = 2) =>
  sql(`with s as (insert into public.flash_sales (title, starts_at, ends_at)
      values ('Giờ vàng', now() + interval '${from} seconds', now() + interval '${until} seconds') returning id)
    insert into public.flash_sale_items (sale_id, book_id, sale_price, slots, per_user_limit)
      select s.id, b.id, b.price, ${slots}, ${limit} from s, (values ('tien-di-dau-het', 90300), ('noi-it-hon', 98100)) as b (id, price)`)
const stop = () => sql('update public.flash_sales set active = false')
/** Whether a price runs under the heart of a card. */
const heartIsCovered = (page: Page, title: string) =>
  card(page, title).evaluate((article) => {
    const heart = article.querySelector('button')!.getBoundingClientRect()
    return [...article.querySelectorAll('a p')].some((line) => {
      const range = document.createRange()
      range.selectNodeContents(line)
      return [...range.getClientRects()].some((text) => text.width > 1 && text.right > heart.left + 1 && text.bottom > heart.top + 1 && text.top < heart.bottom - 1)
    })
  })
/** What the site does when someone comes back to the tab. */
const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))

test.beforeEach(() => void stop())
test.afterAll(() => void stop())

test('an admin opens a sale, every page shows the same price, and stopping it ends that', async ({ page, browser }) => {
  const email = await signUp(page)
  sql(`insert into public.admin_users (user_id) select id from auth.users where email = '${email}'`)
  await page.goto('/admin?tab=flash-sale')
  await page.getByRole('button', { name: 'Lưu đợt sale' }).click()
  await expect(page.getByRole('main').getByRole('alert').filter({ hasText: 'Nhập tên đợt.' })).toBeVisible()
  await page.getByLabel('Tên đợt').fill('Đêm sách')
  const later = new Date(Date.now() + 26 * 3_600_000).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 16).replace(' ', 'T')
  await page.getByLabel('Kết thúc').fill(later)
  await page.getByRole('combobox', { name: /^Sách/ }).fill('Tiền đi đâu')
  await page.getByLabel('Giá sale (đồng)').fill('200000')
  await page.getByLabel('Số suất').fill('4')
  await page.getByRole('button', { name: 'Lưu đợt sale' }).click()
  await expect(page.getByText('Không có sách tên “Tiền đi đâu”. Chọn trong các gợi ý.')).toBeVisible()
  // Without the marks it is found as well.
  await page.getByRole('combobox', { name: /^Sách/ }).fill('tien di dau het')
  await expect(page.getByText('Giá thường 129.000đ, còn')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu đợt sale' }).click()
  await expect(page.getByText('Giá sale của Tiền đi đâu hết phải thấp hơn giá đang bán.')).toBeVisible()
  await page.getByLabel('Giá sale (đồng)').fill('90300')
  await page.getByRole('button', { name: 'Lưu đợt sale' }).click()
  await expect(page.getByText('Đã lưu đợt Đêm sách.')).toBeVisible()
  await expect(page.getByRole('article', { name: 'Đêm sách' })).toContainText('Đang chạy')

  const buyer = await (await browser.newContext({ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' })).newPage()
  await signUp(buyer)
  await buyer.goto('/')
  await expect(strip(buyer)).toContainText('90.300đ')
  await strip(buyer).getByRole('link', { name: 'Xem cả 1 cuốn' }).click()
  await expect(buyer.getByRole('heading', { level: 1 })).toHaveText('Flash sale Đêm sách')
  await expect(buyer.getByText('Còn 4 trên 4 suất, mỗi người 2 cuốn')).toBeVisible()
  // Cheaper than before, so another filter finds it and it comes earlier.
  await buyer.goto('/store?price=duoi-100')
  await expect(card(buyer, 'Tiền đi đâu hết')).toContainText('90.300đ')
  await expect(card(buyer, 'Tiền đi đâu hết')).toContainText('−30%')
  await addToCart(buyer, 'tien-di-dau-het')
  await expect(buyer.getByRole('dialog', { name: 'Giỏ hàng' })).toContainText('90.300đ')
  await buyer.goto('/checkout')
  await expect(total(buyer)).toHaveText('90.300đ')
  await buyer.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await buyer.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(buyer.getByText('Dự kiến nhận từ')).toBeVisible()
  await expect(buyer.getByRole('listitem').filter({ hasText: 'Tiền đi đâu hết' })).toContainText('Giá gốc 129.000đ')

  await page.reload()
  await expect(page.getByRole('article', { name: 'Đêm sách' })).toContainText('đã bán 1 trên 4 suất')
  await page.getByRole('button', { name: 'Dừng đợt Đêm sách' }).click()
  await page.getByRole('button', { name: 'Dừng đợt này' }).click()
  await expect(page.getByText('Đã dừng đợt Đêm sách.')).toBeVisible()
  await buyer.goto('/store/tien-di-dau-het')
  await expect(buyer.getByRole('main')).toContainText('129.000đ')
  await expect(buyer.getByText('90.300đ')).toHaveCount(0)
  await buyer.goto('/flash-sale')
  await expect(buyer.getByText('Hiện chưa có đợt flash sale nào.')).toBeVisible()
  await expect(buyer.getByRole('main').getByRole('article')).toHaveCount(4)
})

test('prices change by themselves when a sale begins and ends', async ({ page }) => {
  open(6, 12)
  await page.goto('/flash-sale')
  await expect(page.getByText(/^Mở bán lúc/)).toBeVisible()
  await expect(card(page, 'Tiền đi đâu hết')).toContainText('129.000đ')
  await expect(page.getByText('Giá sale 90.300đ, 5 suất, mỗi người 2 cuốn')).toBeVisible()
  await expect(page.getByText(/^Kết thúc lúc/)).toBeVisible({ timeout: 10_000 })
  await expect(card(page, 'Tiền đi đâu hết')).toContainText('90.300đ')
  await expect(page.getByText('Hiện chưa có đợt flash sale nào.')).toBeVisible({ timeout: 10_000 })
})

test('Gold gets in early to half of the slots, and the page opens the rest by itself', async ({ page }) => {
  const email = await signUp(page)
  open(6, 3600)
  await page.goto('/flash-sale')
  await expect(page.getByText(/^Mở bán lúc/)).toBeVisible()
  await expect(page.getByText('Gold vào sớm 30 phút, Platinum vào sớm 2 giờ.')).toBeVisible()
  stop()

  sql(`update public.profiles set tier = 'gold', expires_at = now() + interval '9 days' where id = (select id from auth.users where email = '${email}')`)
  open(1800 + 6, 7200)
  await page.reload()
  await expect(page.getByText(/^Gói của bạn vào sớm lúc/)).toBeVisible()
  await expect(page.getByText('Gold vào sớm 30 phút')).toHaveCount(0)
  await expect(card(page, 'Tiền đi đâu hết')).toContainText('129.000đ')
  await expect(page.getByText(/^Đang mở sớm cho gói của bạn. Mở chung lúc/)).toBeVisible({ timeout: 10_000 })
  await expect(card(page, 'Tiền đi đâu hết')).toContainText('90.300đ')
  await expect(page.getByText('Còn 2 trên 2 suất vào sớm')).toHaveCount(2)
  stop()

  open(12, 3600, 5, 4)
  await addToCart(page, 'tien-di-dau-het')
  const cart = page.getByRole('dialog', { name: 'Giỏ hàng' })
  await cart.getByRole('button', { name: 'Thêm một cuốn Tiền đi đâu hết' }).click()
  await cart.getByRole('button', { name: 'Thêm một cuốn Tiền đi đâu hết' }).click()
  await expect(cart).toContainText('Giá flash sale chỉ còn 2 suất cho bạn trước giờ mở chung.')
  await expect(cart.getByRole('link', { name: 'Đặt hàng' })).toHaveCount(0)
  // The general time comes: all slots, and the same cart can be ordered.
  await expect(cart.getByRole('link', { name: 'Đặt hàng' })).toBeVisible({ timeout: 15_000 })
  await expect(cart).toContainText('90.300đ')
  await page.goto('/store/tien-di-dau-het')
  await expect(page.getByRole('main')).toContainText('còn 5 trên 5 suất, mỗi người 4 cuốn')
})

test('a book without copies left promises nothing more, and one without early slots says when', async ({ page }) => {
  const email = await signUp(page)
  sql(`update public.profiles set tier = 'gold', expires_at = now() + interval '9 days' where id = (select id from auth.users where email = '${email}')`)
  const deal = (title: string) => page.getByRole('main').getByRole('listitem').filter({ hasText: title })
  const stock = sql("select stock from public.books where id = 'noi-it-hon'")
  sql("update public.books set stock = sold where id = 'noi-it-hon'")
  try {
    // A single slot, so none of it before the sale opens to everyone.
    open(600, 7200, 1)
    await page.goto('/flash-sale')
    // No day: it is never more than two hours away, and "tomorrow" was wrong after midnight.
    await expect(deal('Tiền đi đâu hết')).toContainText(/Hết suất vào sớm, mở tiếp lúc \d\d:\d\d\./)
    await expect(deal('Tiền đi đâu hết').getByRole('button', { name: /^Thêm vào giỏ/ })).toBeVisible()
    await expect(deal('Nói ít hơn').getByRole('button', { name: /^Thêm vào giỏ/ })).toHaveCount(0)
    await expect(deal('Nói ít hơn')).toContainText('Hết hàng')
    await expect(deal('Nói ít hơn')).not.toContainText('suất')
    stop()
    open(0, 7200)
    await page.reload()
    await expect(deal('Tiền đi đâu hết')).toContainText('Còn 5 trên 5 suất')
    await expect(deal('Nói ít hơn')).toContainText('Hết hàng')
    await expect(deal('Nói ít hơn')).not.toContainText('còn bán giá thường')
  } finally {
    sql(`update public.books set stock = ${stock} where id = 'noi-it-hon'`)
  }
})

test('the last copy that goes while the sale is being asked about leaves no promise on its page', async ({ page }) => {
  const stock = sql("select stock from public.books where id = 'noi-it-hon'")
  open(0, 3600)
  const answered = page.waitForResponse('**/rpc/flash_sale')
  await page.goto('/store/noi-it-hon')
  const sale = (await (await answered).json()) as unknown
  await expect(page.getByText(/còn \d+ trên \d+ suất/)).toBeVisible()
  sql("update public.books set stock = sold where id = 'noi-it-hon'")
  try {
    // The server counts the copies that are left. This is its answer from a moment before the last one went.
    await page.route('**/rpc/flash_sale', (route) => route.fulfill({ json: sale }))
    await page.reload()
    await expect(page.getByRole('button', { name: 'Hết hàng' })).toBeDisabled()
    await page.waitForTimeout(500)
    await expect(page.getByText(/còn \d+ trên \d+ suất/)).toHaveCount(0)
  } finally {
    sql(`update public.books set stock = ${stock} where id = 'noi-it-hon'`)
  }
})

test('the bar of the site has room for a sale and a long name, and only an admin sees the way to the admin pages', async ({ page }) => {
  const email = await signUp(page)
  const user = `(select id from auth.users where email = '${email}')`
  sql(`update public.profiles set name = 'Nguyễn Thị Hoàng Phương Thảo Nguyên Anh Thư' where id = ${user}`)
  open(0, 3600)
  const bar = page.getByRole('navigation', { name: 'Chính' })
  const account = page.locator('nav[aria-label="Chính"] a[href="/account"]').first()
  for (const width of [320, 390, 768, 1024, 1279, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/store')
    await expect(account).toContainText('Nguyễn')
    await expect(page.locator('nav[aria-label="Chính"] a[href="/flash-sale"]').first()).toBeAttached()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px`).toBeLessThanOrEqual(0)
    // At least "Tài khoản" can be read wherever the link is.
    if (width >= 1024) expect((await account.boundingBox())!.width, `${width}px`).toBeGreaterThan(70)
  }
  await bar.getByRole('button', { name: 'Mở menu' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Quản trị' })).toHaveCount(0)
  sql(`insert into public.admin_users (user_id) values (${user})`)
  await page.reload()
  await bar.getByRole('button', { name: 'Mở menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Quản trị' }).click()
  await expect(page.getByRole('navigation', { name: 'Các phần quản trị' })).toBeVisible()
})

test('an admin is told when a sale opens early at once, and can then only stop it', async ({ page }) => {
  const email = await signUp(page)
  sql(`insert into public.admin_users (user_id) select id from auth.users where email = '${email}'`)
  await page.goto('/admin?tab=flash-sale')
  const field = (hours: number) => new Date(Date.now() + hours * 3_600_000).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 16).replace(' ', 'T')
  const warning = page.getByText('Lưu xong là Platinum mua được ngay và không sửa được nữa.')
  await page.getByLabel('Tên đợt').fill('Sách tối')
  await page.getByLabel('Bắt đầu').fill(field(3))
  await expect(warning).toHaveCount(0)
  await page.getByLabel('Bắt đầu').fill(field(1))
  await expect(warning).toBeVisible()
  await page.getByLabel('Kết thúc').fill(field(4))
  await page.getByRole('combobox', { name: /^Sách/ }).fill('Nói ít hơn')
  await page.getByLabel('Giá sale (đồng)').fill('98100')
  await page.getByLabel('Số suất').fill('4')
  await page.getByRole('button', { name: 'Lưu đợt sale' }).click()
  const sale = page.getByRole('article', { name: 'Sách tối' })
  await expect(sale).toContainText('Trong giờ mở sớm')
  await expect(sale.getByRole('button', { name: 'Sửa đợt Sách tối' })).toHaveCount(0)
  await sale.getByRole('button', { name: 'Dừng đợt Sách tối' }).click()
  await page.getByRole('button', { name: 'Dừng đợt này' }).click()
  await expect(sale).toContainText('Đã dừng')
})

test('the button that buys a book stays where it is when its deal arrives', async ({ browser }) => {
  open(0, 3600)
  for (const width of [390, 768, 1280]) {
    const context = await browser.newContext({ baseURL: 'http://localhost:4173', viewport: { width, height: width === 768 ? 1024 : 800 }, hasTouch: width < 1000, reducedMotion: 'reduce' })
    const page = await context.newPage()
    let send = () => {}
    const wanted = new Promise<void>((resolve) => (send = resolve))
    await page.route('**/rpc/flash_sale', async (route) => {
      await wanted
      await route.continue()
    })
    await page.goto('/store/tien-di-dau-het')
    await page.evaluate(() => Promise.allSettled([...document.fonts].map((font) => font.load())))
    const place = () => page.getByRole('button', { name: 'Thêm vào giỏ' }).evaluate((button) => [button.getBoundingClientRect().left, button.getBoundingClientRect().top].map(Math.round))
    const before = await place()
    await expect(page.locator('.book-hero-price')).toHaveText('129.000đ')
    send()
    await expect(page.locator('.book-hero-price')).toContainText('90.300đ')
    await expect(page.getByText('−30%').first()).toBeVisible()
    expect(await place(), `${width}px`).toEqual(before)
    await context.close()
  }
})

test('the form of a sale goes when that sale is stopped, and names a book that is hidden now', async ({ page }) => {
  const email = await signUp(page)
  sql(`insert into public.admin_users (user_id) select id from auth.users where email = '${email}'`)
  open(86_400, 90_000)
  sql(`update public.books set is_active = false where id = 'noi-it-hon'`)
  try {
    await page.goto('/admin?tab=flash-sale')
    await page.getByRole('button', { name: 'Sửa đợt Giờ vàng' }).click()
    await expect(page.getByRole('heading', { name: 'Sửa đợt Giờ vàng' })).toBeVisible()
    const chosen = () => page.getByRole('combobox', { name: /^Sách/ }).evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value).sort())
    await expect.poll(chosen).toEqual(['Nói ít hơn', 'Tiền đi đâu hết'])
    await expect(page.getByText('Nói ít hơn đang ẩn khỏi cửa hàng. Chọn cuốn khác hoặc bỏ dòng này.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Bỏ Nói ít hơn' })).toBeVisible()
    await page.getByRole('button', { name: 'Dừng đợt Giờ vàng' }).click()
    await page.getByRole('button', { name: 'Dừng đợt này' }).click()
    await expect(page.getByText('Đã dừng đợt Giờ vàng.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Mở đợt flash sale' })).toBeVisible()
    await expect(page.getByLabel('Tên đợt')).toHaveValue('')

    // The same books again, for another time.
    await page.getByRole('button', { name: 'Nhân bản đợt Giờ vàng' }).first().click()
    await expect(page.getByRole('heading', { name: 'Mở đợt flash sale' })).toBeVisible()
    await expect(page.getByLabel('Tên đợt')).toBeFocused()
    await expect.poll(chosen).toEqual(['Nói ít hơn', 'Tiền đi đâu hết'])
    await expect(page.getByText('Nói ít hơn đang ẩn khỏi cửa hàng.')).toBeVisible()
    await expect(page.getByLabel('Giá sale (đồng)').first()).toHaveValue('98100')
    await expect(page.getByLabel('Số suất').first()).toHaveValue('5')
    for (const name of ['Bắt đầu', 'Kết thúc']) await expect(page.getByLabel(name)).toHaveValue('')
    await page.getByRole('button', { name: 'Bỏ Nói ít hơn' }).click()
    await page.getByLabel('Tên đợt').fill('Giờ vàng lần hai')
    await page.getByLabel('Bắt đầu').fill(new Date(Date.now() + 48 * 3_600_000).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 16).replace(' ', 'T'))
    await page.getByLabel('Kết thúc').fill(new Date(Date.now() + 50 * 3_600_000).toLocaleString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).slice(0, 16).replace(' ', 'T'))
    await page.getByRole('button', { name: 'Lưu đợt sale' }).click()
    await expect(page.getByRole('article', { name: 'Giờ vàng lần hai' })).toContainText('Sắp mở')
    await expect(page.getByRole('article', { name: 'Giờ vàng', exact: true }).first()).toContainText('Đã dừng')
  } finally {
    sql(`update public.books set is_active = true where id = 'noi-it-hon'`)
  }
})

test('a sale that ends at checkout is explained, and the next press orders at the normal price', async ({ page }) => {
  await signUp(page)
  open(0, 3600)
  await addToCart(page, 'tien-di-dau-het')
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await expect(total(page)).toHaveText('105.300đ')
  stop()
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Giá vừa thay đổi')
  await expect(total(page)).toHaveText('144.000đ')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Dự kiến nhận từ')).toBeVisible()
})

test('a cart with more copies than slots says so before the order', async ({ page }) => {
  await signUp(page)
  open(0, 3600, 5, 1)
  await addToCart(page, 'noi-it-hon')
  const cart = page.getByRole('dialog', { name: 'Giỏ hàng' })
  await cart.getByRole('button', { name: 'Thêm một cuốn Nói ít hơn' }).click()
  await expect(cart).toContainText('Giá flash sale chỉ còn 1 suất cho bạn.')
  await expect(cart.getByRole('link', { name: 'Đặt hàng' })).toHaveCount(0)
  await cart.getByRole('button', { name: 'Giảm còn 1' }).click()
  await expect(cart.getByRole('link', { name: 'Đặt hàng' })).toBeVisible()
  await expect(cart).toContainText('98.100đ')
})

test('the narrowest cards have room for both prices and the heart', async ({ page }) => {
  open(0, 3600)
  await page.setViewportSize({ width: 320, height: 700 })
  for (const path of ['/flash-sale', '/', '/store', '/store/tien-di-dau-het']) {
    await page.goto(path)
    await expect(page.getByText('90.300đ').first()).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0)
  }
  await page.goto('/flash-sale')
  await expect(card(page, 'Tiền đi đâu hết')).toBeVisible()
  expect(await heartIsCovered(page, 'Tiền đi đâu hết')).toBe(false)
})

test.describe('with a finger', () => {
  test.use({ hasTouch: true })

  test('large and small cards have room for both prices and the heart, and so has the page of the book', async ({ page }) => {
    open(0, 3600)
    // The second of its category stands in the narrow place, the first of the other in the wide one.
    for (const width of [360, 390]) {
      await page.setViewportSize({ width, height: 800 })
      for (const [category, title] of [['ky-nang', 'Nói ít hơn'], ['kinh-te', 'Tiền đi đâu hết']]) {
        await page.goto(`/store?category=${category}`)
        await expect(card(page, title)).toContainText(/−\d+%/)
        expect(await heartIsCovered(page, title), `${title} at ${width}px`).toBe(false)
        const outside = await card(page, title).evaluate((article) =>
          [...article.querySelectorAll('a p')].filter((line) => {
            const words = document.createRange()
            words.selectNodeContents(line)
            return words.getBoundingClientRect().right > article.getBoundingClientRect().right
          }).length,
        )
        expect(outside, `${title} at ${width}px`).toBe(0)
      }
    }
    await page.goto('/store/tien-di-dau-het')
    await expect(page.locator('.book-hero-price')).toContainText('90.300đ')
    for (const width of [390, 412, 430]) {
      await page.setViewportSize({ width, height: 800 })
      const middle = (name: string) => page.locator('.book-hero').getByRole('button', { name }).evaluate((button) => (button.getBoundingClientRect().top + button.getBoundingClientRect().bottom) / 2)
      expect(await middle('vào yêu thích'), `${width}px`).toBeCloseTo(await middle('Thêm vào giỏ'), 0)
    }
  })
})

for (const [device, screen] of [
  ['a computer', {}],
  ['a phone', { viewport: { width: 390, height: 844 }, hasTouch: true }],
] as const) {
  test.describe(`with motion, on ${device}`, () => {
    test.use({ ...screen, contextOptions: { reducedMotion: 'no-preference' } })

    test('the strip on the home page comes and goes without moving the shelf under it', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('.featured')).toBeAttached()
      await expect(page.locator('html')).toHaveClass(/lenis/)
      await page.evaluate(() => document.fonts.ready)
      /** Where the first book stands at the moment the shelf reaches the top of the window. */
      const shelf = async () => {
        await page.evaluate(() => {
          const section = document.querySelector('.featured')!
          window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - document.querySelector('header')!.offsetHeight + 4)
        })
        await page.waitForTimeout(700)
        return page.locator('.featured-list > li').first().evaluate((book) => Math.round(book.getBoundingClientRect().left))
      }
      const before = await shelf()
      open(0, 3600)
      await comeBack(page)
      await expect(strip(page)).toContainText('90.300đ')
      expect(Math.abs((await shelf()) - before)).toBeLessThan(15)
      await strip(page).evaluate((section) => window.scrollTo(0, section.getBoundingClientRect().top + window.scrollY - 100))
      await expect(page.locator('header')).toHaveCSS('background-color', 'rgb(38, 43, 99)')
      stop()
      await comeBack(page)
      await expect(strip(page)).toHaveCount(0)
      expect(Math.abs((await shelf()) - before)).toBeLessThan(15)
    })
  })
}

test('on a phone the sale that is running can be stopped without scrolling', async ({ page }) => {
  const email = await signUp(page)
  sql(`insert into public.admin_users (user_id) select id from auth.users where email = '${email}'`)
  open(0, 3600)
  // A later one stands below it.
  sql(`insert into public.flash_sales (title, starts_at, ends_at) values ('Tuần sau', now() + interval '7 days', now() + interval '8 days')`)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/admin?tab=flash-sale')
  await expect(page.getByRole('button', { name: 'Dừng đợt Giờ vàng' }).first()).toBeInViewport({ ratio: 1 })
  await expect(page.getByLabel('Tên đợt')).toBeHidden()
  await page.getByRole('button', { name: 'Mở đợt mới' }).click()
  await expect(page.getByLabel('Tên đợt')).toBeFocused()
  await expect(page.getByLabel('Tên đợt')).toBeInViewport()
})
