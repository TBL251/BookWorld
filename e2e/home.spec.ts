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
