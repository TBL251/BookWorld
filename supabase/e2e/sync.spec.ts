import { expect as usual, test, type Browser, type Page, type Route } from '@playwright/test'
import { sql } from '../tests/helpers.ts'
import { addToCart } from './addToCart.ts'
import { createAccount, signUp } from './signUp.ts'

// The notebook and the marks are kept in the browser and sent a moment later. These are the ways in which an entry got
// lost between the two.
// Loading, waiting for a pause, asking and sending take some seconds on a busy machine.
const expect = usual.configure({ timeout: 15_000 })
const EBOOK = '/ebook/thach-lam-ba-truyen-ngan'
const TRACKERS = '**/rest/v1/trackers**'

/** The same account on another device, without what the first one has stored. */
async function otherDevice(page: Page, browser: Browser) {
  const { origins } = await page.context().storageState()
  const session = origins.flatMap(({ localStorage }) => localStorage).filter(({ name }) => name.startsWith('sb-'))
  const context = await browser.newContext({
    ...{ baseURL: 'http://localhost:4173', reducedMotion: 'reduce' },
    storageState: { cookies: [], origins: [{ origin: 'http://localhost:4173', localStorage: session }] },
  })
  return context.newPage()
}

const user = (email: string) => `(select id from auth.users where email = '${email}')`
/** The pages of every entry that the server has. */
const entries = (email: string) =>
  JSON.parse(sql(`select jsonb_path_query_array(data, '$.sessions[*].pages') from public.trackers where user_id = ${user(email)}`) || '[]') as number[]
const sorted = (email: string) => entries(email).sort((a, b) => a - b)
/** The blocks with a mark, and the one where the reader stopped. */
const reading = (email: string) =>
  JSON.parse(
    sql(`select jsonb_build_object('marks', jsonb_path_query_array(marks, '$[*].block'), 'block', block) from public.reading_progress where user_id = ${user(email)}`) || 'null',
  ) as { marks: number[]; block: number } | null

async function openTracker(page: Page) {
  const loaded = page.waitForResponse((response) => response.url().includes('/trackers') && response.request().method() === 'GET')
  await page.goto('/tracker')
  await loaded
  await expect(page.getByLabel('Cuốn sách')).toBeVisible()
}
async function write(page: Page, pages: number) {
  await page.getByLabel('Cuốn sách').selectOption({ label: 'Số đỏ' })
  await page.getByLabel('Số trang').fill(String(pages))
  await page.getByRole('button', { name: 'Ghi vào sổ' }).click()
}
const shown = (page: Page, pages: number) => page.getByText(`${pages} trang, 0 phút`)

async function openEbook(page: Page, hash = '') {
  await page.goto(EBOOK + hash)
  await expect(page.getByRole('button', { name: 'Đánh dấu đoạn này' }).or(page.getByRole('button', { name: 'Bỏ đánh dấu' }))).toBeVisible()
}
const readOn = (page: Page, block: number) => page.locator(`#d${block}`).evaluate((element) => element.scrollIntoView())

const turn = (page: Page, state: 'hidden' | 'visible') =>
  page.evaluate((now) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => now })
    document.dispatchEvent(new Event('visibilitychange'))
  }, state)
const comeBack = async (page: Page) => {
  await turn(page, 'hidden')
  await turn(page, 'visible')
}
const slow = (page: Page) =>
  page.route('**/rest/v1/**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 250))
    await route.continue().catch(() => undefined)
  })

test('an entry survives a reload right after it was written', async ({ page }) => {
  const email = await signUp(page)
  await openTracker(page)
  await slow(page)
  await write(page, 44)
  await page.reload()
  await expect.poll(() => entries(email)).toEqual([44])
  await expect(shown(page, 44)).toBeVisible()
})

test('an entry written without a connection joins what another device wrote meanwhile', async ({ page, browser }) => {
  const email = await signUp(page)
  await openTracker(page)
  const other = await otherDevice(page, browser)
  await openTracker(other)
  await page.route(TRACKERS, (route) => route.abort())
  const failed = page.waitForEvent('requestfailed', (request) => request.url().includes('/trackers'))
  await write(page, 33)
  await failed
  await write(other, 44)
  await expect.poll(() => entries(email)).toEqual([44])

  await page.unroute(TRACKERS)
  await comeBack(page)
  await expect.poll(() => sorted(email)).toEqual([33, 44])
  await expect(shown(page, 33)).toBeVisible()
  await expect(shown(page, 44)).toBeVisible()
  // The other one has been open all the time and knows nothing of the 33 yet.
  await write(other, 55)
  await expect.poll(() => sorted(email)).toEqual([33, 44, 55])
})

test('reading on one device leaves the marks of another alone', async ({ page, browser }) => {
  const email = await signUp(page)
  await openEbook(page)
  const other = await otherDevice(page, browser)
  await openEbook(other, '#d5')
  await expect(other.locator('.is-current')).toHaveId('d5')
  await other.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await expect.poll(() => reading(email)?.marks).toEqual([5])
  await readOn(page, 9)
  await expect.poll(() => reading(email)).toEqual({ marks: [5], block: 9 })

  // Marks on both, neither of which the other one has seen.
  await page.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await expect.poll(() => reading(email)?.marks).toEqual([5, 9])
  await expect(page.getByRole('button', { name: /^Dấu trang/ })).toContainText('2')
  // And one that is taken off stays off.
  await other.getByRole('button', { name: 'Bỏ đánh dấu' }).click()
  await expect.poll(() => reading(email)?.marks).toEqual([9])
  await readOn(page, 12)
  await expect.poll(() => reading(email)).toEqual({ marks: [9], block: 12 })
})

test('a mark made right after coming back to the tab is kept', async ({ page }) => {
  const email = await signUp(page)
  await openEbook(page)
  await expect.poll(() => reading(email)).not.toBeNull()
  await slow(page)
  await comeBack(page)
  await page.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await expect.poll(() => reading(email)?.marks).toEqual([0])
  await page.reload()
  await expect(page.getByRole('button', { name: /^Dấu trang/ })).toContainText('1')
})

test('leaving the account asks first when something could not be saved', async ({ page }) => {
  const email = await signUp(page)
  await openTracker(page)
  await page.route('http://localhost:14321/**', (route) => route.abort())
  await write(page, 55)
  await page.getByRole('link', { name: /^Tài khoản ./ }).click()
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Còn phần chưa lưu' })).toBeVisible()
  await page.getByRole('button', { name: 'Ở lại' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')

  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
  await page.getByRole('button', { name: 'Vẫn đăng xuất' }).click()
  await expect(page.getByRole('heading', { name: 'Đăng nhập' })).toBeVisible()
  const left = () => page.evaluate(() => ['tracker', 'reading', 'confirmed'].map((name) => localStorage.getItem(`bookworld:${name}:v1`) ?? '{}'))
  await expect.poll(left).toEqual(['{}', '{}', '{}'])
  expect(entries(email)).toEqual([])
})

test('an entry whose answer got lost is kept once', async ({ page }) => {
  const email = await signUp(page)
  await openTracker(page)
  await page.route(TRACKERS, async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    await route.fetch()
    await route.abort()
  })
  await write(page, 77)
  await expect.poll(() => entries(email)).toEqual([77])
  // The answer is taken away a moment after the server has written.
  await page.unrouteAll({ behavior: 'wait' })
  await comeBack(page)
  await write(page, 78)
  await expect.poll(() => sorted(email)).toEqual([77, 78])
  await page.reload()
  await expect(shown(page, 77)).toHaveCount(1)
})

test('a copy from before this way of saving gives way to the server', async ({ page }) => {
  const email = await signUp(page)
  const notebook = (pages: number) => ({
    ...{ shelves: {}, goals: { week: 0, month: 0 } },
    sessions: [{ id: `old-${pages}`, bookId: 'so-do', date: '2026-12-30', pages, minutes: 0 }],
  })
  sql(`insert into public.trackers (user_id, data) values (${user(email)}, '${JSON.stringify(notebook(9))}')`)
  const id = sql(`select ${user(email)}`)
  await page.evaluate(
    ([account, old]) => {
      localStorage.removeItem('bookworld:confirmed:v1')
      localStorage.setItem('bookworld:tracker:v1', JSON.stringify({ [account as string]: old }))
    },
    [id, notebook(1)] as const,
  )
  await openTracker(page)
  await expect(shown(page, 9)).toBeVisible()
  await expect(shown(page, 1)).toHaveCount(0)
  await write(page, 10)
  await expect.poll(() => sorted(email)).toEqual([9, 10])
})

test('nothing is written while the server cannot be read', async ({ page }) => {
  const email = await signUp(page)
  await openTracker(page)
  let written = 0
  await page.route(TRACKERS, (route) => {
    if (route.request().method() !== 'POST') return route.abort()
    written += 1
    return route.continue()
  })
  const failed = page.waitForEvent('requestfailed', (request) => request.url().includes('/trackers'))
  await write(page, 99)
  await failed
  await page.waitForTimeout(500)
  expect(written).toBe(0)
  await page.unroute(TRACKERS)
  await comeBack(page)
  await expect.poll(() => entries(email)).toEqual([99])
})

test('two tabs that write at the same time both keep their entry', async ({ page }) => {
  const email = await signUp(page)
  await openTracker(page)
  const tab = await page.context().newPage()
  await openTracker(tab)
  await slow(page)
  const sending = page.waitForRequest((request) => request.url().includes('/trackers'))
  await write(page, 10)
  await sending
  await write(tab, 20)
  await expect.poll(() => sorted(email)).toEqual([10, 20])
  for (const view of [page, tab]) for (const pages of [10, 20]) await expect(shown(view, pages)).toBeVisible()
})

test('what the server refuses is kept here, told, and not sent again and again', async ({ page }) => {
  await signUp(page)
  await openTracker(page)
  let sent = 0
  await page.route(TRACKERS, (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    sent += 1
    return route.fulfill({ status: 400, json: { code: '23514', message: 'too large', details: null, hint: null } })
  })
  await write(page, 11)
  await expect(page.getByRole('alert').filter({ hasText: 'Máy chủ không nhận' })).toBeVisible()
  for (let i = 0; i < 2; i++) {
    const loaded = page.waitForResponse((response) => response.url().includes('/trackers') && response.request().method() === 'GET')
    await comeBack(page)
    await loaded
    await page.waitForTimeout(1300)
  }
  expect(sent).toBe(1)
  await expect(shown(page, 11)).toBeVisible()
})

const READING = '**/rest/v1/reading_progress**'
/** By a link: loading the page again would bring along what the server has. */
const followToEbook = (page: Page) => page.locator(`a[href="${EBOOK}"]`).first().click()

test('an ebook opened for the first time without a connection joins what another device has', async ({ page, browser }) => {
  const email = await signUp(page)
  await page.goto('/ebook')
  const other = await otherDevice(page, browser)
  await openEbook(other, '#d9')
  await other.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await expect.poll(() => reading(email)).toEqual({ marks: [9], block: 9 })

  await page.route(READING, (route) => route.abort())
  const failed = page.waitForEvent('requestfailed', (request) => request.url().includes('/reading_progress'))
  await followToEbook(page)
  await page.getByRole('button', { name: 'Đánh dấu đoạn này' }).click()
  await failed
  await page.unroute(READING)
  await comeBack(page)
  await expect.poll(() => reading(email)).toEqual({ marks: [0, 9], block: 9 })
})

test('opening an ebook does not take back the place where another device stopped, but reading on does', async ({ page, browser }) => {
  const email = await signUp(page)
  await page.goto('/ebook')
  const other = await otherDevice(page, browser)
  await openEbook(other, '#d9')
  await expect.poll(() => reading(email)?.block).toBe(9)
  const asked = page.waitForResponse((response) => response.url().includes('/reading_progress'))
  await followToEbook(page)
  await asked
  await page.waitForTimeout(2000)
  expect(reading(email)?.block).toBe(9)
  await readOn(page, 12)
  await expect.poll(() => reading(email)?.block).toBe(12)
})

test('reading on at once in an ebook opened for the first time here keeps the new place', async ({ page, browser }) => {
  const email = await signUp(page)
  await page.goto('/ebook')
  const other = await otherDevice(page, browser)
  await openEbook(other, '#d9')
  await expect.poll(() => reading(email)?.block).toBe(9)
  await followToEbook(page)
  await readOn(page, 30)
  await expect.poll(() => reading(email)?.block).toBe(30)
})

const API = 'http://localhost:14321/**'
/** No answer at all, until the returned function is called. What was asked before that stays without one: taking the
    route away instead would let it through. */
async function hang(page: Page) {
  let hanging = true
  const held: Route[] = []
  await page.route(API, (route) => (hanging ? void held.push(route) : route.continue()))
  return { held, end: () => (hanging = false) }
}
const signInForm = (page: Page) => page.getByRole('heading', { name: 'Đăng nhập' })
const toAccount = (page: Page) => page.getByRole('link', { name: /^Tài khoản ./ }).click()
const signOut = (page: Page) => page.getByRole('button', { name: 'Đăng xuất', exact: true }).click()
const hasSession = (page: Page) => page.evaluate(() => Object.keys(localStorage).some((name) => /^sb-.+-auth-token$/.test(name)))

for (const expired of [false, true]) {
  test(`leaving anyway takes a moment while the network hangs${expired ? ', also when the session has to be renewed' : ''}`, async ({ page }) => {
    test.setTimeout(60_000)
    const email = await signUp(page)
    await openTracker(page)
    const network = await hang(page)
    await write(page, 55)
    if (expired)
      await page.evaluate(() => {
        const key = Object.keys(localStorage).find((name) => /^sb-.+-auth-token$/.test(name))!
        localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), expires_at: 1 }))
      })
    await toAccount(page)
    await signOut(page)
    await page.getByRole('button', { name: 'Vẫn đăng xuất' }).click()
    await expect(signInForm(page)).toBeVisible({ timeout: 1000 })
    await expect(page.getByRole('banner').getByRole('alert')).toBeHidden()
    expect(await hasSession(page)).toBe(false)

    // In the same tab: what still hangs holds the next person back for 15 seconds at most.
    network.end()
    await createAccount(page)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào', { timeout: 25_000 })
    expect(entries(email)).toEqual([])
  })
}

test('leaving with everything saved does not wait for a network that hangs', async ({ page }) => {
  await signUp(page)
  await hang(page)
  await signOut(page)
  await expect(signInForm(page)).toBeVisible({ timeout: 5000 })
})

test('what one account still had to send never reaches the next one', async ({ page }) => {
  test.setTimeout(60_000)
  await signUp(page)
  await addToCart(page, 'truyen-kieu')
  const network = await hang(page)
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Thêm một cuốn Truyện Kiều' }).click()
  await page.keyboard.press('Escape')
  await toAccount(page)
  await signOut(page)
  await expect(signInForm(page)).toBeVisible()
  network.end()
  const next = await createAccount(page)
  await expect.poll(() => hasSession(page)).toBe(true)
  // Only now the connection of before breaks off.
  for (const route of network.held) await route.abort().catch(() => undefined)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào', { timeout: 25_000 })
  await page.waitForTimeout(1000)
  expect(sql(`select count(*) from public.cart_items where user_id = ${user(next)}`)).toBe('0')
})

test('whoever signs in right after someone left is not thrown out again', async ({ page }) => {
  await signUp(page)
  await page.route('**/auth/v1/logout**', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.continue()
  })
  await signOut(page)
  await createAccount(page)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
  await page.waitForTimeout(2000)
  expect(await hasSession(page)).toBe(true)
})
