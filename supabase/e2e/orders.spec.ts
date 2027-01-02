import { expect, test, type Page } from '@playwright/test'
import { sql } from '../tests/helpers.ts'
import { addToCart } from './addToCart.ts'
import { signUp } from './signUp.ts'

const total = (page: Page) => page.locator('dd').last()
const fee = (page: Page) => page.locator('dt', { hasText: 'Giao hàng' }).locator('+ dd')
const left = (id: string) => Number(sql(`select stock - sold from public.books where id = '${id}'`))

test('a customer uses a code, pays the pretend transfer, and cancels', async ({ page }) => {
  await signUp(page)
  const before = left('luc-van-tien')
  await addToCart(page, 'luc-van-tien')
  await expect(page.getByText('Chưa gồm phí giao hàng, tính theo nơi nhận.')).toBeVisible()
  await page.getByRole('link', { name: 'Đặt hàng' }).click()

  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByLabel('Họ tên')).toBeFocused()
  await expect(fee(page)).toHaveText('Chưa tính')
  await page.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await expect(fee(page)).toHaveText('15.000đ')
  await page.getByLabel('Tỉnh, thành phố').selectOption('')
  await expect(fee(page)).toHaveText('Chưa tính')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByLabel('Tỉnh, thành phố')).toBeFocused()
  await expect(page.getByText('Chọn tỉnh hoặc thành phố.', { exact: true })).toBeVisible()

  await page.getByLabel('Tỉnh, thành phố').selectOption('Đà Nẵng')
  await expect(page.getByText('Giao tới Miền Trung và Tây Nguyên: 35.000đ')).toContainText('Mua thêm 425.000đ')
  await expect(total(page)).toHaveText('110.000đ')

  const code = page.getByLabel('Mã giảm giá')
  await code.fill('khongco')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(page.getByText('Không có mã này. Kiểm tra lại chính tả.')).toBeVisible()
  await code.fill('newmember')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(page.getByText('NEWMEMBER cần tổng tiền hàng từ 150.000đ.')).toBeVisible()
  await code.fill('book10')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await expect(page.getByText('Đã áp dụng BOOK10.')).toBeVisible()
  await expect(total(page)).toHaveText('102.500đ')

  await page.getByLabel('Chuyển khoản QR (mô phỏng)').check()
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByRole('heading', { name: 'Chuyển khoản 102.500đ' })).toBeVisible()
  expect(left('luc-van-tien')).toBe(before - 1)
  await page.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' }).click()
  await expect(page.getByText('Đã thanh toán (mô phỏng)', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Chuyển khoản/ })).toBeHidden()

  await page.reload()
  await expect(page.locator('address')).toContainText('1 Đường Minh Họa, Phường Minh Họa, Đà Nẵng')
  await expect(page.getByText('Mua với gói Free')).toBeVisible()
  await page.getByRole('button', { name: 'Hủy đơn', exact: true }).click()
  await page.getByRole('button', { name: 'Giữ đơn' }).click()
  await page.getByRole('button', { name: 'Hủy đơn', exact: true }).click()
  await page.getByRole('button', { name: 'Hủy đơn này' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đơn đã hủy')
  await expect(page.getByText('Bạn đã hủy đơn, tiền đã hoàn (mô phỏng)')).toBeVisible()
  // No points to look forward to.
  await expect(page.getByText('Mua với gói Free')).toHaveCount(0)
  expect(left('luc-van-tien')).toBe(before)
})

test('the page of a book says what delivery costs from, as the tier has it', async ({ page }) => {
  const fee = page.getByText('Chưa gồm phí giao hàng')
  await page.goto('/store/chi-pheo')
  await expect(fee).toContainText('Chưa gồm phí giao hàng (từ 15.000đ, miễn phí từ 300.000đ, tùy nơi nhận)')
  const email = await signUp(page)
  for (const [tier, words] of [['gold', '(từ 15.000đ, miễn phí từ 120.000đ, tùy nơi nhận)'], ['platinum', '(miễn phí với gói Platinum)']]) {
    sql(`update public.profiles set tier = '${tier}', expires_at = now() + interval '9 days' where id = (select id from auth.users where email = '${email}')`)
    await page.goto('/store/chi-pheo')
    await expect(fee).toContainText(`Chưa gồm phí giao hàng ${words}`)
  }
  // Without the fees the sentence is right all the same.
  await page.route('**/rest/v1/shipping_zones**', (route) => route.abort())
  await page.goto('/store/chi-pheo')
  await expect(fee).toBeVisible()
  await page.waitForTimeout(1500)
  await expect(page.getByText('(từ 15.000đ')).toBeHidden()
})

test('what a customer types at checkout survives a slow account', async ({ page }) => {
  await signUp(page)
  await page.route('**/rpc/get_my_shop', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2500))
    await route.continue()
  })
  // Added before the account is known, so the cart already has a book when checkout opens.
  await addToCart(page, 'gio-dau-mua')
  await page.getByRole('link', { name: 'Đặt hàng' }).click()
  await page.getByLabel('Họ tên').fill('Người Gõ Nhanh')
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  // Time for a form that starts over to do so.
  await page.waitForTimeout(500)
  await expect(page.getByLabel('Họ tên')).toHaveValue('Người Gõ Nhanh')
})

test('an order whose answer gets lost on the way is shown all the same', async ({ page }) => {
  await signUp(page)
  await addToCart(page, 'giong-to')
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await page.route('**/rpc/place_order', async (route) => {
    await route.fetch()
    await route.abort()
  })
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đã ghi nhận đơn minh họa')
  const id = page.url().split('/').at(-1)!
  expect(sql(`select count(*) from public.orders where user_id = (select user_id from public.orders where id = '${id}')`)).toBe('1')
})

test('a book that the phone adds during checkout on the computer stays in the cart', async ({ page }) => {
  const email = await signUp(page)
  await addToCart(page, 'giong-to')
  await page.goto('/checkout')
  await page.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await expect(page.getByLabel('Tỉnh, thành phố')).toHaveValue('ha-noi')
  sql(`insert into public.cart_items (user_id, book_id, quantity) select id, 'chi-pheo', 1 from auth.users where email = '${email}'`)
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đã ghi nhận đơn minh họa')
  await expect(page.getByRole('button', { name: /^Giỏ/ })).toContainText('1')
  expect(sql(`select string_agg(book_id, ' ') from public.cart_items c join auth.users u on u.id = c.user_id where u.email = '${email}'`)).toBe('chi-pheo')
})

test('the parcel is followed to the door', async ({ page }) => {
  await signUp(page)
  await addToCart(page, 'ha-noi-bam-sau-pho-phuong')
  // Held back until the test lets it go: a slow browser would outlast any number of seconds.
  let send = () => {}
  const wanted = new Promise<void>((resolve) => (send = resolve))
  await page.route('**/rest/v1/provinces**', async (route) => {
    await wanted
    await route.continue()
  })
  await page.goto('/checkout')
  // The sample is enough for an order, also when it is asked for before the list of provinces is there.
  await page.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await expect(page.getByLabel('Tỉnh, thành phố')).toContainText('Đang tải…')
  send()
  await expect(page.getByLabel('Tỉnh, thành phố')).toHaveValue('ha-noi')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Dự kiến nhận từ')).toBeVisible()
  await expect(page.locator('[aria-current=step]')).toHaveText('Chờ xác nhận')
  const id = page.url().split('/').at(-1)!

  sql(`update public.orders set status = 'shipping', tracking_code = 'BWX' || lpad(floor(random() * 1e9)::bigint::text, 9, '0') where id = '${id}';
    insert into public.order_events (order_id, status, payment_status, step, actor, note) values
      ('${id}', 'confirmed', 'unpaid', null, 'admin', ''), ('${id}', 'shipping', 'unpaid', null, 'admin', ''),
      ('${id}', 'shipping', 'unpaid', 'attempt_failed', 'admin', 'Khách vắng nhà')`)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đơn đang trên đường')
  await expect(page.locator('[aria-current=step]')).toHaveText('Đang giao')
  await expect(page.getByText(/^BWX\d{9}$/)).toBeVisible()
  await expect(page.getByText('Phát không thành: Khách vắng nhà')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Hủy đơn', exact: true })).toHaveCount(0)
})

test('a book added on the server can be found and bought, and hidden again', async ({ page }) => {
  sql(`delete from public.order_items where book_id = 'nui-lua'; delete from public.books where id = 'nui-lua';
    insert into public.books (id, title, author, description, category, mood, price, stock, cover) values ('nui-lua', 'Núi lửa dưới chân',
      'Người Mới', 'Dung nham và những ngôi làng ở lại.', 'khoa-hoc', 'cham-lai', 120000, 3,
      '{"background":"#ff7a59","foreground":"#14162b","layout":"circle"}')`)
  try {
    await signUp(page)
    await page.goto('/')
    // More than the 24 of the seed. Not exactly 25: the test of the admin pages adds a book of its own meanwhile.
    await expect(page.getByText(/^2[5-9] cuốn sách để bạn chọn/).filter({ visible: true })).toBeVisible()
    await page.goto('/store?category=khoa-hoc')
    await expect(page.getByRole('article')).toHaveCount(3)
    await addToCart(page, 'nui-lua')
    // The browser knows this book only after the catalogue arrives, and must not drop it before that.
    await page.route('**/rest/v1/books**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1200))
      await route.continue()
    })
    await page.goto('/store/so-do')
    await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
    await expect(page.getByRole('dialog', { name: 'Giỏ hàng' }).getByText('Núi lửa dưới chân').first()).toBeVisible()
    await page.unroute('**/rest/v1/books**')

    sql("update public.books set is_active = false where id = 'nui-lua'")
    await page.goto('/store/nui-lua')
    await expect(page.getByRole('button', { name: 'Không còn bán' })).toBeDisabled()
    await page.getByRole('button', { name: /^Giỏ/ }).click()
    await expect(page.getByText('Cuốn này không còn bán.')).toBeVisible()
    await page.getByRole('button', { name: 'Bỏ khỏi giỏ' }).click()
    await expect(page.getByRole('link', { name: 'Đặt hàng' })).toBeVisible()
    await page.goto('/store')
    await expect(page.getByRole('article').filter({ hasText: 'Số đỏ' })).toBeVisible()
    await expect(page.getByRole('article').filter({ hasText: 'Núi lửa dưới chân' })).toHaveCount(0)
  } finally {
    sql("delete from public.books where id = 'nui-lua'")
  }
})

test('a cancelled order goes into the cart again, as far as the books are there', async ({ page }) => {
  const email = await signUp(page)
  sql(`update public.profiles set name = 'An', phone = '0900 000 001', address = '12 Phố Minh Họa', ward = 'Hoàn Kiếm', province_id = 'ha-noi'
    where id = (select id from auth.users where email = '${email}')`)
  for (const slug of ['giong-to', 'chi-pheo', 'kinh-te-hoc-o-cho']) await addToCart(page, slug)
  await page.goto('/checkout')
  await expect(page.getByLabel('Số nhà, tên đường')).toHaveValue('12 Phố Minh Họa')
  // Nothing offers to write over the address.
  await expect(page.getByRole('button', { name: 'Điền thông tin mẫu' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  const again = page.getByRole('button', { name: 'Mua lại' })
  await expect(page.getByRole('button', { name: 'Hủy đơn', exact: true })).toBeVisible()
  await expect(again).toHaveCount(0)
  await page.getByRole('button', { name: 'Hủy đơn', exact: true }).click()
  await page.getByRole('button', { name: 'Hủy đơn này' }).click()

  await again.click()
  const cart = page.getByRole('dialog', { name: 'Giỏ hàng' })
  await expect(cart.getByRole('listitem')).toHaveCount(3)
  await page.keyboard.press('Escape')
  const inCart = () => sql(`select string_agg(book_id || ' ' || quantity, ', ' order by book_id) from public.cart_items c join auth.users u on u.id = c.user_id where u.email = '${email}'`)
  await expect.poll(inCart).toBe('chi-pheo 1, giong-to 1, kinh-te-hoc-o-cho 1')

  // Only in this browser, because the other tests buy these books as well.
  await page.route('**/rest/v1/books**', async (route) => {
    const answer = await route.fetch()
    const rows = ((await answer.json()) as { id: string; stock: number; sold: number; is_active: boolean }[]).map((row) =>
      row.id === 'chi-pheo' ? { ...row, stock: row.sold } : row.id === 'giong-to' ? { ...row, is_active: false } : row,
    )
    await route.fulfill({ response: answer, json: rows })
  })
  await page.reload()
  await again.click()
  await expect(page.getByText('Đã thêm vào giỏ, trừ Chí Phèo (hết hàng), Giông tố (không còn bán).')).toBeVisible()
  await expect(cart).toBeHidden()
  // What does not fit leaves the cart as it was.
  await expect.poll(inCart).toBe('chi-pheo 1, giong-to 1, kinh-te-hoc-o-cho 2')
})

test('five orders and more can be told apart by their state', async ({ page }) => {
  const email = await signUp(page)
  const orders = page.getByRole('link', { name: /BW-E5/ })
  const own = `(select id from auth.users where email = '${email}')`
  const tag = email.replace(/\D/g, '').slice(-5).padStart(5, '0')
  const add = (from: number, to: number) =>
    sql(`insert into public.orders (id, user_id, created_at, subtotal, member_discount, code_discount, points_used, points_discount, total, points_earned, code, recipient, province_id, status)
      select 'BW-E5${tag}' || n, ${own}, now() - n * interval '1 day', 1000, 0, 0, 0, 0, 1000, 70 + n, '', '{}', 'ha-noi', case when n < 3 then 'delivered' else 'cancelled' end from generate_series(${from}, ${to}) n`)
  add(1, 4)
  sql(`insert into public.order_items (order_id, book_id, title, unit_price, quantity) values ('BW-E5${tag}1', 'chi-pheo', 'Chí Phèo', 500, 1), ('BW-E5${tag}1', 'giong-to', 'Giông tố', 500, 1)`)
  await page.reload()
  await expect(orders).toHaveCount(4)
  await expect(orders.first()).toContainText('Chí Phèo và 1 cuốn khác')
  await expect(page.getByLabel('Trạng thái')).toHaveCount(0)
  // Only what was delivered gave points.
  await page.getByText('Điểm đã cộng và trừ').click()
  await expect(page.getByRole('listitem').filter({ hasText: '+71' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: '+73' })).toHaveCount(0)

  add(5, 5)
  await page.reload()
  await expect(orders).toHaveCount(5)
  await page.getByLabel('Trạng thái').selectOption('Đã giao')
  await expect(orders).toHaveCount(2)
  await page.getByLabel('Trạng thái').selectOption('Đang giao')
  await expect(page.getByText('Không có đơn nào ở trạng thái này.')).toBeVisible()
})

test('the order page loads without a jump, with books in the cart', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Only Chromium tells of layout shifts.')
  const email = await signUp(page)
  sql(`update public.profiles set name = 'Nguyễn Minh An' where id = (select id from auth.users where email = '${email}')`)
  await addToCart(page, 'giong-to')
  await page.addInitScript(() => {
    Object.assign(window, { shift: 0 })
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) (window as unknown as { shift: number }).shift += (entry as PerformanceEntry & { value: number }).value
    }).observe({ type: 'layout-shift', buffered: true })
  })
  // Late enough for the line about loading to be drawn first.
  await page.route('**/rpc/get_my_shop', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 800))
    await route.continue()
  })
  await page.goto('/checkout')
  await expect(page.getByRole('main').getByText('Đang tải giỏ hàng…')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Voucher của bạn' })).toBeVisible()
  await page.waitForTimeout(500)
  expect(await page.evaluate(() => (window as unknown as { shift: number }).shift)).toBeLessThan(0.03)
})
