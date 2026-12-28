import { expect, test } from '@playwright/test'
import { coverPictures } from '../src/data/coverPictures'

test('every drawn cover loads', async ({ page }) => {
  for (const [id, { src }] of Object.entries(coverPictures)) {
    await page.goto(`/store/${id}`)
    const picture = page.locator(`img[src="${src}"]`).first()
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(600)
  }
})

test('a cover whose picture fails is drawn the plain way', async ({ page }) => {
  await page.route('**/covers/**', (route) => route.abort())
  await page.goto('/store/gio-dau-mua')
  const cover = page.locator('.book-cover-art').first()
  await expect(cover.locator('.cover-shape')).toBeAttached()
  await expect(cover.locator('img')).toHaveCount(0)
  await expect(cover).toContainText('Gió đầu mùa')
})
