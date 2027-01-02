import { expect, test, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { buyTier } from '../../e2e/buyTier'
import { fakeSpeech, said } from '../../e2e/fakeSpeech'
import { layoutFaults } from '../../e2e/layout'
import { signUp } from './signUp'

interface Heard {
  /** What the file says, see `recordings`. */
  text: string
  rate: number
  from: number
}

/**
 * A pretend player, because not every browser of the tests has an MP3 decoder: each file "takes" `ms`. Like a real one it
 * forgets its speed with every new file, unless that is also the default.
 */
const fakePlayer = (page: Page, ms: number) =>
  page.addInitScript((ms) => {
    const heard: unknown[] = []
    class Player extends EventTarget {
      playbackRate = 1
      defaultPlaybackRate = 1
      currentTime = 0
      ended = false
      #src = ''
      #timer = 0
      #ready = Promise.resolve()
      get src() {
        return this.#src
      }
      set src(src) {
        clearTimeout(this.#timer)
        this.#src = src
        this.playbackRate = this.defaultPlaybackRate
        this.currentTime = 0
        this.ended = false
        this.#ready = new Promise((resolve) =>
          setTimeout(() => {
            this.dispatchEvent(new Event('loadedmetadata'))
            resolve()
          }),
        )
      }
      async play() {
        const src = this.#src
        // The moment of silence that unlocks the player.
        if (src.startsWith('data:')) return
        const text = await (await fetch(src)).text()
        await this.#ready
        if (src !== this.#src) throw new DOMException('Another file', 'AbortError')
        heard.push({ text, rate: this.playbackRate, from: this.currentTime })
        // As far as it has come when someone stops it.
        this.currentTime = 7
        this.#timer = window.setTimeout(() => {
          this.ended = true
          this.dispatchEvent(new Event('ended'))
        }, ms)
      }
      pause() {
        clearTimeout(this.#timer)
      }
    }
    Object.assign(window, { Audio: Player, heard })
  }, ms)
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: Heard[] }).heard)
const texts = async (page: Page) => (await heard(page)).map(({ text }) => text)

const markOf = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 8)
const chapters = JSON.parse(readFileSync('src/data/ebooks/thach-lam-ba-truyen-ngan.json', 'utf8')) as { blocks: string[] }[]
/** Recordings of the free ebook whose sound is the name of the voice and the paragraph. `late` is how long each takes to arrive. */
const recordings = async (page: Page, { voices = ['nu-bac'], parts = 1, late = 0, changed = -1, missing = -1 } = {}) => {
  const voice = Object.fromEntries(
    chapters.flatMap(({ blocks }, c) =>
      blocks.flatMap((text, b) =>
        b === missing ? [] : [[`c${c}-b${b}`, { text: b === changed ? '00000000' : markOf(text), parts: Array.from({ length: parts }, (_, p) => ({ file: `c${c}-b${b}-${p}-00000000.mp3`, seconds: 1 })) }]],
      ),
    ),
  )
  await page.route('**/api/audio/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/manifest')) return route.fulfill({ json: { voices: Object.fromEntries(voices.map((id) => [id, voice])) } })
    await new Promise((resolve) => setTimeout(resolve, late))
    const [, id, c, b, p] = path.match(/([a-z-]+)\/c(\d+)-b(\d+)-(\d+)-/)!
    await route.fulfill({ contentType: 'audio/mpeg', body: `${id} ${c}.${b}.${p}` })
  })
}
const open = (page: Page, ebook = 'thach-lam-ba-truyen-ngan') => page.goto(`/ebook/${ebook}`)
const listen = (page: Page) => page.getByRole('button', { name: 'Nghe', exact: true }).dispatchEvent('click')
const current = (page: Page) => page.locator('.reader-text p.is-current')

test('a real recording is heard, and keeps its speed in the next paragraph', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'not every browser here can play an MP3')
  await page.addInitScript(() => {
    const Real = Audio
    Object.assign(window, { Audio: class { constructor() { return Object.assign(window, { player: new Real() }).player } } })
  })
  const player = () => page.evaluate(() => {
    const { src, playbackRate, currentTime, paused } = (window as unknown as { player: HTMLAudioElement }).player
    return { src, playbackRate, moving: !paused && currentTime > 0 }
  })
  await open(page)
  await listen(page)
  await expect(current(page)).toHaveId('d1')
  expect((await player()).src).toMatch(/^blob:/)
  await page.getByLabel('Tốc độ').selectOption('1.5')
  const { src } = await player()
  await expect.poll(async () => (await player()).src).not.toBe(src)
  await expect.poll(player).toMatchObject({ playbackRate: 1.5, moving: true })
  await expect(page.getByText('Giọng đọc AI')).toBeVisible()
})

test('the parts of a paragraph follow each other, and a pause goes on where it was', async ({ page }) => {
  // Long enough to be stopped in the middle of one, and not between two.
  await fakePlayer(page, 600)
  await recordings(page, { parts: 2 })
  await open(page)
  await listen(page)
  await expect.poll(async () => (await texts(page)).slice(0, 4)).toEqual(['nu-bac 0.0.0', 'nu-bac 0.0.1', 'nu-bac 0.1.0', 'nu-bac 0.1.1'])
  await page.getByRole('button', { name: 'Tạm dừng' }).click()
  const before = await heard(page)
  await page.waitForTimeout(900)
  expect(await heard(page)).toHaveLength(before.length)
  await page.getByRole('button', { name: 'Nghe tiếp' }).click()
  await expect.poll(async () => (await heard(page))[before.length]).toMatchObject({ text: before.at(-1)!.text, from: 7 })
  // The next one begins at its beginning.
  await expect.poll(async () => (await heard(page))[before.length + 1]).toMatchObject({ from: 0 })
})

test('only the last choice is heard when voice, chapter and speed change while a file is on its way', async ({ page }) => {
  await fakePlayer(page, 400)
  await recordings(page, { voices: ['nu-bac', 'nam-nam'], late: 900 })
  await open(page)
  await listen(page)
  await page.getByLabel('Giọng đọc').selectOption('nam-nam')
  await page.getByLabel('Chọn phần').selectOption('1')
  await page.getByLabel('Tốc độ').selectOption('0.85')
  await expect.poll(async () => (await heard(page)).slice(0, 2)).toMatchObject([{ text: 'nam-nam 1.0.0', rate: 0.85 }, { text: 'nam-nam 1.1.0', rate: 0.85 }])
  await expect(page.getByLabel('Giọng đọc')).toHaveValue('nam-nam')
  await page.getByRole('button', { name: 'Đóng phần nghe' }).click()
  const { length } = await heard(page)
  await page.waitForTimeout(1200)
  expect(await heard(page)).toHaveLength(length)
  // The choice stays for the next time.
  await page.reload()
  await listen(page)
  await expect(page.getByLabel('Giọng đọc')).toHaveValue('nam-nam')
})

test('a guest hears twelve paragraphs of a locked ebook, a Platinum member what comes after', async ({ page }) => {
  await fakePlayer(page, 20)
  await fakeSpeech(page, { lang: 'en-US' })
  const given: Record<string, number> = {}
  page.on('response', (response) => {
    const block = response.url().match(/truyen-kieu\/nu-bac\/c0-b(\d+)-/)?.[1]
    if (block) given[block] = response.status()
  })
  await open(page, 'truyen-kieu')
  await listen(page)
  await expect(page.getByText('Hết phần nghe thử.')).toBeVisible({ timeout: 15_000 })
  expect(Object.values(given)).toEqual(Array(12).fill(200))

  await signUp(page)
  await buyTier(page, 'Platinum')
  await open(page, 'truyen-kieu')
  await listen(page)
  // The recordings of the tests end after the fourteenth, and this browser has no voice to go on with.
  await expect(page.getByText('Đoạn này chưa có bản thu.')).toBeVisible({ timeout: 15_000 })
  expect(given).toMatchObject({ 12: 200, 13: 200 })
  await expect(current(page)).toHaveId('d14')
})

test('a tier that has ended meanwhile is said, and nothing is read past it', async ({ page }) => {
  await fakePlayer(page, 20)
  await fakeSpeech(page)
  await recordings(page)
  await page.route('**/c0-b2-*', (route) => route.fulfill({ status: 403, json: { error: '' } }))
  await open(page)
  await listen(page)
  await expect(page.getByText('Phiên đăng nhập hoặc gói thành viên đã hết hạn.')).toBeVisible()
  expect(await texts(page)).toEqual(['nu-bac 0.0.0', 'nu-bac 0.1.0'])
  expect(await said(page)).toEqual([])
})

test('without the recordings the voice of the browser takes over', async ({ page }) => {
  await fakePlayer(page, 20)
  await fakeSpeech(page)
  await page.route('**/api/audio/**', (route) => route.fulfill({ status: 502, body: '' }))
  await open(page)
  await listen(page)
  await expect.poll(async () => (await said(page)).length).toBeGreaterThan(1)
  await expect(page.getByLabel('Giọng đọc')).toBeHidden()
  await expect(page.getByText('Giọng đọc AI')).toBeHidden()
})

for (const [name, options] of [['that changed is not read from its old recording', { changed: 1 }], ['without a recording is read by the browser', { missing: 1 }]] as const) {
  test(`a paragraph ${name}, and the recordings go on after it`, async ({ page }) => {
    await fakePlayer(page, 50)
    await fakeSpeech(page, { ms: 20 })
    await recordings(page, options)
    await open(page)
    await listen(page)
    await expect.poll(async () => (await texts(page)).slice(0, 3)).toEqual(['nu-bac 0.0.0', 'nu-bac 0.2.0', 'nu-bac 0.3.0'])
    expect((await said(page)).map(({ text }) => text).join(' ')).toBe(chapters[0].blocks[1])
  })
}

test('the bar fits the narrowest phones, and a voice without recordings cannot be chosen', async ({ page }) => {
  await fakePlayer(page, 10_000)
  await recordings(page, { voices: ['nu-bac', 'nam-bac', 'nu-nam'] })
  await open(page)
  await listen(page)
  await expect(page.getByLabel('Giọng đọc').locator('option')).toHaveText(['Nữ miền Bắc', 'Nam miền Bắc', 'Nữ miền Nam', 'Nam miền Nam (đang cập nhật)'])
  await expect(page.getByLabel('Giọng đọc').locator('option').last()).toBeDisabled()
  for (const width of [320, 375, 1024]) {
    await page.setViewportSize({ width, height: 700 })
    const bar = page.getByRole('group', { name: 'Nghe sách' })
    expect(await bar.evaluate((element) => element.scrollWidth - element.clientWidth), `${width}px`).toBeLessThanOrEqual(0)
    const small = (await layoutFaults(page)).filter((fault) => /is only|too wide/.test(fault))
    expect(small, `${width}px`).toEqual([])
  }
})

test('the lock screen shows the chapter and moves through the paragraphs', async ({ page }) => {
  await page.addInitScript(() => {
    const handlers: Record<string, unknown> = {}
    Object.assign(window, { handlers })
    Object.defineProperty(navigator, 'mediaSession', { value: { metadata: null, setActionHandler: (name: string, act: unknown) => (handlers[name] = act) } })
    Object.assign(window, { MediaMetadata: class { constructor(data: object) { Object.assign(this, data) } } })
  })
  await fakePlayer(page, 10_000)
  await recordings(page)
  await open(page)
  await listen(page)
  await expect.poll(() => page.evaluate(() => ({ ...navigator.mediaSession.metadata }))).toMatchObject({ title: 'Gió lạnh đầu mùa', artist: 'Thạch Lam', album: 'Ba truyện ngắn' })
  const press = (name: string) => page.evaluate((name) => (window as unknown as { handlers: Record<string, () => void> }).handlers[name](), name)
  await press('nexttrack')
  await expect(current(page)).toHaveId('d1')
  await press('pause')
  await expect(page.getByRole('button', { name: 'Nghe tiếp' })).toBeVisible()
  await press('play')
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible()
})
