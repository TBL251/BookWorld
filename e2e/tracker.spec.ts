import { expect, test, type Page } from '@playwright/test'

// A Wednesday, late evening in Hà Nội and still the same day in UTC.
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date('2026-12-30T14:00:00Z')))

const choose = async (page: Page, name: string) => {
  await page.goto('/account')
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Chào ${name}`)
}
const log = async (page: Page, title: string, pages: string, minutes: string, date?: string) => {
  await page.getByLabel('Cuốn sách').selectOption({ label: title })
  if (date) await page.getByLabel('Ngày đọc').fill(date)
  await page.getByLabel('Số trang').fill(pages)
  await page.getByLabel('Số phút').fill(minutes)
  await page.getByRole('button', { name: 'Ghi vào sổ' }).click()
}

test('a guest is asked to choose an account', async ({ page }) => {
  await page.goto('/tracker')
  await page.getByRole('link', { name: 'Chọn tài khoản demo' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Chọn tài khoản demo')
})

// The letters that stand in for the web font are wider, and on a slow connection they stay for seconds.
test('the days under the chart fit the narrowest phones without the web font', async ({ page }) => {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
  await choose(page, 'Linh')
  for (const width of [320, 360]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('/tracker')
    const chart = page.locator('figure')
    await expect(chart).toBeVisible()
    expect(await chart.evaluate((element) => element.getBoundingClientRect().right), `${width}px`).toBeLessThanOrEqual(width)
    const overlap = await chart.locator('svg ~ div').last().evaluate((row) => {
      const days = [...row.children].map((day) => {
        const words = document.createRange()
        words.selectNodeContents(day)
        return words.getBoundingClientRect()
      })
      return Math.max(...days.slice(1).map((day, index) => days[index].right - day.left))
    })
    expect(overlap, `${width}px`).toBeLessThanOrEqual(1)
  }
})

test('sessions fill the chart, the goal and the shelves, and survive a reload', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/store/so-do')
  await page.getByLabel(/^Kệ trong sổ đọc/).selectOption({ label: 'Muốn đọc' })
  await page.goto('/tracker')
  await page.getByLabel('Trang mỗi tuần').fill('100')
  await log(page, 'Số đỏ', '30', '45')
  await expect(page.getByText('Đã ghi phiên đọc Số đỏ.')).toBeVisible()
  await log(page, 'Chí Phèo', '20', '25', '2026-12-28')
  await log(page, 'Chí Phèo', '40', '50', '2026-12-10')

  for (const reload of [false, true]) {
    if (reload) await page.reload()
    await expect(page.getByText('50 trang trên 100')).toBeVisible()
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    await expect(page.locator('main svg rect[rx]')).toHaveCount(2)
    await expect(page.locator('main h3', { hasText: 'Đang đọc' })).toContainText('2')
  }
  await page.getByText('Xem dạng bảng').click()
  await expect(page.getByRole('row', { name: /Thứ Hai/ })).toContainText('20')

  await page.getByRole('button', { name: 'Tháng này' }).click()
  await expect(page.getByText('90 trang', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^Xóa lần đọc Số đỏ/ }).click()
  await expect(page.getByText('60 trang', { exact: true })).toBeVisible()
})

test('wrong sessions are explained and focused', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/tracker')
  await page.getByRole('button', { name: 'Ghi vào sổ' }).click()
  await expect(page.getByText('Chọn cuốn bạn vừa đọc.')).toBeVisible()
  await expect(page.getByLabel('Cuốn sách')).toBeFocused()
  await log(page, 'Số đỏ', '10', '10', '2027-01-05')
  await expect(page.getByText('Ngày đọc không thể ở tương lai.')).toBeVisible()
})

test('the chart answers a pointer, and accounts keep separate notebooks', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/tracker')
  await log(page, 'Số đỏ', '30', '45')
  await page.locator('main svg g').nth(2).hover()
  await expect(page.getByText('30 trang, 45 phút').first()).toBeVisible()
  await choose(page, 'Linh')
  await page.goto('/tracker')
  await expect(page.getByText('Chưa ghi lần đọc nào.')).toBeVisible()
})
