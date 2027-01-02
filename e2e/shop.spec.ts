import { expect, test, type Page } from '@playwright/test'
import { books } from '../src/data/books'
import { chooseAccount } from './chooseAccount'

const cart = (page: Page) => page.getByRole('dialog', { name: 'Giỏ hàng' })

/** Linh is on the free tier without points, so the prices stay as they are. */
async function addToCart(page: Page, slug: string) {
  await chooseAccount(page, 'Linh')
  await page.goto(`/store/${slug}`)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(cart(page)).toBeVisible()
}

test('find a book, use a code, order, and reload the order', async ({ page }) => {
  await chooseAccount(page, 'Linh')
  await page.goto('/')
  await page.getByRole('link', { name: 'KHÁM PHÁ CỬA HÀNG' }).click()
  // The new page gives the focus to its heading, which must not happen while the text is being typed.
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.getByLabel('Tìm theo tên, tác giả hoặc thể loại').fill('lap trinh')
  await expect(page.getByRole('status').filter({ hasText: 'cuốn' })).toHaveText('1 cuốn')
  await page.getByRole('link', { name: /Lập trình từ con số không/ }).click()
  // Not the button under the book in the store, which is still there for a moment.
  await page.getByRole('button', { name: 'Thêm vào giỏ', exact: true }).click()
  await cart(page).getByRole('link', { name: 'Đặt hàng' }).click()

  await page.getByLabel('Mã giảm giá').fill('newmember')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(page.getByText('Đã áp dụng NEWMEMBER.')).toBeVisible()

  // The address of the account is there, so nothing offers to write over it.
  await expect(page.getByLabel('Địa chỉ')).not.toHaveValue('')
  await expect(page.getByRole('button', { name: 'Điền thông tin mẫu' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).dblclick()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đã ghi nhận đơn minh họa')
  await expect(page.getByText('159.000đ')).toBeVisible()

  await page.reload()
  await expect(page.getByText('159.000đ')).toBeVisible()
  await expect(page.getByRole('button', { name: /Giỏ hàng/ })).toContainText('0')

  await page.goto('/store/lap-trinh-tu-con-so-khong')
  await expect(page.getByText('Còn 9 cuốn')).toBeVisible()
})

test('several books go into the cart from the list, by mouse and by keyboard', async ({ page }) => {
  const book = (title: string) => page.getByRole('listitem').filter({ has: page.getByRole('article').filter({ hasText: title }) })
  const cart = page.getByRole('button', { name: /^Giỏ/ })
  for (const width of [320, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/store')
    await expect(page.getByRole('article')).toHaveCount(24)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${width}px`).toBeLessThanOrEqual(0)
    const heights = await page.getByRole('button', { name: /^Thêm vào giỏ/ }).evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height))
    // One of the books is sold out, and has no button.
    expect(heights).toHaveLength(23)
    expect(Math.min(...heights), `${width}px`).toBeGreaterThanOrEqual(44)
    // The sold-out one stands in line with the book beside it.
    const title = (name: string) => page.getByRole('heading', { name, exact: true }).evaluate((one) => Math.round(one.getBoundingClientRect().top))
    expect(await title('Tắt đèn'), `${width}px`).toBe(await title('Chí Phèo'))
  }
  for (const title of ['Số đỏ', 'Truyện Kiều', 'Giông tố']) await book(title).getByRole('button', { name: `Thêm vào giỏ, ${title}` }).click()
  const fourth = book('Lục Vân Tiên').getByRole('button', { name: /^Thêm vào giỏ/ })
  await fourth.focus()
  await page.keyboard.press('Enter')
  await expect(cart).toContainText('4')
  await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toBeHidden()
  await expect(page).toHaveURL('/store')
  await expect(book('Lục Vân Tiên').getByRole('button', { name: /^Trong giỏ: 1/ })).toBeFocused()
  await book('Số đỏ').getByRole('button', { name: /^Trong giỏ: 1/ }).click()
  await expect(cart).toContainText('5')

  // The only copy there is.
  const last = book('Máy tính nghĩ gì').getByRole('button')
  await last.filter({ hasText: 'Thêm vào giỏ' }).click()
  await expect(last.filter({ hasText: 'Trong giỏ: 1' })).toBeDisabled()
})

test('the magnifier leads to the search field, from anywhere', async ({ page }) => {
  const field = page.getByRole('searchbox')
  await page.goto('/')
  await page.getByRole('link', { name: 'Tìm sách', exact: true }).click()
  await expect(field).toBeFocused()
  await expect(page).toHaveURL('/store#tim')
  await page.keyboard.type('tam ly')
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(field).toBeFocused()

  // From further down on the same page, and not under the bar.
  await page.goto('/store?category=van-hoc')
  await page.evaluate(() => scrollTo(0, 1200))
  await page.getByRole('link', { name: 'Tìm sách', exact: true }).click()
  await expect(field).toBeFocused()
  const bar = (await page.getByRole('banner').boundingBox())!
  await expect.poll(async () => (await field.boundingBox())!.y).toBeGreaterThanOrEqual(bar.height)
})

test('the filters are taken off with one press, which keeps the keyboard on the page', async ({ page }) => {
  await page.goto('/store')
  const clear = page.getByRole('button', { name: 'Xóa bộ lọc' })
  await expect(clear).toHaveCount(0)
  await page.getByRole('searchbox').fill('so do')
  // Not `check()`, which looks at once: the box changes together with the covers, a moment later.
  await page.getByLabel('Chỉ sách còn hàng').click()
  await expect(page.getByLabel('Chỉ sách còn hàng')).toBeChecked()
  await expect(page.getByRole('article')).toHaveCount(1)
  await clear.press('Enter')
  await expect(page.getByRole('article')).toHaveCount(24)
  await expect(page).toHaveURL('/store')
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(clear).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  // Also when nothing fits.
  await page.getByRole('searchbox').fill('không có đâu')
  await expect(page.getByRole('heading', { name: 'Không có cuốn nào khớp' })).toBeVisible()
  await clear.click()
  await expect(page.getByRole('article')).toHaveCount(24)
})

test('the menu of a wide screen has every part of the site', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Mở menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await expect(menu.getByRole('link')).toHaveText(['Cửa hàng', 'Yêu thích', 'Voucher', 'Flash sale', 'Trợ lý tìm sách', 'Ebook', 'Sổ đọc', 'Câu lạc bộ', 'Thành viên', 'Tài khoản'])
  await menu.getByRole('link', { name: 'Trợ lý tìm sách' }).click()
  await expect(page).toHaveURL('/assistant')
  await expect(menu).toBeHidden()
})

test('sold-out books and stock limits', async ({ page }) => {
  await page.goto('/store/tat-den')
  await expect(page.getByRole('button', { name: 'Hết hàng' })).toBeDisabled()

  await addToCart(page, 'may-tinh-nghi-gi')
  await expect(page.getByRole('button', { name: 'Thêm một cuốn Máy tính nghĩ gì' })).toBeDisabled()
})

test('a drawer closes by a press beside it or Escape, not by a selection that ends beside it', async ({ page }) => {
  await page.goto('/store')
  const open = () => page.getByRole('button', { name: /Giỏ hàng/ }).click()
  await open()
  const heading = (await cart(page).getByRole('heading', { name: 'Giỏ hàng' }).boundingBox())!
  await page.mouse.move(heading.x + heading.width - 2, heading.y + heading.height / 2)
  await page.mouse.down()
  await page.mouse.move(40, 400, { steps: 5 })
  await page.mouse.up()
  // Closing would take a moment.
  await page.waitForTimeout(300)
  await expect(cart(page)).toBeVisible()
  await page.mouse.click(40, 400)
  await expect(cart(page)).toBeHidden()
  await open()
  await page.keyboard.press('Escape')
  await expect(cart(page)).toBeHidden()
})

test('a cart with more than an order takes says so before the form is filled in', async ({ page }) => {
  await chooseAccount(page, 'Linh')
  const items = ['so-do', 'chi-pheo', 'giong-to', 'truyen-kieu'].map((bookId) => ({ bookId, quantity: Math.min(8, books.find(({ id }) => id === bookId)!.stock) }))
  const count = items.reduce((sum, { quantity }) => sum + quantity, 0)
  expect(count).toBe(30)
  await page.evaluate((cart) => {
    const shop = JSON.parse(localStorage.getItem('bookworld:shop:v2')!) as object
    localStorage.setItem('bookworld:shop:v2', JSON.stringify({ ...shop, cart }))
  }, items)
  await page.goto('/store/noi-it-hon')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await expect(cart(page)).toContainText('Mỗi đơn có tối đa 30 cuốn.')
  await expect(cart(page).getByRole('link', { name: 'Đặt hàng' })).toHaveCount(0)
  await page.goto('/checkout')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Mỗi đơn có tối đa 30 cuốn.')
  await page.getByRole('button', { name: 'Mở giỏ hàng' }).click()
  await cart(page).getByRole('button', { name: 'Xóa Nói ít hơn khỏi giỏ' }).click()
  await expect(cart(page).getByRole('link', { name: 'Đặt hàng' })).toBeVisible()
  await expect(page.getByText('Mỗi đơn có tối đa 30 cuốn.')).toHaveCount(0)
})

test.describe('someone in New York', () => {
  test.use({ timezoneId: 'America/New_York' })
  test('an order shows the day in Vietnam, and a long link stays inside the page', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-30T19:00:00Z'))
    await page.setViewportSize({ width: 390, height: 844 })
    await addToCart(page, 'so-do')
    await page.goto('/checkout')
    await page.getByLabel('Ghi chú (không bắt buộc)').fill(`https://maps.example.com/${'x'.repeat(150)}`)
    await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đã ghi nhận đơn minh họa')
    await expect(page.getByText(/^Mã đơn/)).toContainText('02:00 31 tháng 12, 2026')
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })
})

test('refused codes explain why and keep the total', async ({ page }) => {
  await addToCart(page, 'so-do')
  await page.goto('/checkout')
  const code = page.getByLabel('Mã giảm giá')
  await code.fill('SAI')
  await code.press('Enter')
  await expect(page.getByText('Không có mã này.')).toBeVisible()
  await code.fill('NEWMEMBER')
  await code.press('Enter')
  await expect(page.getByText('cần tổng tiền hàng từ 150.000đ')).toBeVisible()
  await expect(page.locator('dd').last()).toHaveText('89.000đ')
})

test('invalid recipient details are explained and focused', async ({ page }) => {
  await addToCart(page, 'so-do')
  await page.goto('/checkout')
  await page.getByLabel('Họ tên').fill('')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Nhập họ tên người nhận.')).toBeVisible()
  await expect(page.getByLabel('Họ tên')).toBeFocused()
})

test('Back restores filters and scroll position', async ({ page }) => {
  await page.goto('/store')
  await page.getByRole('button', { name: 'Văn học' }).click()
  await expect(page).toHaveURL(/category=van-hoc/)
  await page.evaluate(() => window.scrollTo(0, 500))
  await page.waitForTimeout(200)
  await page.getByRole('link', { name: /Giông tố/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Giông tố')
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.goBack()
  await expect(page.getByRole('button', { name: 'Văn học' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(300)
})

test('a full page load does not reuse the scroll position of another page', async ({ page }) => {
  await page.goto('/store')
  await page.evaluate(() => window.scrollTo(0, 900))
  await page.goto('/store/so-do')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Số đỏ')
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('two tabs share the cart and the last copy is sold once', async ({ page, context }) => {
  const other = await context.newPage()
  await other.goto('/store')
  await addToCart(page, 'may-tinh-nghi-gi')
  await expect(other.getByRole('button', { name: /Giỏ hàng/ })).toContainText('1')

  for (const tab of [page, other]) {
    await tab.goto('/checkout')
    await expect(tab.getByRole('button', { name: 'Xác nhận đơn minh họa' })).toBeVisible()
  }
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page).toHaveURL(/\/order\//)
  await expect(other.getByText('Giỏ hàng đang trống')).toBeVisible()
})

test('resetting demo data restores stock and clears orders', async ({ page }) => {
  await addToCart(page, 'may-tinh-nghi-gi')
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page).toHaveURL(/\/order\//)
  const orderUrl = page.url()

  await page.goto('/store/may-tinh-nghi-gi')
  await expect(page.getByRole('button', { name: 'Hết hàng' })).toBeDisabled()
  await page.getByRole('button', { name: 'Đặt lại dữ liệu demo' }).click()
  await page.getByRole('button', { name: 'Đặt lại dữ liệu', exact: true }).click()
  await expect(page.getByText('Còn 1 cuốn')).toBeVisible()

  await page.goto(orderUrl)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Không tìm thấy trang này')
})

test('a press right after Escape opens the cart again', async ({ page }) => {
  await page.goto('/store/so-do')
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).press('Enter')
  await expect(cart(page)).toBeVisible()
  // Both at once: the browser tells of the closing only after the second one.
  await Promise.all([page.keyboard.press('Escape'), page.keyboard.press('Enter')])
  await page.waitForTimeout(300)
  await expect(cart(page)).toBeVisible()
  await expect(cart(page)).toContainText('178.000đ')
})

test('the whole purchase works with the keyboard', async ({ page }) => {
  await chooseAccount(page, 'Linh')
  await page.goto('/store/so-do')
  const add = page.getByRole('button', { name: 'Thêm vào giỏ' })
  await add.focus()
  await page.keyboard.press('Enter')
  await expect(cart(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(cart(page)).toBeHidden()
  await expect(add).toBeFocused()

  await page.keyboard.press('Enter')
  await cart(page).getByRole('link', { name: 'Đặt hàng' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.getByLabel('Ghi chú').focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/order\//)
})

test('damaged saved data is replaced and reported', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bookworld:shop:v2', '{hỏng'))
  await page.goto('/store')
  await expect(page.getByRole('alert')).toContainText('bị hỏng')
})

test('a tab from an older release reloads once, then shows an error', async ({ page }) => {
  await page.route('**/assets/StorePage-*.js', (route) => route.fulfill({ status: 404 }))
  await page.goto('/')
  let loads = 0
  page.on('load', () => (loads += 1))
  const open = page.getByRole('link', { name: 'KHÁM PHÁ CỬA HÀNG' })

  await open.click()
  await expect.poll(() => loads).toBe(1)
  await open.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trang chưa tải được')
  expect(loads).toBe(1)
})

for (const width of [320, 390, 768, 1024, 1280, 1440]) {
  test(`no page scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await addToCart(page, 'so-do')
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Thêm Số đỏ vào yêu thích' }).click()
    for (const path of ['/', '/store', '/favorites', '/vouchers', '/flash-sale', '/store/ha-noi-bam-sau-pho-phuong', '/checkout', '/account', '/membership', '/tracker', '/assistant', '/ebook', '/ebook/truyen-kieu', '/ebook/thach-lam-ba-truyen-ngan', '/khong-co']) {
      await page.goto(path)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(0)
    }
  })
}

test('filters changed one after another all count, without errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/store')
  await expect(page.getByRole('article')).toHaveCount(24)
  // Clicked inside the page, because Playwright would wait for each picture transition to end.
  await page.evaluate(async () => {
    const buttons = [...document.querySelectorAll<HTMLElement>('[aria-label="Lọc theo tâm trạng"] button')]
    for (const item of [...buttons, buttons[0], document.querySelector<HTMLElement>('input[type=checkbox]')!]) {
      item.click()
      await new Promise((resolve) => setTimeout(resolve, 30))
    }
  })
  await expect(page).toHaveURL('/store?mood=cham-lai&con-hang=1')
  await expect(page.getByRole('checkbox', { name: 'Chỉ sách còn hàng' })).toBeChecked()
  await page.waitForTimeout(600)
  expect(errors).toEqual([])
})

for (const [device, screen] of [
  ['a computer', { viewport: { width: 1280, height: 800 } }],
  ['a phone', { viewport: { width: 390, height: 844 }, hasTouch: true }],
] as const) {
  test(`a cover travels from the store to its book and back to the same place, on ${device}`, async ({ browser }) => {
    const context = await browser.newContext({ ...screen, reducedMotion: 'no-preference' })
    const page = await context.newPage()
    await page.addInitScript(() => {
      const start = document.startViewTransition.bind(document)
      const seen: string[] = []
      Object.assign(window, { seen })
      document.startViewTransition = ((update: ViewTransitionUpdateCallback) => {
        const transition = start(update)
        void transition.ready.then(
          () => seen.push(...document.getAnimations().map((animation) => (animation.effect as KeyframeEffect).pseudoElement ?? '')),
          (error: Error) => seen.push(`failed: ${error.message}`),
        )
        return transition
      }) as typeof document.startViewTransition
    })
    const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen.splice(0).join(' '))
    await page.goto('/store')
    await page.getByRole('button', { name: 'Kinh tế', exact: true }).click()
    await expect(page.getByRole('article')).toHaveCount(3)
    await expect.poll(seen).toContain('cover-kinh-te-hoc-o-cho')
    await page.getByRole('button', { name: 'Kinh tế', exact: true }).click()
    await expect(page.getByRole('article')).toHaveCount(24)
    const book = page.getByRole('link', { name: /Nói ít hơn/ })
    await book.scrollIntoViewIfNeeded()
    await page.waitForTimeout(600)
    const place = await page.evaluate(() => window.scrollY)
    await seen()
    await book.click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nói ít hơn')
    await expect.poll(seen).toContain('::view-transition-group(cover-noi-it-hon)')
    // Long enough for Lenis to have measured this shorter page.
    await page.waitForTimeout(400)
    await page.goBack()
    await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - place)).toBeLessThan(3)
    await context.close()
  })
}

test('without a flash sale its page offers books and the vouchers', async ({ page }) => {
  await page.goto('/flash-sale')
  await expect(page.getByText('Hiện chưa có đợt flash sale nào.')).toBeVisible()
  const main = page.getByRole('main')
  await expect(main.getByRole('article')).toHaveCount(4)
  await expect(main.getByText('Hết hàng')).toHaveCount(0)
  await main.getByRole('button', { name: /^Thêm vào giỏ/ }).first().click()
  await expect(page.getByRole('button', { name: /^Giỏ hàng/ })).toContainText('1')
  await main.getByRole('link', { name: 'Voucher' }).click()
  await expect(page).toHaveURL('/vouchers')
})
