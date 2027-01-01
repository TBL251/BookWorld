import { expect, test, type Page } from '@playwright/test'
import { buyTier, leaveTier } from './buyTier'

const choose = async (page: Page, name: string) => {
  await page.goto('/account')
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Chào ${name}`)
}
const current = (page: Page) => page.locator('.reader-text p.is-current')
const read = async (page: Page, index: number) => {
  // Scrolling by script while fonts still load would aim at the old text height.
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
  await page.locator(`#d${index}`).evaluate((block) => block.scrollIntoView())
  await expect(current(page)).toHaveId(`d${index}`)
}

test('a guest reads the free ebook but only a sample of the others', async ({ page }) => {
  await page.goto('/ebook')
  await page.getByRole('link', { name: /Ba truyện ngắn/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Gió lạnh đầu mùa' })).toBeVisible()
  await expect(page.getByText('Hết phần đọc thử')).toBeHidden()
  await page.getByRole('button', { name: /Phần sau: Nhà mẹ Lê/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Nhà mẹ Lê' })).toBeFocused()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 2, name: 'Gió lạnh đầu mùa' })).toBeVisible()

  await page.goto('/ebook/truyen-kieu')
  await expect(page.locator('.reader-text p')).toHaveCount(12)
  await expect(page.getByLabel('Chọn phần').locator('option')).toHaveCount(1)
  await expect(page.getByText('Hết phần đọc thử')).toBeVisible()
  await page.goto('/ebook/truyen-kieu?phan=5')
  await expect(page.locator('.reader-text p')).toHaveCount(12)
})

test('the tier decides what opens, and changing it keeps the marks', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/ebook/truyen-kieu')
  await expect(page.getByText('Hết phần đọc thử')).toBeVisible()

  await page.goto('/ebook/nam-cao-hai-truyen-ngan')
  await read(page, 20)
  await page.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await expect(page.locator('#d20')).toHaveClass(/is-marked/)

  for (const tier of ['Free', 'Gold']) {
    await (tier === 'Free' ? leaveTier(page) : buyTier(page, tier))
    await page.goto('/ebook/nam-cao-hai-truyen-ngan')
    await expect(page.getByText('Hết phần đọc thử')).toBeVisible({ visible: tier === 'Free' })
  }
  await expect(page.locator('#d20')).toHaveClass(/is-marked/)
})

test('the place, marks and notes come back after a reload', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/ebook/ha-noi-bam-sau-pho-phuong?phan=5')
  await read(page, 7)
  await page.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await page.getByRole('button', { name: /^Dấu trang/ }).click()
  const saved = page.getByRole('dialog').getByText('Đã lưu.')
  await expect(saved).toHaveCount(0)
  await page.getByLabel('Ghi chú').fill('đói quá')
  await expect(saved).toBeVisible()
  await page.getByLabel('Ghi chú').press('End')
  await page.keyboard.type('!')
  await expect(saved).toHaveCount(0)
  await page.keyboard.press('Backspace')
  await expect(saved).toBeVisible()
  await page.keyboard.press('Escape')
  await read(page, 12)
  await page.waitForTimeout(600)

  await page.goto('/ebook')
  await page.getByRole('link', { name: /Hà Nội băm sáu phố phường.*Đọc tiếp, \d+%/ }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Quà Hà Nội' })).toBeVisible()
  await expect(current(page)).toHaveId('d12')

  await page.getByRole('button', { name: /^Dấu trang/ }).click()
  await expect(page.getByLabel('Ghi chú')).toHaveValue('đói quá')
  await page.getByRole('dialog').getByRole('link').click()
  await expect(current(page)).toHaveId('d7')
  await page.getByRole('button', { name: 'Bỏ đánh dấu' }).click()
  await expect(page.locator('#d7')).not.toHaveClass(/is-marked/)
})

test('opening a one-line paragraph again and again does not drift', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await read(page, 9)
  await page.waitForTimeout(600)
  for (let i = 0; i < 3; i++) {
    await page.reload()
    await expect(current(page)).toHaveId('d9')
    await page.waitForTimeout(600)
  }
})

test('fonts that arrive late do not move the reading place', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await read(page, 60)
  await page.waitForTimeout(600)
  await page.route('**/*.woff2', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1200))
    await route.continue()
  })
  await page.reload()
  await expect(page.locator('.reader-text')).toBeVisible()
  await page.waitForTimeout(2500)
  await expect(current(page)).toHaveId('d60')
})

test('another account does not see the marks', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await read(page, 9)
  await page.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await choose(page, 'Linh')
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await expect(page.locator('.is-marked')).toHaveCount(0)
})

test('text size, line spacing and dark background are remembered, and the header follows', async ({ page }) => {
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await page.getByRole('button', { name: 'Chữ lớn hơn' }).click()
  await page.getByRole('button', { name: 'Nền tối' }).click()
  await page.getByRole('button', { name: 'Giãn dòng' }).click()
  await expect(page.locator('header')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('.reader-text')).toHaveCSS('font-size', '20px')
  await expect(page.locator('.reader-text')).toHaveCSS('line-height', '43px')
  await expect(page.getByRole('button', { name: 'Nền tối' })).toHaveAttribute('aria-pressed', 'true')
})

test('the drawer of marks is as dark as the page, and says when a note is not saved', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await read(page, 9)
  await page.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await page.getByRole('button', { name: 'Nền tối' }).click()
  await page.getByRole('button', { name: /^Dấu trang/ }).click()
  const drawer = page.getByRole('dialog', { name: 'Dấu trang' })
  await expect(drawer).toHaveCSS('background-color', 'rgb(20, 22, 43)')
  await expect(drawer.getByLabel('Ghi chú')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('full')
    }
  })
  await drawer.getByLabel('Ghi chú').fill('mất')
  await expect(drawer.getByText('Chưa lưu được.')).toBeVisible()
})

test('the phone menu reaches every page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mở menu' }).click()
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Ebook' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Đọc ngay trên web')
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden()
})

test('each story names its own source', async ({ page }) => {
  for (const [part, name] of [[1, 'Gió_lạnh_đầu_mùa'], [2, 'Nhà_mẹ_Lê'], [3, 'Dưới_bóng_hoàng_lan']] as const) {
    await page.goto(`/ebook/thach-lam-ba-truyen-ngan?phan=${part}`)
    await expect(page.getByRole('link', { name: 'Wikisource tiếng Việt' })).toHaveAttribute('href', `https://vi.wikisource.org/wiki/${encodeURIComponent(name)}`)
  }
})
