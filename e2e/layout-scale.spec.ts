import { expect, test, type Page } from '@playwright/test'
import { layoutFaults, widths } from './layout'

/** Repeats the items of each list that `selector` finds until it has `count`, and gives the new ones a long name. */
const grow = async (page: Page, selector: string, count: number, nameSelector: string, name: string) => {
  await expect(page.locator(selector).first()).toBeAttached()
  await page.locator(selector).evaluateAll(
    (lists, { count, nameSelector, name }) => {
      for (const list of lists) {
        const items = [...list.children]
        for (let index = items.length; index < count; index++) {
          const copy = items[index % items.length].cloneNode(true) as HTMLElement
          // Without a name to change, as in a table, the item is its own.
          ;(copy.querySelector(nameSelector) ?? copy).textContent = name
          list.append(copy)
        }
      }
    },
    { count, nameSelector, name },
  )
}

const TIER = 'Thành viên gia đình nhiều thế hệ'
const crowds: { path: string; heading: string; crowd: (page: Page) => Promise<void> }[] = [
  {
    path: '/',
    heading: 'MỞ MỘT TRANG',
    crowd: async (page) => {
      await expect(page.locator('.featured')).toBeAttached()
      await grow(page, '.featured-list', 12, 'h3', 'Những ngày rất dài ở một thị trấn không có biển')
      await grow(page, 'ul:has(> li > .mood)', 8, '.text-mood', 'Nghỉ ngơi sau một tuần quá dài')
      await grow(page, '.shelf', 16, '.shelf-label a', 'Khoa học xã hội và nhân văn')
      await grow(page, '.member-prices', 6, '.member-price-name', TIER)
    },
  },
  {
    path: '/membership',
    heading: 'gói thành viên',
    crowd: async (page) => {
      await grow(page, '.tier-steps', 6, 'strong', TIER)
      await grow(page, '.tiers', 6, 'h2', TIER)
      await grow(page, '.tier-table tr', 7, 'i', TIER)
      await page.locator('.tier-table').evaluate((table) => table.style.setProperty('--tier-count', '6'))
    },
  },
  { path: '/ebook', heading: 'Đọc ngay', crowd: (page) => grow(page, '.ebook-row', 15, 'h2', 'Những truyện ngắn chọn lọc viết trước năm 1945') },
  { path: '/club', heading: 'Câu lạc bộ', crowd: (page) => grow(page, '[aria-label="Chọn câu lạc bộ"]', 6, 'span', 'Đọc chậm những cuốn sách dày vào cuối tuần') },
  { path: '/store', heading: 'Cửa hàng', crowd: (page) => grow(page, '[aria-label="Lọc theo thể loại"], [aria-label="Lọc theo tâm trạng"]', 16, 'span', 'Khoa học xã hội và nhân văn') },
]

for (const [device, options, sizes] of [
  ['a mouse', {}, widths],
  ['a finger', { hasTouch: true }, widths.filter((width) => width < 1024)],
] as const) {
  test.describe(`with ${device}`, () => {
    test.use(options)
    for (const { path, heading, crowd } of crowds) {
      test(`${path} holds more than it has today`, async ({ page }) => {
        await page.goto(path)
        await expect(page.getByRole('heading', { level: 1 })).toContainText(heading)
        await page.evaluate(() => document.fonts.ready)
        for (const width of sizes) {
          await page.setViewportSize({ width, height: 800 })
          expect.soft(await layoutFaults(page), `as it is, ${width}px`).toEqual([])
        }
        await crowd(page)
        for (const width of sizes) {
          await page.setViewportSize({ width, height: 800 })
          expect.soft(await layoutFaults(page), `with more, ${width}px`).toEqual([])
        }
      })
    }
  })
}

test('none of the titles and writers of today is cut', async ({ page }) => {
  await page.goto('/store')
  await expect(page.getByRole('article')).toHaveCount(24)
  await page.evaluate(() => document.fonts.ready)
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 })
    const cut = () => page.locator('article :is(h2, h2 + p)').evaluateAll((all) => all.filter((words) => words.scrollHeight > words.clientHeight + 1).map((words) => words.textContent))
    expect.soft(await cut(), `${width}px`).toEqual([])
  }
})

test('each club has a colour of its own', async ({ page }) => {
  await page.goto('/club')
  const colours: string[] = []
  const clubs = page.getByRole('group', { name: 'Chọn câu lạc bộ' }).getByRole('button')
  await expect(clubs).toHaveCount(3)
  for (const club of await clubs.all()) {
    await club.click()
    await expect(club).toHaveAttribute('aria-pressed', 'true')
    colours.push(await page.locator('.club-room').evaluate((room) => getComputedStyle(room).backgroundColor))
  }
  expect(colours).toEqual(['rgb(199, 203, 255)', 'rgb(227, 255, 59)', 'rgb(247, 198, 217)'])
  await expect(page.locator('meta[name=description]').last()).toHaveAttribute('content', /^Ba câu lạc bộ/)
})

test('with six tiers every card has room for its words, and the steps are swiped', async ({ page }) => {
  await page.goto('/membership')
  await grow(page, '.tiers', 6, 'h2', TIER)
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    const cards = await page.locator('.tier').evaluateAll((all) => all.map((card) => card.getBoundingClientRect()).map(({ width, height, top }) => ({ width, height, top })))
    for (const card of cards) expect(card.width, `${width}px`).toBeGreaterThanOrEqual(280)
    // As high as its neighbours: the stairs are for four.
    const first = cards.filter(({ top }) => top === cards[0].top)
    expect(first.length, `${width}px`).toBeGreaterThan(1)
    for (const card of first) expect(card.height).toBeCloseTo(cards[0].height, 0)
  }
})
