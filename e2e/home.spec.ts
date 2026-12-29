import { expect, test, type Page } from '@playwright/test'
import { chooseAccount } from './chooseAccount'

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test.describe(`home page, reduced motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } })

    test('a featured book leads to its page and the cart', async ({ page }) => {
      await chooseAccount(page, 'Linh')
      await page.goto('/')
      await page.getByRole('link', { name: /Số đỏ.*89\.000đ/ }).click()
      await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
      await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toContainText('Số đỏ')
    })

    test('moods, spines and genres open the right books', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('link', { name: /Cười cho nhẹ/ }).click()
      await expect(page.getByRole('article')).toHaveCount(5)
      await page.goBack()
      await page.getByRole('link', { name: 'Nói ít hơn', exact: true }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nói ít hơn')
      await page.goBack()
      await page.getByRole('link', { name: 'Kinh tế', exact: true }).click()
      await expect(page.getByRole('article')).toHaveCount(3)
    })

    test('repeated navigation leaves a stable height', async ({ page }) => {
      await page.goto('/')
      // Before the page is drawn no font has been asked for, and `ready` would mean nothing.
      await expect(page.getByRole('heading', { level: 1 })).toContainText('MỞ MỘT TRANG')
      await page.evaluate(() => document.fonts.ready)
      const height = () => page.evaluate(() => document.documentElement.scrollHeight)
      const before = await height()
      for (let i = 0; i < 4; i++) {
        await page.getByRole('navigation').getByRole('link', { name: 'Cửa hàng' }).click()
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
        await page.getByRole('link', { name: 'BookWorld', exact: true }).click()
        await expect(page.getByRole('heading', { level: 1 })).toContainText('MỞ MỘT TRANG')
      }
      await expect.poll(async () => Math.abs((await height()) - before)).toBeLessThanOrEqual(2)
    })
  })
}

test('the header follows the section under it', async ({ page }) => {
  await page.goto('/')
  const header = page.locator('header')
  await expect(header).toHaveAttribute('data-theme', 'light')
  await page.getByRole('heading', { name: 'Tám cuốn để bắt đầu' }).evaluate((h) => window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 100))
  await expect(header).toHaveAttribute('data-theme', 'dark')
})

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  /** The sideways shelf takes its height from the fonts, and follows the keyboard once the animations are set up. */
  const settled = async (page: Page) => {
    await expect(page.locator('html')).toHaveClass(/lenis/)
    await page.evaluate(() => document.fonts.ready)
  }

  test('header, sections and footer share one background and one text colour', async ({ page }) => {
    await page.goto('/')
    const parts = page.locator('header, section[data-tone], footer')
    const themes = () => parts.evaluateAll((all) => [...new Set(all.map((part) => getComputedStyle(part).color))])
    const header = page.locator('header')
    await expect.poll(themes).toEqual(['rgb(20, 22, 43)'])
    await settled(page)
    await page.getByRole('heading', { name: 'Cả kệ sách, nhìn từ gáy' }).evaluate((h) => window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 200))
    await expect.poll(themes).toEqual(['rgb(243, 244, 248)'])
    await expect(header).toHaveCSS('background-color', 'rgb(38, 43, 99)')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(header).toHaveCSS('background-color', 'rgb(20, 22, 43)')
    // Other pages get their own colours back.
    await page.getByRole('contentinfo').getByRole('link', { name: 'Cửa hàng' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
    await expect(header).toHaveCSS('background-color', 'rgb(243, 244, 248)')
    await expect(page.getByRole('contentinfo')).toHaveCSS('background-color', 'rgb(20, 22, 43)')
  })

  test('the keyboard brings every book of the sideways shelf into view', async ({ page }) => {
    await page.goto('/')
    await settled(page)
    await page.getByRole('link', { name: 'Xem cả 24 cuốn' }).focus()
    // Every book is a link and a heart.
    for (let i = 0; i < 16; i++) {
      await page.keyboard.press('Tab')
      const focused = () =>
        page.evaluate(() => {
          const { left, right, top, bottom } = document.activeElement!.getBoundingClientRect()
          return left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight
        })
      await expect.poll(focused, { message: `stop ${i + 1}` }).toBe(true)
    }
    await expect(page.locator(':focus')).toHaveAccessibleName('Thêm Tiền đi đâu hết vào yêu thích')
  })

  test('the light follows the pointer, and the store link works while a page turns', async ({ page }) => {
    await page.goto('/')
    const hero = page.locator('.hero')
    const x = () => hero.evaluate((element) => parseFloat(getComputedStyle(element).getPropertyValue('--x')))
    // The animation arrives after the page, so keep moving as a person would.
    await expect(async () => {
      await page.mouse.move(300, 400)
      await page.mouse.move(320, 420)
      await expect.poll(x, { timeout: 1500 }).toBeCloseTo(320, 0)
    }).toPass()
    await page.mouse.wheel(0, 250)
    // Halfway: the leaf stands neither flat on the right nor flat on the left.
    await expect.poll(() => page.locator('.hero-leaf').first().evaluate((leaf) => new DOMMatrix(getComputedStyle(leaf).transform).m11)).toBeLessThan(0.9)
    await page.getByRole('link', { name: 'KHÁM PHÁ CỬA HÀNG' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
  })
})

test('with reduced motion the light rests on the drawing', async ({ page }) => {
  await page.goto('/')
  await page.mouse.move(300, 400)
  await page.mouse.move(320, 420)
  await expect(page.locator('.hero')).not.toHaveAttribute('style', /--x/)
})
