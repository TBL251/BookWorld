import { expect, test, type Page } from '@playwright/test'
import { sql } from '../tests/helpers.ts'
import { signUp } from './signUp.ts'

const heart = (page: Page, name: string) => page.getByRole('main').getByRole('button', { name, exact: true })
const saved = (page: Page) => page.waitForResponse((response) => response.url().includes('/favorites') && response.ok())
const user = (email: string) => `(select id from auth.users where email = '${email}')`

test('a favorite is on every device of the account, also when the book is no longer sold', async ({ page, browser }) => {
  const email = await signUp(page)
  const id = `an-${crypto.randomUUID().slice(0, 8)}`
  // Hidden from the start, so that other tests never count it.
  sql(`insert into public.books (id, title, author, description, category, mood, price, stock, cover, is_active)
      values ('${id}', 'Ngừng bán', 'Người Mới', 'x', 'khoa-hoc', 'cham-lai', 50000, 3, '{"background":"#ff7a59","foreground":"#14162b","layout":"circle"}', false);
    insert into public.favorites (user_id, book_id) values (${user(email)}, '${id}')`)
  try {
    await page.goto('/store')
    const answer = saved(page)
    await heart(page, 'Thêm Số đỏ vào yêu thích').click()
    await answer
    const phone = await (await browser.newContext({ baseURL: 'http://localhost:4173', viewport: { width: 390, height: 844 }, storageState: await page.context().storageState() })).newPage()
    await phone.goto('/')
    await phone.getByRole('button', { name: 'Mở menu' }).click()
    await phone.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Yêu thích' }).click()
    await expect(phone.getByRole('main').getByRole('article')).toContainText(['Số đỏ', 'Ngừng bán'])
    await expect(phone.getByRole('article').filter({ hasText: 'Ngừng bán' })).toContainText('Không còn bán')
  } finally {
    sql(`delete from public.books where id = '${id}'`)
  }
})

test('a heart that cannot be saved goes back, and says why', async ({ page }) => {
  await signUp(page)
  await page.goto('/store/chi-pheo')
  await expect(page.getByRole('link', { name: /^Tài khoản ./ })).toBeVisible()
  await page.route('**/rest/v1/**', (route) => route.abort())
  await heart(page, 'Thêm Chí Phèo vào yêu thích').click()
  await expect(page.getByRole('banner').getByRole('alert')).toContainText('Chưa kết nối được máy chủ')
  await expect(heart(page, 'Thêm Chí Phèo vào yêu thích')).toBeVisible()
  await page.unroute('**/rest/v1/**')
  // On, off and on again, faster than the server answers.
  const stored: string[] = []
  page.on('response', (response) => response.url().includes('/favorites') && response.ok() && stored.push(response.request().method()))
  for (const name of ['Thêm Chí Phèo vào', 'Bỏ Chí Phèo khỏi', 'Thêm Chí Phèo vào']) await heart(page, `${name} yêu thích`).click()
  await expect(page.getByRole('link', { name: 'Yêu thích 1 cuốn' })).toBeVisible()
  await expect.poll(() => stored.filter((method) => method !== 'OPTIONS'), { timeout: 15_000 }).toEqual(['POST', 'DELETE', 'POST'])
  await page.reload()
  await expect(heart(page, 'Bỏ Chí Phèo khỏi yêu thích')).toBeVisible()
})

test('a heart pressed before the account is known does what it showed', async ({ page }) => {
  const email = await signUp(page)
  sql(`insert into public.favorites (user_id, book_id) values (${user(email)}, 'chi-pheo')`)
  await page.route('**/rpc/get_my_shop', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  await page.goto('/store/chi-pheo')
  // It still looks empty, so pressing it means adding, although the book is there already.
  await heart(page, 'Thêm Chí Phèo vào yêu thích').click()
  await expect(page.getByRole('link', { name: 'Yêu thích 1 cuốn' })).toBeVisible()
  await expect(page).toHaveURL('/store/chi-pheo')
  await expect(heart(page, 'Bỏ Chí Phèo khỏi yêu thích')).toBeVisible()
  expect(sql(`select count(*) from public.favorites where user_id = ${user(email)}`)).toBe('1')
})
