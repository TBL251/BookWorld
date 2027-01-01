import { expect, test, type Page } from '@playwright/test'

/** A pretend speech engine: each piece "takes" `ms`, and everything said is recorded. Voices are known `late` ms after they are first asked for. */
const fakeSpeech = (page: Page, { ms = 250, lang = 'vi-VN', late = 0 } = {}) =>
  page.addInitScript(
    ({ ms, lang, late }) => {
      let known = late === 0
      let asked = false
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
        getVoices: () => {
          if (!known && !asked) {
            asked = true
            setTimeout(() => {
              known = true
              engine.dispatchEvent(new Event('voiceschanged'))
            }, late)
          }
          return known ? [{ lang, name: 'Giả' }] : []
        },
        cancel: () => clearTimeout(timer),
        speak: (utterance: Utterance) => {
          said.push({ text: utterance.text, rate: utterance.rate })
          timer = window.setTimeout(() => utterance.onend?.(), ms)
        },
      })
      Object.defineProperty(window, 'speechSynthesis', { value: engine })
      Object.assign(window, { SpeechSynthesisUtterance: Utterance, said })
    },
    { ms, lang, late },
  )
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: { text: string; rate: number }[] }).said)
const current = (page: Page) => page.locator('.reader-text p.is-current')
/** The voice starts at the paragraph in view. A real click may scroll the page first: Playwright does so in Firefox. */
const listenFromTheTop = (page: Page) => page.getByRole('button', { name: 'Nghe', exact: true }).dispatchEvent('click')

test('the voice moves through the text, pauses, and continues from the same place', async ({ page }) => {
  await fakeSpeech(page)
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await listenFromTheTop(page)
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
  await listenFromTheTop(page)
  await expect(page.getByText('Hết phần nghe thử.')).toBeVisible({ timeout: 10_000 })
  expect(await said(page)).toHaveLength(12)
})

test('without a Vietnamese voice the page says what to do', async ({ page }) => {
  await fakeSpeech(page, { lang: 'en-US' })
  await page.goto('/ebook/truyen-kieu')
  await page.getByRole('button', { name: 'Nghe', exact: true }).click()
  await expect(page.getByText('Đang tìm giọng đọc…')).toBeVisible()
  await expect(page.getByText('chưa có giọng đọc tiếng Việt')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nghe tiếp' })).toBeVisible()
  expect(await said(page)).toHaveLength(0)
})

test('a voice that arrives late starts to read, but not after the controls were closed', async ({ page }) => {
  await fakeSpeech(page, { late: 1000 })
  await page.goto('/ebook/truyen-kieu')
  const listen = page.getByRole('button', { name: 'Nghe', exact: true })
  await listen.click()
  await expect(page.getByText('Đang tìm giọng đọc…')).toBeVisible()
  await page.getByRole('button', { name: 'Đóng phần nghe' }).click()
  await page.waitForTimeout(1300)
  await expect(page.getByRole('group', { name: 'Nghe sách' })).toBeHidden()
  expect(await said(page)).toHaveLength(0)

  await page.reload()
  await listen.click()
  await expect(page.getByText('Đang tìm giọng đọc…')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()
  await expect(page.getByText('Đang tìm giọng đọc…')).toBeHidden()
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(0)
})

test('without a Vietnamese voice its buttons wait', async ({ page }) => {
  await fakeSpeech(page, { lang: 'en-US' })
  await page.goto('/ebook/thach-lam-ba-truyen-ngan')
  await listenFromTheTop(page)
  await expect(page.getByRole('status').filter({ hasText: 'giọng' })).toBeVisible()
  for (const name of ['Nghe tiếp', 'Đoạn trước', 'Đoạn sau']) await expect(page.getByRole('button', { name })).toBeDisabled()
})
