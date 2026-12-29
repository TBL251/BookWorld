import { expect, test, type Page } from '@playwright/test'

/** A pretend speech engine: each piece "takes" `ms`, and everything said is recorded. */
const fakeSpeech = (page: Page, { ms = 250, lang = 'vi-VN' } = {}) =>
  page.addInitScript(
    ({ ms, lang }) => {
      const said: { text: string; rate: number }[] = []
      let timer = 0
      class Utterance {
        rate = 1
        onend?: () => void
        text: string
        constructor(text: string) {
          this.text = text
        }
      }
      const engine = Object.assign(new EventTarget(), {
        getVoices: () => [{ lang, name: 'Giả' }],
        cancel: () => clearTimeout(timer),
        speak: (utterance: Utterance) => {
          said.push({ text: utterance.text, rate: utterance.rate })
          timer = window.setTimeout(() => utterance.onend?.(), ms)
        },
      })
      Object.defineProperty(window, 'speechSynthesis', { value: engine })
      Object.assign(window, { SpeechSynthesisUtterance: Utterance, said })
    },
    { ms, lang },
  )
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: { text: string; rate: number }[] }).said)
const current = (page: Page) => page.locator('.reader-text p.is-current')

test('the voice moves through the text, pauses, and continues from the same place', async ({ page }) => {
  await fakeSpeech(page)
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await page.getByRole('button', { name: 'Nghe', exact: true }).click()
  await page.waitForFunction(() => Number(document.querySelector('.reader-text p.is-current')!.id.slice(1)) >= 3)
  await page.getByRole('button', { name: 'Tạm dừng' }).click()
  const heard = (await said(page)).map((piece) => piece.text).join(' ')
  const text = await page.locator('.reader-text p').evaluateAll((all) => all.slice(0, 3).map((p) => p.textContent).join(' '))
  expect(heard.startsWith(text)).toBe(true)

  const paused = await current(page).getAttribute('id')
  await page.waitForTimeout(800)
  await expect(current(page)).toHaveId(paused!)
  await page.getByRole('button', { name: 'Đoạn sau' }).click()
  await expect(current(page)).toHaveId(`d${Number(paused!.slice(1)) + 1}`)
  await page.getByLabel('Tốc độ').selectOption('1.5')
  await expect.poll(async () => (await said(page)).at(-1)!.rate).toBe(1.5)
  await page.getByRole('button', { name: 'Đóng phần nghe' }).click()
  const { length } = await said(page)
  await page.waitForTimeout(600)
  expect(await said(page)).toHaveLength(length)
})

test('listening goes on to the next chapter and stops when the page is left', async ({ page }) => {
  await fakeSpeech(page, { ms: 15 })
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await page.getByRole('button', { name: 'Nghe', exact: true }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Nhà mẹ Lê' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()
  await page.getByRole('link', { name: 'Cửa hàng' }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
  // The new page shows a moment before the old one is taken down, and a piece takes only 15 ms here.
  await page.waitForTimeout(100)
  const { length } = await said(page)
  await page.waitForTimeout(300)
  expect(await said(page)).toHaveLength(length)
})

test('a locked ebook is only heard to the end of the sample', async ({ page }) => {
  await fakeSpeech(page, { ms: 15 })
  await page.goto('/ebook/truyen-kieu')
  await page.getByRole('button', { name: 'Nghe', exact: true }).click()
  await expect(page.getByText('Hết phần nghe thử.')).toBeVisible({ timeout: 10_000 })
  expect(await said(page)).toHaveLength(12)
})

test('without a Vietnamese voice the page says what to do', async ({ page }) => {
  await fakeSpeech(page, { lang: 'en-US' })
  await page.goto('/ebook/truyen-kieu')
  await page.getByRole('button', { name: 'Nghe', exact: true }).click()
  await expect(page.getByText('chưa có giọng đọc tiếng Việt')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nghe tiếp' })).toBeVisible()
  expect(await said(page)).toHaveLength(0)
})
