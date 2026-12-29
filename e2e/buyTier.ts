import { expect, type Page } from '@playwright/test'

export async function buyTier(page: Page, name: string) {
  await page.goto('/membership')
  await page.getByRole('link', { name: new RegExp(`^(Mua|Lên) ${name}`) }).click()
  await page.getByRole('button', { name: 'Xác nhận đã chuyển (mô phỏng)' }).click()
  await expect(page.getByRole('status').filter({ hasText: `cho gói ${name}, dùng tới` })).toBeVisible()
}

export async function leaveTier(page: Page) {
  await page.goto('/membership')
  await page.getByRole('button', { name: 'Về gói Free' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Về gói Free' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đã về gói Free.' })).toBeVisible()
}
