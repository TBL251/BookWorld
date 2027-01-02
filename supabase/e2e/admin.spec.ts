import { expect, test, type Page } from '@playwright/test'
import { readCode, sql } from '../tests/helpers.ts'
import { addToCart } from './addToCart.ts'
import { createAccount, password, signUp } from './signUp.ts'

async function signUpAdmin(page: Page) {
  const email = await signUp(page)
  sql(`insert into public.admin_users (user_id) select id from auth.users where email = '${email}'`)
  await page.reload()
  await page.getByRole('link', { name: 'Vào trang quản trị' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quản trị')
}
/** What the site does when someone comes back to the tab. */
const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Các phần quản trị' }).getByRole('button', { name }).click()
const orderBook = async (page: Page, slug: string) => {
  await page.goto(`/store/${slug}`)
  await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  // Through the site, like a customer: typing an address at once would cut off the saving of the cart.
  await page.getByRole('link', { name: 'Đặt hàng' }).click()
  await page.getByRole('button', { name: 'Điền thông tin mẫu' }).click()
  await page.getByLabel('Tỉnh, thành phố').selectOption('Hà Nội')
  await page.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await expect(page.getByText('Chờ xác nhận')).toBeVisible()
  return page.url().split('/').at(-1)!
}

test('others are turned away', async ({ page }) => {
  await page.goto('/admin')
  await expect(page.getByText('Trang này chỉ dành cho người quản trị.')).toBeVisible()
  await signUp(page)
  await expect(page.getByRole('link', { name: 'Quản trị' })).toHaveCount(0)
  await page.goto('/admin?tab=don-hang')
  await expect(page.getByText('Trang này chỉ dành cho người quản trị.')).toBeVisible()
})

test('a guest who opens the admin page comes back to it after signing in', async ({ page }) => {
  await page.goto('/admin?tab=don-hang')
  await page.getByRole('link', { name: 'Tới trang tài khoản' }).click()
  await expect(page.getByText('Đăng nhập hoặc tạo tài khoản để mở trang quản trị.')).toBeVisible()
  const email = await createAccount(page)
  await expect(page).toHaveURL('/admin?tab=don-hang')
  // The same for everyone: the page does not say who is an admin.
  await expect(page.getByRole('button', { name: `Gửi mã tới ${email}` })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tới trang tài khoản' })).toHaveCount(0)
})

test('an admin who signed in with the password gives the emailed code on the admin page', async ({ page }) => {
  const email = await signUp(page)
  sql(`insert into public.admin_users (user_id) select id from auth.users where email = '${email}'`)
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
  await expect(page.getByRole('link', { name: 'Vào trang quản trị' })).toHaveCount(0)

  await page.goto('/admin?tab=don-hang')
  await page.evaluate(() => Object.assign(window, { sameDocument: true }))
  sql(`update auth.users set confirmation_sent_at = now() - interval '1 hour', recovery_sent_at = now() - interval '1 hour' where email = '${email}'`)
  const old = await readCode(email)
  await page.getByRole('button', { name: `Gửi mã tới ${email}` }).click()
  await expect.poll(() => readCode(email)).not.toBe(old)
  await page.getByLabel('Mã 6 chữ số').fill('000000')
  await page.getByRole('button', { name: 'Mở trang quản trị' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Mã không đúng')
  await page.getByLabel('Mã 6 chữ số').fill(await readCode(email))
  await page.getByRole('button', { name: 'Mở trang quản trị' }).click()
  await expect(page.getByRole('group', { name: 'Lọc đơn' })).toBeVisible()
  expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true)
  await page.goto('/account')
  await expect(page.getByRole('link', { name: 'Vào trang quản trị' })).toBeVisible()
})

test('an order goes from the customer to the admin and back with points', async ({ page, browser }) => {
  const customer = await (await browser.newContext({ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' })).newPage()
  await Promise.all([signUpAdmin(page), signUp(customer)])
  const collected = async () => {
    await tab(page, 'Tổng quan')
    const text = await page.locator('dt', { hasText: 'Đã thu' }).locator('..').locator('span').first().innerText()
    return Number(text.replace(/\D/g, ''))
  }
  const before = await collected()
  const id = await orderBook(customer, 'so-do')

  await tab(page, 'Đơn hàng')
  await page.getByRole('button', { name: /^Chờ xác nhận/ }).click()
  const order = page.getByRole('article', { name: `Đơn ${id}` })
  await order.getByRole('button', { name: new RegExp(id) }).click()
  await order.getByRole('button', { name: 'Xác nhận đơn' }).click()
  await expect(page.getByText(`Đã xác nhận: ${id}.`)).toBeVisible()
  await order.getByLabel('Ghi chú khách sẽ thấy').fill('Giao buổi sáng')
  await order.getByRole('button', { name: 'Bắt đầu giao' }).click()
  await expect(order.getByText(/^Mã vận đơn BWX\d{9}/)).toBeVisible()
  await order.getByLabel('Thêm mốc giao hàng').selectOption('Tới kho tỉnh')
  await order.getByRole('button', { name: 'Thêm mốc' }).click()
  await expect(page.getByText(`Đã thêm mốc giao hàng: ${id}.`)).toBeVisible()

  await customer.reload()
  await expect(customer.getByRole('heading', { level: 1 })).toHaveText('Đơn đang trên đường')
  await expect(customer.getByText('Đang giao: Giao buổi sáng')).toBeVisible()
  await expect(customer.getByText('Tới kho tỉnh')).toBeVisible()

  await order.getByRole('button', { name: 'Đã giao xong' }).click()
  await expect(page.getByText(`Đã giao: ${id}.`)).toBeVisible()
  // Other tests may deliver at the same time.
  expect(await collected()).toBeGreaterThanOrEqual(before + 104_000)
  await customer.goto('/account')
  await expect(customer.getByText('89', { exact: true })).toBeVisible()
  await expect(customer.getByRole('listitem').filter({ hasText: id })).toContainText('Đã giao')
})

test('an order changed by the customer meanwhile is not overwritten, and an admin can cancel', async ({ page, browser }) => {
  const customer = await (await browser.newContext({ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' })).newPage()
  await signUpAdmin(page)
  await signUp(customer)
  const [first, second] = [await orderBook(customer, 'chi-pheo'), await orderBook(customer, 'giong-to')]
  await page.goto('/admin?tab=don-hang')
  const order = (id: string) => page.getByRole('article', { name: `Đơn ${id}` })
  await order(second).getByRole('button', { name: new RegExp(second) }).click()
  sql(`update public.orders set status = 'confirmed' where id = '${second}'`)
  await order(second).getByRole('button', { name: 'Xác nhận đơn' }).click()
  await expect(order(second).getByRole('alert')).toContainText('vừa được thay đổi ở nơi khác')

  await order(first).getByRole('button', { name: new RegExp(first) }).click()
  await order(first).getByLabel('Ghi chú khách sẽ thấy').fill('Hết sách')
  await order(first).getByRole('button', { name: 'Hủy đơn', exact: true }).click()
  // One note, which goes along with whatever is pressed.
  const reason = page.getByRole('dialog').getByLabel('Lý do khách sẽ thấy')
  await expect(reason).toHaveValue('Hết sách')
  await reason.fill('Hết sách trong kho')
  await page.getByRole('button', { name: 'Hủy đơn này' }).click()
  await expect(page.getByText(`Đã hủy: ${first}.`)).toBeVisible()
  await customer.goto(`/order/${first}`)
  await expect(customer.getByText('Cửa hàng đã hủy đơn: Hết sách trong kho')).toBeVisible()
})

test('books and codes are managed without touching the code', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' })).newPage()
  const title = `Đảo chìm ${crypto.randomUUID().slice(0, 4)}`
  const slug = title.replace('Đảo chìm', 'dao-chim').replace(' ', '-').toLowerCase()
  await Promise.all([signUpAdmin(page), signUp(visitor)])
  await tab(page, 'Sách và kho')

  await page.getByRole('button', { name: 'Thêm sách' }).click()
  const form = page.getByRole('dialog', { name: 'Thêm sách' })
  await form.getByRole('button', { name: 'Lưu sách' }).click()
  await expect(form.getByRole('alert')).toHaveText('Nhập tên sách.')
  await form.getByLabel('Tên sách').fill('Số đỏ')
  // To select the text, out of the form and onto the page behind it.
  const field = (await form.getByLabel('Tên sách').boundingBox())!
  await page.mouse.move(field.x + 60, field.y + field.height / 2)
  await page.mouse.down()
  await page.mouse.move(20, field.y, { steps: 5 })
  await page.mouse.up()
  await form.getByRole('button', { name: 'Lưu sách' }).click()
  await expect(form.getByRole('alert')).toContainText('Đã có sách trùng tên')
  await form.getByLabel('Tên sách').fill(title)
  await expect(form.getByText(`Địa chỉ trang: /store/${slug}`)).toBeVisible()
  await form.getByLabel('Tác giả').fill('Người Mới')
  await form.getByLabel('Mô tả').fill('Một hòn đảo hiện ra khi thủy triều xuống.')
  await form.getByLabel('Thể loại').selectOption('Lịch sử')
  await form.getByLabel('Giá (đồng)').fill('70000')
  await form.getByLabel('Số cuốn nhập kho').fill('2')
  await form.getByRole('button', { name: 'Lưu sách' }).click()
  await expect(page.getByText(`Đã thêm ${title}.`)).toBeVisible()

  const row = page.getByRole('article', { name: title })
  await expect(row.getByRole('heading', { level: 2 })).toContainText(title)
  await expect(page.getByText('Nhập số âm để giảm kho.')).toBeVisible()
  await row.getByRole('spinbutton').fill('3')
  await row.getByRole('button', { name: `Đổi kho ${title}` }).click()
  await expect(row.getByText('Còn 5')).toBeVisible()
  await row.getByRole('spinbutton').fill('-9')
  await row.getByRole('button', { name: `Đổi kho ${title}` }).click()
  await expect(page.getByText('Chỉ giảm được tối đa 5 cuốn còn lại.')).toBeVisible()
  await visitor.goto('/store?category=lich-su')
  await expect(visitor.getByRole('article').filter({ hasText: title })).toContainText('70.000đ')

  await row.getByRole('button', { name: `Sửa ${title}` }).click()
  await page.getByLabel('Giá (đồng)').fill('80000')
  await page.getByRole('button', { name: 'Lưu sách' }).click()
  await expect(row).toContainText('80.000đ')
  await expect(row.getByText('Còn 5')).toBeVisible()
  await row.getByRole('button', { name: `Ẩn ${title}` }).click()
  await expect(row.getByText('(đang ẩn)')).toBeVisible()
  const shown = page.getByLabel('Lọc sách')
  await shown.selectOption('Hết hàng')
  await expect(page.getByRole('article', { name: 'Tắt đèn' })).toBeVisible()
  await expect(row).toHaveCount(0)
  await shown.selectOption('Sắp hết (còn 1 đến 3)')
  await expect(page.getByRole('article', { name: 'Tắt đèn' })).toHaveCount(0)
  await shown.selectOption('Đang ẩn')
  await expect(row).toBeVisible()
  await visitor.reload()
  await expect(visitor.getByRole('article').filter({ hasText: title })).toHaveCount(0)
  await row.getByRole('button', { name: `Bán lại ${title}` }).click()
  await expect(page.getByText(`${title} đã bán lại.`)).toBeVisible()

  const code = `DOC${crypto.randomUUID().slice(0, 5).toUpperCase()}`
  await tab(page, 'Mã giảm giá')
  await page.getByLabel('Mã', { exact: true }).fill('a b')
  await page.getByRole('button', { name: 'Lưu mã' }).click()
  await expect(page.getByText('Mã gồm 3 đến 20 chữ cái')).toBeVisible()
  await page.getByLabel('Mã', { exact: true }).fill(code.toLowerCase())
  await page.getByLabel('Phần trăm giảm').fill('20')
  await page.getByLabel('Tổng số lượt dùng').fill('1')
  await page.getByRole('button', { name: 'Lưu mã' }).click()
  await expect(page.getByText(`Đã lưu mã ${code}.`)).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: code })).toContainText('Đã dùng 0 trên 1 lượt')

  const tryCode = async (message: string) => {
    await addToCart(visitor, slug)
    await visitor.goto('/checkout')
    await visitor.getByLabel('Mã giảm giá').fill(code)
    await visitor.getByRole('button', { name: 'Áp dụng' }).click()
    await expect(visitor.getByText(message)).toBeVisible()
  }
  await tryCode(`Đã áp dụng ${code}.`)
  await page.getByRole('button', { name: `Tắt mã ${code}` }).click()
  await expect(page.getByText(`Đã tắt mã ${code}.`)).toBeVisible()
  await tryCode('Không có mã này.')
  sql(`delete from public.books where id = '${slug}'; delete from public.promo_codes where code = '${code}'`)
})

test('after coming back to the tab, the older orders can still be reached', async ({ page }) => {
  await signUpAdmin(page)
  // Older than any order of the other tests.
  sql(`insert into public.orders (id, user_id, created_at, subtotal, member_discount, code_discount, points_used, points_discount, total, points_earned, code, recipient, province_id, status)
    select 'BW-C2' || lpad(upper(to_hex(n)), 6, '0'), null, timestamptz '2020-01-01' - n * interval '1 minute', 1000, 0, 0, 0, 0, 1000, 0, '', '{}', 'ha-noi', 'cancelled' from generate_series(1, 72) n`)
  try {
    await tab(page, 'Đơn hàng')
    await page.getByRole('button', { name: /^Đã hủy/ }).click()
    const orders = page.getByRole('article', { name: /^Đơn BW-/ })
    const oldest = page.getByRole('article', { name: 'Đơn BW-C2000048' })
    const more = page.getByRole('button', { name: 'Xem đơn cũ hơn' })
    const seeAll = async () => {
      await expect(orders).toHaveCount(50)
      for (let shown = 50; !(await oldest.isVisible()); shown = await orders.count()) {
        await more.click()
        await expect.poll(() => orders.count()).toBeGreaterThan(shown)
      }
      await expect(more).toHaveCount(0)
    }
    await seeAll()
    await comeBack(page)
    await seeAll()
    await page.getByRole('button', { name: 'Tải lại' }).click()
    await seeAll()
  } finally {
    sql(`delete from public.orders where id like 'BW-C20000%'`)
  }
})

test('a code switched off or on while its form is open stays that way when the form is saved', async ({ page }) => {
  const code = `TAT${crypto.randomUUID().slice(0, 5).toUpperCase()}`
  sql(`insert into public.promo_codes (code, kind, value) values ('${code}', 'percent', 5)`)
  await signUpAdmin(page)
  await tab(page, 'Mã giảm giá')
  const row = page.getByRole('listitem').filter({ hasText: code })
  for (const [press, now, title] of [['Tắt', 'Bật', 'Mã thử một'], ['Bật', 'Tắt', 'Mã thử hai']]) {
    await page.getByRole('button', { name: `Sửa mã ${code}` }).click()
    await page.getByLabel('Tên khách sẽ thấy').fill(title)
    await page.getByRole('button', { name: `${press} mã ${code}` }).click()
    await expect(page.getByText(`Đã ${press.toLowerCase()} mã ${code}.`)).toBeVisible()
    await expect(page.getByLabel('Tên khách sẽ thấy')).toHaveValue(title)
    await page.getByRole('button', { name: 'Lưu mã' }).click()
    await expect(page.getByText(`Đã lưu mã ${code}.`)).toBeVisible()
    await expect(row).toContainText(title)
    await expect(page.getByRole('button', { name: `${now} mã ${code}` })).toBeVisible()
  }
  sql(`delete from public.promo_codes where code = '${code}'`)
})

test('the numbers of the overview lead to the work, and loading again says when', async ({ page }) => {
  await signUpAdmin(page)
  await page.getByRole('link', { name: 'Đơn chờ xác nhận' }).click()
  await expect(page).toHaveURL('/admin?tab=don-hang&status=pending')
  const waiting = page.getByRole('button', { name: /^Chờ xác nhận/ })
  await expect(waiting).toHaveAttribute('aria-pressed', 'true')
  await expect(waiting).toHaveText(/^Chờ xác nhận \d+$/)
  await page.getByRole('button', { name: /^Đang giao/ }).click()
  await expect(page).toHaveURL('/admin?tab=don-hang&status=shipping')
  await page.reload()
  await expect(page.getByRole('button', { name: /^Đang giao/ })).toHaveAttribute('aria-pressed', 'true')

  await expect(page.getByText(/^Cập nhật lúc \d\d:\d\d$/)).toBeVisible()
  await page.route('**/rpc/admin_orders', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600))
    await route.continue()
  })
  await page.getByRole('button', { name: 'Tải lại' }).click()
  await expect(page.getByRole('button', { name: 'Đang tải…' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Tải lại' })).toBeEnabled()

  await tab(page, 'Tổng quan')
  await page.getByRole('link', { name: 'Tắt đèn' }).click()
  await expect(page.getByRole('searchbox', { name: 'Tìm sách' })).toHaveValue('Tắt đèn')
  await expect(page.getByRole('article')).toHaveCount(1)
})

test('several orders are confirmed one after the other, one that fails is named, and their slips are printed', async ({ page }) => {
  await signUpAdmin(page)
  const tag = crypto.randomUUID().slice(0, 7).toUpperCase().replace('-', '0')
  const [one, two, three, qr] = [1, 2, 3, 4].map((n) => `BW-${tag}${n}`)
  sql(`insert into public.orders (id, user_id, subtotal, member_discount, code_discount, points_used, points_discount, total, points_earned, code, recipient, province_id, status, payment_method, payment_status, paid_at)
      select 'BW-${tag}' || n, null, 154000, 0, 0, 0, 0, 154000, 0, '', jsonb_build_object('name', 'Khách ' || n, 'phone', '0900 000 00' || n, 'address', n || ' Đường Minh Họa', 'ward', 'Hoàn Kiếm', 'province', 'Hà Nội', 'note', 'Gọi trước'),
        'ha-noi', 'pending', case when n > 2 then 'qr' else 'cod' end, case when n = 3 then 'paid' else 'unpaid' end, case when n = 3 then now() end from generate_series(1, 4) n;
    insert into public.order_items (order_id, book_id, title, unit_price, quantity)
      select 'BW-${tag}' || n, b, t, 77000, n from generate_series(1, 4) n, (values ('so-do', 'Số đỏ'), ('chi-pheo', 'Chí Phèo')) as v (b, t)`)
  try {
    await page.goto('/admin?tab=don-hang&status=pending')
    const box = (id: string) => page.getByRole('checkbox', { name: `Chọn đơn ${id}` })
    await expect(page.getByRole('article', { name: `Đơn ${qr}` })).toBeVisible()
    // Not paid yet, so it cannot be confirmed.
    await expect(box(qr)).toHaveCount(0)
    const all = page.getByRole('checkbox', { name: /^Chọn cả \d+ đơn/ })
    await all.check()
    await expect(page.getByRole('button', { name: `Xác nhận ${await page.getByRole('checkbox', { name: /^Chọn đơn/ }).count()} đơn` })).toBeVisible()
    await all.uncheck()
    await expect(page.getByRole('button', { name: 'Xác nhận 0 đơn' })).toBeDisabled()

    for (const id of [one, two, three]) await box(id).check()
    await page.route('**/rpc/admin_set_order_status', (route) =>
      route.request().postDataJSON().p_order_id === two ? route.fulfill({ status: 400, json: { code: 'BW001', message: 'Đơn vừa được thay đổi ở nơi khác.' } }) : route.continue(),
    )
    await page.getByRole('button', { name: 'Xác nhận 3 đơn' }).click()
    await expect(page.getByRole('status').filter({ hasText: `Đã xác nhận 2 đơn. Chưa được: ${two} (Đơn vừa được thay đổi ở nơi khác.)` })).toBeVisible()
    expect(sql(`select string_agg(status, ' ' order by id) from public.orders where id like 'BW-${tag}%'`)).toBe('confirmed pending confirmed pending')
    await expect(page.getByRole('article', { name: `Đơn ${one}` })).toContainText('Đã xác nhận')
    await expect(page.getByRole('button', { name: 'Xác nhận 1 đơn' })).toBeVisible()

    await page.evaluate(() => Object.assign(window, { print: () => Object.assign(window, { printed: true }) }))
    await page.getByRole('button', { name: 'In 3 phiếu giao' }).click()
    expect(await page.evaluate(() => 'printed' in window)).toBe(true)
    await page.emulateMedia({ media: 'print' })
    await expect(page.getByRole('heading', { name: 'Quản trị' })).toBeHidden()
    const slip = (id: string) => page.getByRole('region', { name: `Phiếu giao ${id}` })
    await expect(slip(one)).toContainText('Khách 1')
    await expect(slip(one)).toContainText('1 Đường Minh Họa, Hoàn Kiếm, Hà Nội')
    await expect(slip(one)).toContainText('Tiền thu hộ 154.000đ')
    await expect(slip(three)).toContainText('Tiền thu hộ 0đ')
    await expect(page.getByRole('region', { name: 'Sách cần lấy' }).getByRole('row', { name: /^Số đỏ/ })).toContainText('6')
    await expect(slip(qr)).toHaveCount(0)
  } finally {
    sql(`delete from public.orders where id like 'BW-${tag}%'`)
  }
})

test('on a phone the parts of the admin pages are one line, which shows the part that is open', async ({ page }) => {
  await signUpAdmin(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/admin?tab=cau-lac-bo')
  const parts = page.getByRole('navigation', { name: 'Các phần quản trị' })
  await expect(parts.getByRole('button', { name: 'Câu lạc bộ' })).toBeInViewport({ ratio: 0.95 })
  expect((await parts.boundingBox())!.height).toBeLessThan(70)
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)

  await page.goto('/admin?tab=ma')
  await expect(page.getByLabel('Phần trăm giảm')).toBeHidden()
  await page.getByRole('button', { name: 'Thêm mã' }).click()
  await expect(page.getByLabel('Mã', { exact: true })).toBeFocused()
  await expect(page.getByLabel('Mã', { exact: true })).toBeInViewport()
  await page.getByRole('button', { name: 'Đóng' }).click()
  await expect(page.getByLabel('Phần trăm giảm')).toBeHidden()
  await page.getByRole('button', { name: 'Sửa mã SILVER25' }).click()
  await expect(page.getByLabel('Mã', { exact: true })).toHaveValue('SILVER25')
  await expect(page.getByLabel('Mã', { exact: true })).not.toBeEditable()
  await expect(page.getByLabel('Tên khách sẽ thấy')).toBeInViewport()
})
