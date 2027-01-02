import { expect, test } from '@playwright/test'
import { layoutFaults, widths } from '../../e2e/layout'

const LONG = `Một cái tên rất dài ${'mà người quản trị vẫn lưu được '.repeat(6)}`.slice(0, 200).trim()
const WORD = 'Nghiêngnghiêngnghiêngnghiêngnghiêngnghi'.padEnd(40, 'ê')

/** Sixty books. Each of the odd ones could be made in /admin today. */
const books = Array.from({ length: 60 }, (_, index) => ({
  id: `sach-${index}`,
  title: index === 0 ? LONG : index === 1 ? WORD : `Cuốn sách thứ ${index + 1}`,
  author: index === 2 ? LONG : 'Tác giả mẫu',
  description: 'Mô tả ngắn.',
  category: ['van-hoc', 'van-hoc', 'kinh-te', 'cong-nghe', 'ky-nang', 'lich-su', 'tam-ly', 'khoa-hoc', 'thieu-nhi'][index % 9],
  mood: ['cham-lai', 'ngam-doi', 'cuoi-cho-nhe', 'bat-tay-lam'][index % 4],
  price: index < 4 ? 10_000_000 : 50_000 + index * 2_000,
  stock: index === 3 ? 0 : 5,
  sold: 0,
  cover: { background: '#14162b', foreground: '#e3ff3b', layout: 'title' },
  fictional: true,
  is_active: true,
}))

test.beforeEach(async ({ page }) => {
  await page.route('**/rest/v1/books*', (route) => route.fulfill({ json: books }))
})

for (const path of ['/', '/store', '/store/sach-0', '/store/sach-1', '/flash-sale', '/membership']) {
  test(`${path} holds sixty books, with long names and high prices`, async ({ page }) => {
    await page.goto(path)
    if (path === '/') await expect(page.locator('.shelf')).toBeAttached()
    else await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 })
      expect.soft(await layoutFaults(page), `${width}px`).toEqual([])
    }
  })
}

test('a genre shows eight spines, none of them a wall, and leads to the others', async ({ page }) => {
  await page.goto('/')
  const shelves = page.locator('.spines')
  await expect(shelves).toHaveCount(8)
  const thickest = () => page.locator('.spine').evaluateAll((all) => Math.max(...all.map((spine) => spine.getBoundingClientRect().width)))
  expect(await thickest()).toBeLessThanOrEqual(88)
  await expect(shelves.first().getByRole('link')).toHaveCount(9)
  await shelves.first().getByRole('link', { name: 'Xem thêm 6 cuốn Văn học' }).click()
  await expect(page).toHaveURL('/store?category=van-hoc')
  await expect(page.getByRole('article')).toHaveCount(14)
})
