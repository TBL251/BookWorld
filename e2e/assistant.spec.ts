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
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a guest asks as well, and sees the books without scrolling', async ({ page }) => {
  for (const [width, height] of [[390, 844], [1280, 800]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/assistant')
    await ask(page, 'Tiểu thuyết trinh thám')
    await expect(page.getByRole('heading', { name: '8 cuốn hợp với bạn' })).toBeFocused()
    await expect(page.getByText('Trợ lý hiểu là: thể loại Văn học. Không có cuốn nào nhắc tới “trinh thám”')).toBeVisible()
    // At least half of the first cover.
    const cover = (await page.getByRole('article').first().locator('.cover-frame').boundingBox())!
    expect(cover.y + cover.height / 2, `${width}px`).toBeLessThan(height)
    expect(cover.y, `${width}px`).toBeGreaterThan(0)
  }

  await ask(page, 'Sách giảm giá')
  await expect(page.getByText('Hiện không có cuốn nào đang giảm giá.')).toBeVisible()
  await page.getByRole('main').getByRole('link', { name: 'Xem voucher' }).click()
  await expect(page).toHaveURL('/vouchers')
})

test('an answer goes with the account that asked', async ({ page }) => {
  await choose(page, 'Minh')
  await page.goto('/assistant')
  await ask(page, 'sách kinh tế')
  await expect(page.getByRole('article')).toHaveCount(3)
  await page.evaluate(() => {
    const shop = JSON.parse(localStorage.getItem('bookworld:shop:v2')!) as { account: unknown; accountId: unknown }
    const now = JSON.stringify({ ...shop, account: null, accountId: null })
    localStorage.setItem('bookworld:shop:v2', now)
    window.dispatchEvent(new StorageEvent('storage', { key: 'bookworld:shop:v2', newValue: now }))
  })
  await expect(page.getByRole('article')).toHaveCount(0)
  await expect(page.getByLabel('Câu hỏi của bạn')).toBeVisible()
})
