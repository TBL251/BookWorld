import { expect, test, type Page } from '@playwright/test'

const choose = async (page: Page, name: string) => {
  await page.goto('/account')
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Chào ${name}`)
}
const ask = async (page: Page, question: string) => {
  await page.getByLabel('Câu hỏi của bạn').fill(question)
  await page.getByRole('button', { name: 'Tìm sách' }).click()
}

test('a question is understood, explained and answered', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/store')
  await page.getByRole('link', { name: 'Tả bằng một câu cho trợ lý' }).click()
  await page.getByRole('button', { name: 'Sách kinh tế dưới 150k' }).click()
  await page.getByRole('button', { name: 'Tìm sách' }).click()
  await expect(page.getByRole('heading', { name: '3 cuốn hợp với bạn' })).toBeFocused()
  await expect(page.getByText('thể loại Kinh tế, giá tối đa 150.000đ')).toBeVisible()
  await page.getByRole('link', { name: /Quán nhỏ có lãi/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quán nhỏ có lãi')
})

test('the free tier asks as often as it likes, and an empty question is explained', async ({ page }) => {
  await choose(page, 'Linh')
  await page.goto('/assistant')
  await ask(page, '   ')
  await expect(page.getByRole('alert')).toHaveText('Viết vài chữ về cuốn bạn muốn tìm.')
  for (const question of ['truyện buồn', 'tàu vũ trụ sao hỏa', 'sách kỹ năng', 'sách công nghệ', 'chậm lại']) {
    await ask(page, question)
    await expect(page.getByText(`Bạn hỏi: “${question}”`)).toBeVisible()
  }
  await expect(page.getByRole('alert')).toHaveText('')
})

test('a guest is sent to sign in or to the store', async ({ page }) => {
  await page.goto('/assistant')
  await expect(page.getByRole('link', { name: 'Chọn tài khoản demo' })).toBeVisible()
  await page.getByRole('link', { name: 'tự lọc ở cửa hàng' }).click()
  await expect(page.getByRole('article')).toHaveCount(24)
})
