import { expect, type Page } from '@playwright/test'

/** For someone signed in. Waits until the server has the book: loading another page before that would stop it. */
export async function addToCart(page: Page, slug: string) {
  await page.goto(`/store/${slug}`)
  const saved = page.waitForResponse((response) => response.url().includes('cart_items') && response.ok())
  await page.getByRole('button', { name: /Thêm vào giỏ|Xem giỏ hàng/ }).click()
  await saved
  await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toBeVisible()
}
