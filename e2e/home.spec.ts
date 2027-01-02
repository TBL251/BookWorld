import { expect, test, type Page } from '@playwright/test'
import { chooseAccount } from './chooseAccount'
import { tabAlongShelf } from './tabAlongShelf'

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test.describe(`home page, reduced motion: ${reducedMotion}`, () => {
    test.use({ contextOptions: { reducedMotion } })

    test('a featured book leads to its page and the cart', async ({ page }) => {
      await chooseAccount(page, 'Linh')
      await page.goto('/')
      await page.getByRole('link', { name: /Số đỏ.*89\.000đ/ }).click()
      await page.getByRole('button', { name: 'Thêm vào giỏ' }).click()
      await expect(page.getByRole('dialog', { name: 'Giỏ hàng' })).toContainText('Số đỏ')
    })

    test('moods, spines and genres open the right books', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('link', { name: /Cười cho nhẹ/ }).click()
      await expect(page.getByRole('article')).toHaveCount(5)
      await page.goBack()
      await page.getByRole('link', { name: 'Nói ít hơn', exact: true }).click()
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Nói ít hơn')
      await page.goBack()
      await page.getByRole('link', { name: 'Kinh tế', exact: true }).click()
      await expect(page.getByRole('article')).toHaveCount(3)
    })

    test('repeated navigation leaves a stable height', async ({ page }) => {
      await page.goto('/')
      // Before the page is drawn no font has been asked for, and `ready` would mean nothing.
      await expect(page.getByRole('heading', { level: 1 })).toContainText('MỞ MỘT TRANG')
      // The opening scene comes first, on its own.
      await expect(page.locator('.featured')).toBeAttached()
      await page.evaluate(() => document.fonts.ready)
      const height = () => page.evaluate(() => document.documentElement.scrollHeight)
      const before = await height()
      for (let i = 0; i < 4; i++) {
        await page.getByRole('navigation').getByRole('link', { name: 'Cửa hàng' }).click()
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
        await page.getByRole('link', { name: 'BookWorld', exact: true }).click()
        await expect(page.getByRole('heading', { level: 1 })).toContainText('MỞ MỘT TRANG')
      }
      await expect.poll(async () => Math.abs((await height()) - before)).toBeLessThanOrEqual(2)
    })
  })
}

test('the page needs no other server, and the opening scene is drawn before the rest', async ({ page, baseURL }) => {
  const elsewhere: string[] = []
  page.on('request', (request) => {
    if (!request.url().startsWith(baseURL!) && !request.url().startsWith('data:')) elsewhere.push(request.url())
  })
  await page.addInitScript(() => {
    const look = () => {
      if (document.querySelector('.hero')) Object.assign(window, { restAtFirst: document.querySelector('.featured') !== null })
      else requestAnimationFrame(look)
    }
    requestAnimationFrame(look)
  })
  // Chrome takes back its pretended setting while it reloads, and the page would save another place.
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const restAtFirst = () => page.evaluate(() => (window as unknown as { restAtFirst: boolean }).restAtFirst)
  await page.goto('/')
  await expect(page.locator('.featured')).toBeAttached()
  await expect.poll(restAtFirst).toBe(false)
  await page.evaluate(() => document.fonts.ready)
  const shown = await page.evaluate(() => [...document.fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family.replaceAll('"', '')))
  expect(shown).toEqual(expect.arrayContaining(['Be Vietnam Pro', 'Playfair Display', 'Playwrite VN']))
  expect(elsewhere).toEqual([])

  // A reload returns to the place where the reader was, so everything must be there at once.
  await expect(page.locator('html')).toHaveClass(/lenis/)
  const place = await page.locator('.featured').evaluate((shelf) => Math.round(shelf.getBoundingClientRect().top + scrollY + 200))
  await page.evaluate((y) => window.scrollTo(0, y), place)
  await page.reload()
  await expect(page.locator('.featured')).toBeAttached()
  await expect.poll(restAtFirst).toBe(true)
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(place)
  // So does coming back in the same tab by typing the address.
  await page.goto('/store')
  await page.goto('/')
  await expect.poll(restAtFirst).toBe(true)
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(place)
})

test('leaving before the fonts have come breaks nothing', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  let send = () => {}
  const wanted = new Promise<void>((resolve) => (send = resolve))
  await page.route('**/*.woff2', async (route) => {
    await wanted
    await route.continue()
  })
  await page.goto('/', { waitUntil: 'commit' })
  await page.getByRole('link', { name: 'Cửa hàng', exact: true }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
  send()
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(300)
  expect(errors).toEqual([])
})

test('the header follows the section under it', async ({ page }) => {
  await page.goto('/')
  const header = page.locator('header')
  await expect(header).toHaveAttribute('data-theme', 'light')
  await page.getByRole('heading', { name: 'Tám cuốn để bắt đầu' }).evaluate((h) => window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 100))
  await expect(header).toHaveAttribute('data-theme', 'dark')
})

test.describe('with motion', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } })

  /** The sideways shelf takes its height from the fonts, and follows the keyboard once the animations are set up. */
  const settled = async (page: Page) => {
    await expect(page.locator('.featured')).toBeAttached()
    await expect(page.locator('html')).toHaveClass(/lenis/)
    await page.evaluate(() => document.fonts.ready)
  }

  test('header, sections and footer share one background and one text colour', async ({ page }) => {
    await page.goto('/')
    const parts = page.locator('header, section[data-tone], footer')
    const themes = () => parts.evaluateAll((all) => [...new Set(all.map((part) => getComputedStyle(part).color))])
    const header = page.locator('header')
    await expect.poll(themes).toEqual(['rgb(20, 22, 43)'])
    await settled(page)
    await page.getByRole('heading', { name: 'Cả kệ sách, nhìn từ gáy' }).evaluate((h) => window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 200))
    await expect.poll(themes).toEqual(['rgb(243, 244, 248)'])
    await expect(header).toHaveCSS('background-color', 'rgb(38, 43, 99)')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect(header).toHaveCSS('background-color', 'rgb(20, 22, 43)')
    // Other pages get their own colours back.
    await page.getByRole('contentinfo').getByRole('link', { name: 'Cửa hàng' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
    await expect(header).toHaveCSS('background-color', 'rgb(243, 244, 248)')
    await expect(page.getByRole('contentinfo')).toHaveCSS('background-color', 'rgb(20, 22, 43)')
  })

  test('the keyboard brings every book of the sideways shelf into view', async ({ page }) => {
    await page.goto('/')
    await settled(page)
    await tabAlongShelf(page)
  })

  test('the light follows the pointer, and the store link works while a page turns', async ({ page }) => {
    await page.goto('/')
    const hero = page.locator('.hero')
    const x = () => hero.evaluate((element) => parseFloat(getComputedStyle(element).getPropertyValue('--x')))
    // The animation arrives after the page, so keep moving as a person would.
    await expect(async () => {
      await page.mouse.move(300, 400)
      await page.mouse.move(320, 420)
      await expect.poll(x, { timeout: 1500 }).toBeCloseTo(320, 0)
    }).toPass()
    await page.mouse.wheel(0, 250)
    // Halfway: the leaf stands neither flat on the right nor flat on the left.
    await expect.poll(() => page.locator('.hero-leaf').first().evaluate((leaf) => new DOMMatrix(getComputedStyle(leaf).transform).m11)).toBeLessThan(0.9)
    await page.getByRole('link', { name: 'KHÁM PHÁ CỬA HÀNG' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
  })
})

test('with reduced motion the light rests on the drawing', async ({ page }) => {
  await page.goto('/')
  await page.mouse.move(300, 400)
  await page.mouse.move(320, 420)
  await expect(page.locator('.hero')).not.toHaveAttribute('style', /--x/)
})

test('the member prices light up one at a time and lead to the card of their tier', async ({ page }) => {
  await page.goto('/')
  const prices = page.locator('.member-prices')
  const [silver, gold] = [/Silver.*15\.000đ.*−5%/, /Gold.*39\.000đ.*−10%/].map((name) => prices.getByRole('link', { name }))
  const ink = 'rgb(20, 22, 43)'
  await expect(gold).toHaveCSS('color', ink)
  await silver.focus()
  await page.keyboard.press('Tab')
  await expect(gold).toBeFocused()
  await expect(gold).toHaveCSS('color', 'rgb(227, 255, 59)')
  await expect(gold).toHaveCSS('opacity', '1')
  await expect(silver).toHaveCSS('color', ink)
  await expect(silver).toHaveCSS('opacity', '0.62')
  await expect(page.locator('section:has(.member-prices)')).toHaveCSS('color', ink)
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL('/membership#goi-gold')
  // Under the bar of the site, with the name of the tier on the screen.
  const heading = page.locator('#goi-gold').getByRole('heading', { name: 'Gold' })
  await expect.poll(() => heading.evaluate((h) => h.getBoundingClientRect().top - document.querySelector('header')!.offsetHeight)).toBeGreaterThanOrEqual(0)
  await expect(heading).toBeInViewport()
})
