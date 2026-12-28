import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { ebooks, type Chapter } from '../../src/data/ebooks.ts'
import { signUp } from './signUp.ts'

test('the online build holds no ebook text', () => {
  const site = readdirSync('dist-supabase', { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.(js|json|html|map)$/.test(name))
    .map((name) => readFileSync(`dist-supabase/${name}`, 'utf8'))
  // Proof that the search reads the right files: these first words are printed on the cover.
  expect(site.some((text) => text.includes('mùa đông đột nhiên đến'))).toBe(true)
  for (const { id } of ebooks) {
    const chapters = JSON.parse(readFileSync(`src/data/ebooks/${id}.json`, 'utf8')) as Chapter[]
    const [end] = chapters.at(-1)!.blocks.at(-1)!.split('\n').slice(-1)
    expect(end.length, id).toBeGreaterThan(10)
    expect(site.filter((text) => text.includes(end)), id).toEqual([])
  }
})

test('the server sends a sample until the tier includes the ebook', async ({ page }) => {
  const sent = async (id: string) => {
    const answer = page.waitForResponse((response) => response.url().endsWith('/rpc/get_ebook'))
    await page.goto(`/ebook/${id}`)
    return (await (await answer).json()) as { full: boolean; chapters: Chapter[] }
  }
  expect(await sent('thach-lam-ba-truyen-ngan')).toMatchObject({ full: true, chapters: { length: 3 } })
  await expect(page.getByText('Hết phần đọc thử')).toBeHidden()

  const sample = await sent('truyen-kieu')
  expect([sample.full, sample.chapters.length, sample.chapters[0].blocks.length]).toEqual([false, 1, 12])
  await expect(page.locator('.reader-text p')).toHaveCount(12)
  await expect(page.getByText('Hết phần đọc thử')).toBeVisible()

  await signUp(page)
  await page.goto('/membership')
  await page.getByRole('button', { name: 'Chọn Platinum' }).click()
  await page.getByRole('button', { name: 'Đổi sang Platinum' }).click()
  await expect(page.getByText('Đã đổi sang gói Platinum.')).toBeVisible()
  expect(await sent('truyen-kieu')).toMatchObject({ full: true, chapters: { length: 10 } })
  await expect(page.getByLabel('Chọn phần').locator('option')).toHaveCount(10)
})

test('an ebook that cannot be fetched says so', async ({ page }) => {
  await page.route('**/rpc/get_ebook', (route) => route.abort())
  await page.goto('/ebook/truyen-kieu')
  await expect(page.getByText('Chưa tải được nội dung')).toBeVisible()
})
