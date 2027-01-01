// Plays the five steps of the presentation against `npm run demo:local`, without internet, and films them.
// Usage: npm run demo:video -- <password printed by demo:local>. Needs Google Chrome and ffmpeg.
// The film is the last fallback of docs/do-an/04-trinh-dien.md; it goes to output/, which git ignores.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'
import { readCode, sql } from '../tests/helpers.ts'

const password = process.argv[2]
if (!password) throw new Error('Give the password that demo:local printed.')
const baseURL = 'http://localhost:4173'
const folder = mkdtempSync(join(tmpdir(), 'bookworld-film-'))
/** Above 1 leaves more time to talk over the film. */
const PACE = 1.7
const frames = []
const outside = new Set()
const browser = await chromium.launch({ channel: 'chrome' })

async function newPage() {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 720 } })
  // No internet: anything that is not on this machine fails, and is reported at the end.
  await context.route(
    (url) => !['localhost', ''].includes(url.hostname),
    (route) => {
      outside.add(route.request().url())
      return route.abort('internetdisconnected')
    },
  )
  const page = await context.newPage()
  const camera = await context.newCDPSession(page)
  camera.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = join(folder, `${String(frames.length).padStart(5, '0')}.jpg`)
    frames.push([file, metadata.timestamp])
    writeFileSync(file, Buffer.from(data, 'base64'))
    await camera.send('Page.screencastFrameAck', { sessionId })
  })
  return { page, camera }
}
let filmed
async function show(person) {
  await filmed?.camera.send('Page.stopScreencast')
  await person.page.bringToFront()
  await person.camera.send('Page.startScreencast', { format: 'jpeg', quality: 90 })
  filmed = person
}
/** A line at the bottom of the picture. It leaves the clicks alone. */
async function say({ page }, text, rest = 2600) {
  await page.evaluate((words) => {
    document.getElementById('film-line')?.remove()
    const line = Object.assign(document.createElement('div'), { id: 'film-line', textContent: words })
    line.style.cssText =
      'position:fixed;z-index:99;left:50%;bottom:20px;transform:translateX(-50%);padding:10px 22px;background:#14162b;color:#e3ff3b;font:700 20px "Be Vietnam Pro",sans-serif;pointer-events:none;white-space:nowrap'
    // Inside an open dialog, because that covers everything else.
    ;(document.querySelector('dialog[open]') ?? document.body).append(line)
  }, text)
  await page.waitForTimeout(rest * PACE)
}
const beat = ({ page }, time = 1100) => page.waitForTimeout(time * PACE)

async function signIn({ page }, email) {
  await page.goto('/account')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
}
/** An admin also gives a code from the email. */
async function openAdmin({ page }, email) {
  sql(`update auth.users set confirmation_sent_at = now() - interval '1 hour', recovery_sent_at = now() - interval '1 hour' where email = '${email}'`)
  const old = await readCode(email)
  await page.goto('/admin')
  await page.getByRole('button', { name: `Gửi mã tới ${email}` }).click()
  await expect.poll(() => readCode(email)).not.toBe(old)
  await page.getByLabel('Mã 6 chữ số').fill(await readCode(email))
  await page.getByRole('button', { name: 'Mở trang quản trị' }).click()
  await page.getByRole('navigation', { name: 'Các phần quản trị' }).waitFor()
}
const tab = (name) => admin.page.getByRole('navigation', { name: 'Các phần quản trị' }).getByRole('button', { name }).click()
const stock = (id) => Number(sql(`select stock - sold from public.books where id = '${id}'`))
const points = () => Number(sql("select points from public.profiles p join auth.users u on u.id = p.id where u.email = 'khach@bookworld.test'"))

const [customer, admin] = [await newPage(), await newPage()]
try {
  await signIn(customer, 'khach@bookworld.test')
  await signIn(admin, 'admin@bookworld.test')
  await openAdmin(admin, 'admin@bookworld.test')
  const pointsBefore = points()

  const shop = customer.page
  await shop.goto('/')
  await shop.evaluate(() => document.fonts.ready)
  await show(customer)
  await say(customer, 'BookWorld: website bán sách trực tuyến, mô phỏng', 3000)
  await shop.getByRole('heading', { name: 'Flash sale Giờ vàng' }).evaluate((title) => {
    scrollTo({ top: title.getBoundingClientRect().top + scrollY - 110, behavior: 'smooth' })
  })
  await say(customer, 'Flash sale: giá, số suất và giờ do máy chủ giữ', 3000)

  await shop.goto('/store')
  await say(customer, '1. Khách tìm sách, không cần gõ dấu')
  await shop.getByRole('searchbox').pressSequentially('tien di dau', { delay: 110 })
  await beat(customer)
  await shop.getByRole('article').getByRole('link').first().click()
  // Not the button under the book in the store, which is still there for a moment.
  await shop.getByRole('button', { name: 'Thêm vào giỏ', exact: true }).waitFor()
  await say(customer, 'Trang sách: giá sale, số suất còn lại, giờ kết thúc')
  await shop.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await beat(customer)
  await shop.getByRole('button', { name: 'Thêm một cuốn Tiền đi đâu hết' }).click()
  await beat(customer)
  // The voucher of the tier asks for 200.000đ of books.
  await shop.goto('/store/noi-it-hon')
  await shop.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await beat(customer)
  await shop.getByRole('link', { name: 'Đặt hàng' }).click()
  await say(customer, 'Voucher dùng được hiện sẵn, bấm một lần là áp')
  await shop.getByRole('button', { name: /^GOLD40/ }).click()
  await shop.getByText('Đã áp dụng GOLD40.').waitFor()
  // Two of 90.300đ and one of 76.300đ, minus 10% for the tier, minus 40.000đ. Free delivery from 120.000đ with this tier.
  await expect(shop.locator('dd').last()).toHaveText('191.210đ')
  await say(customer, 'Máy chủ tính lại: giá sale, gói Gold, voucher, phí giao')
  await shop.getByLabel('Chuyển khoản QR (mô phỏng)').check()
  await beat(customer)
  await shop.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await shop.getByRole('heading', { name: /^Chuyển khoản/ }).waitFor()
  await say(customer, 'Thanh toán QR là mô phỏng, không có tiền thật')
  await shop.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' }).click()
  await shop.getByText('Đã thanh toán (mô phỏng)', { exact: true }).waitFor()
  await beat(customer, 1800)
  const id = shop.url().split('/').at(-1)

  const office = admin.page
  await office.goto('/admin?tab=don-hang')
  const order = office.getByRole('article', { name: `Đơn ${id}` })
  await order.waitFor()
  await show(admin)
  await say(admin, '2. Quản trị thấy đơn mới, duyệt rồi giao')
  await order.getByRole('button', { name: new RegExp(id) }).click()
  await beat(admin)
  for (const step of ['Xác nhận đơn', 'Bắt đầu giao', 'Đã giao xong']) {
    await order.getByRole('button', { name: step }).click()
    await expect(order.getByRole('button', { name: step })).toHaveCount(0)
    await beat(admin, 1600)
  }

  await shop.reload()
  await shop.getByRole('heading', { level: 1 }).waitFor()
  await show(customer)
  await say(customer, '3. Khách thấy từng bước giao hàng', 3000)
  await shop.goto('/account')
  await shop.getByText('Điểm thưởng').waitFor()
  expect(points()).toBeGreaterThan(pointsBefore)
  await say(customer, `Điểm chỉ cộng khi đơn đã giao: ${pointsBefore} thành ${points()}`, 2800)

  await shop.getByRole('link', { name: 'Xem và đổi gói' }).click()
  await shop.getByLabel('Mỗi tháng mua').selectOption('4 cuốn')
  await shop.getByLabel('Chia thành').selectOption('2 đơn')
  await shop.getByRole('status').filter({ hasText: 'Hợp với bạn nhất: gói Platinum' }).waitFor()
  await say(customer, 'Chọn cách mua, trang tính ra gói nào lợi nhất', 3000)
  await shop.getByRole('link', { name: 'Lên Platinum, trả 50.000đ' }).click()
  await say(customer, 'Lên gói chỉ trả phần chênh. Thanh toán là mô phỏng')
  await shop.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' }).click()
  await shop.getByRole('status').filter({ hasText: 'Đã thanh toán 50.000đ cho gói Platinum' }).waitFor()
  await beat(customer, 1500)

  const before = stock('so-do')
  await shop.goto('/store/so-do')
  await say(customer, `4. Đặt thêm một đơn rồi hủy. Kho đang còn ${before} cuốn`)
  await shop.getByRole('button', { name: 'Thêm vào giỏ' }).click()
  await shop.getByRole('link', { name: 'Đặt hàng' }).click()
  await shop.getByRole('button', { name: 'Xác nhận đơn minh họa' }).click()
  await shop.getByRole('button', { name: 'Hủy đơn', exact: true }).waitFor()
  expect(stock('so-do')).toBe(before - 1)
  await say(customer, `Đơn chờ xác nhận: kho giữ sách, còn ${before - 1}`)
  await shop.getByRole('button', { name: 'Hủy đơn', exact: true }).click()
  await beat(customer)
  await shop.getByRole('button', { name: 'Hủy đơn này' }).click()
  await expect(shop.getByRole('heading', { level: 1 })).toHaveText('Đơn đã hủy')
  await shop.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }))
  expect(stock('so-do')).toBe(before)
  await say(customer, `Đã hủy: kho trở lại ${before} cuốn, đúng một lần`, 3000)

  await office.goto('/admin')
  await office.getByText('Tiền đã thu trong 7 ngày').waitFor()
  await show(admin)
  await say(admin, '5. Tổng quan: tiền đã thu (mô phỏng), sách bán chạy, sách sắp hết', 3500)
  await tab('Flash sale')
  await expect(office.getByRole('article', { name: 'Giờ vàng' })).toContainText('đã bán 2 trên 8 suất')
  await say(admin, 'Quản trị tự mở và dừng đợt sale', 2000)
  await tab('Sách và kho')
  await office.getByRole('button', { name: 'Thêm sách' }).click()
  const form = office.getByRole('dialog', { name: 'Thêm sách' })
  await say(admin, 'Quản trị thêm sách mà không cần sửa code', 1500)
  await form.getByLabel('Tên sách').pressSequentially('Đêm đọc sách', { delay: 70 })
  await form.getByLabel('Tác giả').fill('BookWorld biên soạn')
  await form.getByLabel('Mô tả').fill('Mười bài ngắn về việc đọc trước khi ngủ.')
  await form.getByLabel('Giá (đồng)').fill('70000')
  await form.getByLabel('Số cuốn nhập kho').fill('5')
  await form.getByLabel('Sách minh họa, không có thật').check()
  await beat(admin)
  await form.getByRole('button', { name: 'Lưu sách' }).click()
  await office.getByText('Đã thêm Đêm đọc sách.').waitFor()
  await beat(admin, 1500)

  await shop.goto('/store?q=dem+doc+sach')
  await expect(shop.getByRole('article')).toHaveCount(1)
  await show(customer)
  await say(customer, 'Khách thấy sách mới ngay trên cửa hàng', 3500)
  await customer.camera.send('Page.stopScreencast')

  const list = frames.map(([file, at], index) => {
    const time = Math.max(0.001, (frames[index + 1]?.[1] ?? at + 1) - at)
    return `file '${file.replaceAll('\\', '/')}'\nduration ${time.toFixed(4)}\n`
  })
  writeFileSync(join(folder, 'list.txt'), `${list.join('')}file '${frames.at(-1)[0].replaceAll('\\', '/')}'\n`)
  mkdirSync('output', { recursive: true })
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(folder, 'list.txt'), '-vf', 'fps=25,scale=1280:720', '-pix_fmt', 'yuv420p', '-crf', '24', '-movflags', '+faststart', 'output/bookworld-trinh-dien.mp4'])
  const minutes = (frames.at(-1)[1] - frames[0][1]) / 60
  console.log(`All five steps passed. output/bookworld-trinh-dien.mp4, ${minutes.toFixed(1)} minutes.`)
  console.log(outside.size === 0 ? 'Nothing was asked from the internet.' : `Asked from the internet, and refused: ${[...outside].join(', ')}`)
} finally {
  await browser.close()
  rmSync(folder, { recursive: true, force: true })
}
