import { expect, test } from '@playwright/test'

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test.describe(`home page, reduced motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } })

    test('a featured book leads to its page and the cart', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('link', { name: /Số đỏ.*89\.000đ/ }).click()
      await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
      await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toContainText('Số đỏ')
    })

    test('moods, spines and genres open the right books', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('link', { name: /Cười cho nhẹ/ }).click()
      await expect(page.getByRole('article')).toHaveCount(3)
      await page.goBack()
      await page.getByRole('link', { name: 'Nói ít hơn', exact: true }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nói ít hơn')
      await page.goBack()
      await page.getByRole('link', { name: 'Kinh tế', exact: true }).click()
      await expect(page.getByRole('article')).toHaveCount(3)
    })

    test('repeated navigation leaves one pinned section and a stable height', async ({ page }) => {
      await page.goto('/')
      await page.evaluate(() => document.fonts.ready)
      const height = () => page.evaluate(() => document.documentElement.scrollHeight)
      const before = await height()
      for (let i = 0; i < 4; i++) {
        await page.getByRole('navigation').getByRole('link', { name: 'Cửa hàng' }).click()
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
        await page.getByRole('link', { name: 'BookWorld', exact: true }).click()
        await expect(page.getByRole('heading', { level: 1 })).toContainText('MỞ MỘT TRANG')
      }
      await expect(page.locator('.pin-spacer')).toHaveCount(reducedMotion === 'reduce' ? 0 : 1)
      expect(Math.abs((await height()) - before)).toBeLessThanOrEqual(2)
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

  test('the light follows the pointer, and the store link works while a page turns', async ({ page }) => {
    await page.goto('/')
    const hero = page.locator('.hero')
    const x = () => hero.evaluate((element) => parseFloat(getComputedStyle(element).getPropertyValue('--x')))
    await page.mouse.move(300, 400)
    await page.mouse.move(320, 420)
    await expect.poll(x).toBeCloseTo(320, 0)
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
