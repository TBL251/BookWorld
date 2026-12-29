import { expect, type Page } from '@playwright/test'
import { newEmail, readCode } from '../tests/helpers.ts'

export const password = 'mat-khau-thu-1'

export async function signUp(page: Page) {
  await page.goto('/account')
  const email = await createAccount(page)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
  return email
}

/** From the account page on. Whoever came from another page is led back there. */
export async function createAccount(page: Page) {
  const email = newEmail()
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click()
  await page.getByLabel('Email').fill(email)
  await page.getByLabel(/^Mật khẩu/).fill(password)
  await page.getByLabel('Nhập lại mật khẩu').fill(password)
  await page.getByRole('button', { name: 'Gửi mã xác nhận' }).click()
  await expect(page.getByRole('heading', { name: 'Nhập mã OTP trong email' })).toBeFocused()
  await page.getByLabel('Mã 6 chữ số').fill(await readCode(email))
  await page.getByRole('button', { name: 'Xác nhận' }).click()
  return email
}
