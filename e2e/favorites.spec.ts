import { expect, test, type Page } from '@playwright/test'
import { chooseAccount } from './chooseAccount'

const heart = (page: Page, title: string) => page.getByRole('button', { name: new RegExp(`^(Thêm|Bỏ) ${title} (vào|khỏi) yêu thích$`) })
const card = (page: Page, title: string) => page.getByRole('main').getByRole('article').filter({ hasText: title })

test('a heart in the store fills the favorites, which stay until taken off', async ({ page }) => {
  await chooseAccount(page, 'Linh')
  await page.goto('/favorites')
  await expect(page.getByRole('status').filter({ hasText: 'cuốn' })).toHaveText('Chưa có cuốn nào.')
  await page.goto('/store')
  await heart(page, 'Số đỏ').click()
  await expect(page).toHaveURL('/store')
  await heart(page, 'Tắt đèn').click()
  await page.getByRole('navigation', { name: 'Chính' }).getByRole('link', { name: 'Yêu thích 2 cuốn' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Yêu thích')
  await page.reload()
  // The newest first, and sold out is said.
  await expect(page.getByRole('main').getByRole('article')).toContainText(['Tắt đèn', 'Số đỏ'])
  await expect(card(page, 'Tắt đèn')).toContainText('Hết hàng')
  const covers = await page.getByRole('main').locator('.cover-frame').evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().height)))
  expect(covers[0]).toBe(covers[1])

  // With the keyboard, which goes on from the top of the page when a card is gone.
  await heart(page, 'Tắt đèn').focus()
  await page.keyboard.press('Enter')
  await expect(card(page, 'Tắt đèn')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.goto('/store/so-do')
  await expect(heart(page, 'Số đỏ')).toHaveAccessibleName('Bỏ Số đỏ khỏi yêu thích')
  await heart(page, 'Số đỏ').press('Space')
  await expect(heart(page, 'Số đỏ')).toHaveAccessibleName('Thêm Số đỏ vào yêu thích')
})

test('favorites belong to the account, and a guest is asked for one', async ({ page }) => {
  await page.goto('/store/so-do')
  await heart(page, 'Số đỏ').click()
  await expect(page.getByText('Chọn một tài khoản để lưu sách yêu thích.')).toBeVisible()
  await page.getByRole('button', { name: /^Linh/ }).click()
  await expect(page).toHaveURL('/store/so-do')
  await heart(page, 'Số đỏ').click()
  await page.goto('/account')
  await expect(page.getByRole('link', { name: 'Sách yêu thích (1)' })).toBeVisible()
  await page.getByRole('button', { name: 'Đăng xuất, về tư cách khách' }).click()

  await page.goto('/favorites')
  await expect(page.getByText('Chọn một tài khoản để xem sách yêu thích.')).toBeVisible()
  await page.getByRole('button', { name: /^Minh/ }).click()
  await expect(page).toHaveURL('/favorites')
  await expect(page.getByRole('main').getByText('Chưa có cuốn nào.')).toBeVisible()
  await chooseAccount(page, 'Linh')
  await page.goto('/favorites')
  await expect(card(page, 'Số đỏ')).toBeVisible()
})
