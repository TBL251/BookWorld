import { expect, test, type Page } from '@playwright/test'
import { tabAlongShelf } from './tabAlongShelf'

/** `hasTouch` makes the main pointer coarse. Not `isMobile`: Firefox has no such setting. */
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, contextOptions: { reducedMotion: 'no-preference' } } as const

/** The home page once its scenes are set up and its light is fully open. The scenes need the fonts for their measures. */
const openHome = async (page: Page) => {
  await page.goto('/')
  await expect(page.locator('.featured')).toBeAttached()
  await expect(page.locator('html')).toHaveClass(/lenis/)
  await page.evaluate(() => document.fonts.ready)
  await page.locator('.hero').evaluate((hero) => Promise.all(hero.getAnimations().map((animation) => animation.finished)))
}
/** Some browsers cannot pretend to be used with a finger. The one that tests run in on every machine can. */
const needsFinger = async (page: Page, browserName: string) => {
  const coarse = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
  test.skip(!coarse && browserName !== 'chromium', 'this browser always says that it has a mouse')
}
const height = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight)
/** Until the scenes have followed, which they do on the next frame. */
const scrollTo = (page: Page, y: number) =>
  page.evaluate(async (to) => {
    window.scrollTo(0, to)
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
  }, y)
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
/** For how long the book stands still under the header, from the top of the page on. */
const bookWay = (page: Page) => page.locator('.hero-room').evaluate((room) => room.clientHeight - room.querySelector<HTMLElement>('.hero')!.offsetHeight)
/** Where the light is, as in the styles: percents down the page, and a part of the width across. */
const light = (page: Page) =>
  page.locator('.hero').evaluate((hero) => {
    const style = getComputedStyle(hero)
    return { x: style.getPropertyValue('--x'), y: parseFloat(style.getPropertyValue('--y')) }
  })
const shelfScene = (page: Page) =>
  page.locator('.featured').evaluate((shelf) => ({
    start: shelf.getBoundingClientRect().top + scrollY - document.querySelector('header')!.offsetHeight,
    way: shelf.clientHeight - shelf.querySelector<HTMLElement>('.featured-window')!.offsetHeight,
  }))
/** The angle of a leaf, in degrees: 0 flat on the pile, 180 turned over to the left. */
const angle = (page: Page, leaf: number) =>
  page.locator('.hero-leaf').nth(leaf).evaluate((element) => {
    const { m11, m13 } = new DOMMatrix(getComputedStyle(element).transform)
    return Math.round((Math.atan2(Math.abs(m13), m11) * 180) / Math.PI)
  })
/** Whether the open book stands still while the page scrolls. */
const pinned = (page: Page) => page.locator('.hero').evaluate((hero) => getComputedStyle(hero).position === 'sticky')
/** Every page prints its passage twice: to be read, and unseen under the light with the pen strokes. Both must break into the same lines. */
const strokesMatch = async (page: Page, sizes: [width: number, height: number][]) => {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height })
    const astray = () =>
      page.locator('.hero-face:not(.hero-face-back), .hero-page-right').evaluateAll((pages) => {
        // The end of a line of verse is a box without a width.
        const lines = (words: Element) =>
          [...words.getClientRects()].filter((line) => line.width > 1).map(({ left, right, top }) => [left, right, top].map(Math.round).join()).join(' ')
        return pages.filter((face) => lines(face.querySelector('.hero-lit .hero-marked')!) !== lines(face.querySelector(':scope > .hero-print .hero-marked')!)).length
      })
    await expect.poll(astray, { message: `${width}×${height}` }).toBe(0)
  }
}
/** The home page whose scenes cannot be downloaded, some time after it last reloaded itself for such a reason. */
const openWithoutScenes = async (page: Page, sinceReload: number) => {
  await page.addInitScript((ago) => sessionStorage.setItem('bookworld:reloaded-at', String(Date.now() - ago)), sinceReload)
  await page.route('**/motion-*.js', (route) => route.abort())
  await page.goto('/', { waitUntil: 'commit' })
}
const shelfStaysWithinReach = async (page: Page) => {
  await openWithoutScenes(page, 0)
  await expect(page.locator('.featured')).toBeVisible()
  await expect(page.locator('.featured-live')).toHaveCount(0)
  const last = page.locator('.featured-list > li').last()
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport({ ratio: 0.9 })
}
const staysLoaded = async (page: Page) => {
  let loads = 0
  // Not `domcontentloaded`: Firefox may still report the one of the blank tab.
  page.on('request', (request) => request.isNavigationRequest() && (loads += 1))
  await openWithoutScenes(page, 60_000)
  // A page that reloads itself does so several times in this while.
  await page.waitForTimeout(2000)
  expect(loads).toBe(1)
}

test.describe('with a finger', () => {
  test.use(phone)

  test('the scenes suit the size of the screen', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    for (const [width, height, scene] of [
      [320, 568, true],
      [375, 553, true],
      [390, 844, true],
      [768, 1024, true],
      [844, 390, false],
      [1180, 820, true],
    ] as const) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => pinned(page), { message: `${width}×${height}` }).toBe(scene)
      await expect(page.locator('.featured-live')).toHaveCount(scene ? 1 : 0)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect.poll(() => pinned(page)).toBe(false)
    await expect(page.locator('.featured-live')).toHaveCount(0)
    await expect(page.locator('.near')).toHaveCount(0)
  })

  test('the pages turn while the book stands still, and nothing sticks out', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    const way = await bookWay(page)
    expect(way).toBeGreaterThan(900)
    const lights: number[] = []
    for (let step = 0; step <= 20; step++) {
      await scrollTo(page, (way * step) / 20)
      await expect.poll(() => page.locator('.hero').evaluate((book) => book.getBoundingClientRect().top - document.querySelector('header')!.offsetHeight)).toBeCloseTo(0, 0)
      expect(await sideways(page), `step ${step}`).toBeLessThanOrEqual(0)
      lights.push((await light(page)).y)
    }
    // Up to the marked words on each of the three pages, down to the drawing in between, and in the end to the headline.
    const ups = lights.filter((y, i) => y < 40 && (lights[i - 1] ?? 68) >= 40)
    expect(ups, lights.join(' ')).toHaveLength(3)
    await expect.poll(() => light(page)).toEqual({ x: '25cqw', y: 24 })
    await expect.poll(() => angle(page, 0)).toBe(180)
    await expect.poll(() => angle(page, 1)).toBe(180)
    await scrollTo(page, 0)
    await expect.poll(() => angle(page, 0)).toBe(0)
    await page.getByRole('link', { name: 'KHÁM PHÁ CỬA HÀNG' }).tap()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cửa hàng')
  })

  for (const size of [
    { width: 320, height: 568 },
    { width: 375, height: 553 },
  ]) {
    test.describe(`${size.width}×${size.height}`, () => {
      test.use({ viewport: size })

      test('the light covers neither the passage nor the line at the foot', async ({ page, browserName }) => {
        await openHome(page)
        await needsFinger(page, browserName)
        const gaps = await page.locator('.hero-face:not(.hero-face-back), .hero-page-right').evaluateAll((pages) =>
          pages.flatMap((face) => {
            const style = getComputedStyle(face.querySelector('.hero-lit')!)
            // Such as `radial-gradient(72px at 78px 68%, ...)`.
            const [, radius, percent] = /([\d.]+)px at \S+ ([\d.]+)%/.exec(style.backgroundImage)!.map(Number)
            const y = (face.clientHeight * percent) / 100
            const print = face.querySelector(':scope > .hero-print')!
            const passage = print.querySelector<HTMLElement>('.hero-passage')!
            return [y - radius - passage.offsetTop - passage.offsetHeight, print.querySelector<HTMLElement>('.hero-foot')!.offsetTop - y - radius]
          }),
        )
        // Above and below, on three pages.
        expect(gaps).toHaveLength(6)
        expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0)
      })

      test('the words of the left page stay on it', async ({ page, browserName }) => {
        await openHome(page)
        await needsFinger(page, browserName)
        const outside = await page.locator('.hero > .hero-words').evaluate((words) => {
          const { right, bottom } = words.getBoundingClientRect()
          const text = document.createRange()
          text.selectNodeContents(words)
          return [...text.getClientRects()].filter((box) => box.right > right || box.bottom > bottom).length
        })
        expect(outside).toBe(0)
      })

      test('no book of the shelf is cut off', async ({ page, browserName }) => {
        await openHome(page)
        await needsFinger(page, browserName)
        const cut = await page.locator('.featured-window').evaluate((shelf) => {
          const { top, bottom } = shelf.getBoundingClientRect()
          const parts = [...shelf.querySelectorAll('article *')].map((part) => part.getBoundingClientRect())
          // The narrowest covers hide their author, which leaves a box without a size.
          return parts.filter((part) => part.width > 0 && (part.top < top || part.bottom > bottom)).length
        })
        expect(cut).toBe(0)
      })
    })
  }

  test('turning the device leaves no gap and no half-turned scene', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    const upright = await height(page)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect.poll(() => pinned(page)).toBe(false)
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(() => height(page)).toBe(upright)

    // Upright, scrolling leads the light of a tablet. On its side it does not, as on a computer.
    const endOfTurning = () => page.evaluate(() => window.scrollTo(0, document.querySelector('.featured')!.getBoundingClientRect().top + scrollY - innerHeight))
    for (const [width, height, last] of [
      [768, 1024, 24],
      [1024, 768, 68],
      [768, 1024, 24],
    ]) {
      await page.setViewportSize({ width, height })
      // The scenes are measured again a moment after a resize, so scroll until they have been.
      await expect(async () => {
        await scrollTo(page, 0)
        await endOfTurning()
        await expect.poll(() => angle(page, 1), { timeout: 1000 }).toBe(180)
        await expect.poll(async () => (await light(page)).y, { timeout: 1000 }).toBe(last)
      }, `${width}×${height}`).toPass()
    }
  })

  test('scrolling down brings all eight books by, and Back returns to the same one', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    const { start, way } = await shelfScene(page)
    const last = page.locator('.featured-list > li').last()
    await scrollTo(page, start + way)
    await expect.poll(() => last.evaluate((book) => book.getBoundingClientRect().right <= innerWidth && book.getBoundingClientRect().left >= 0)).toBe(true)

    const middle = Math.round(start + way / 2)
    await scrollTo(page, middle)
    const link = page.locator('.featured-list a[href^="/store/"]')
    const inView = () => link.evaluateAll((all) => all.findIndex((a) => a.getBoundingClientRect().left > 0 && a.getBoundingClientRect().right < innerWidth))
    await expect.poll(inView).toBeGreaterThan(0)
    await link.nth(await inView()).tap()
    await expect(page).toHaveURL(/\/store\/./)
    await page.goBack()
    await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(middle, -1)
  })

  test('the pen strokes lie under the marked words', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    await strokesMatch(page, [[320, 568], [375, 553], [430, 932], [600, 960], [820, 1180]])
  })

  test('the title of the shelf keeps clear of the first book', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    for (const [width, height] of [[280, 653], [320, 568], [390, 844], [412, 839]]) {
      await page.setViewportSize({ width, height })
      const gap = () =>
        page.locator('.featured-title h2').evaluate((title) => {
          const words = document.createRange()
          words.selectNodeContents(title)
          return document.querySelector('.featured-list > li')!.getBoundingClientRect().left - Math.max(...[...words.getClientRects()].map((line) => line.right))
        })
      await expect.poll(gap, { message: `${width}px` }).toBeGreaterThanOrEqual(16)
    }
  })

  test('the first book stands beside the title of the shelf, and no price runs under a heart', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    for (const [width, height] of [[320, 568], [390, 664], [768, 1024]]) {
      await page.setViewportSize({ width, height })
      // The scene is set up anew after a resize.
      await expect(async () => {
        await scrollTo(page, (await shelfScene(page)).start)
        await expect(page.locator('.featured-title h2')).toBeInViewport({ ratio: 1 })
        // The scrollbar of a computer, which a phone does not have, covers a little of it at 320px.
        await expect(page.locator('.featured-list > li').first()).toBeInViewport({ ratio: 0.9 })
      }, `${width}px`).toPass()
      const under = await page.locator('.featured-list article').evaluateAll((cards) =>
        cards.filter((card) => {
          const price = document.createRange()
          price.selectNodeContents(card.querySelector('a p:last-of-type')!)
          return price.getBoundingClientRect().right > card.querySelector('svg')!.getBoundingClientRect().left
        }).length,
      )
      expect(under, `${width}px`).toBe(0)
    }
  })

  test('without its scenes, every book of the shelf can still be reached', ({ page }) => shelfStaysWithinReach(page))

  test('scenes that keep failing do not reload the page again and again', ({ page }) => staysLoaded(page))

  test('no two books on the shelf touch', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    const { start, way } = await shelfScene(page)
    for (let step = 0; step <= 20; step++) {
      await scrollTo(page, start + (way * step) / 20)
      const gaps = await page.locator('.featured-list > li').evaluateAll((all) => {
        const seen = all.map((book) => book.getBoundingClientRect()).filter(({ left, right }) => right > 0 && left < innerWidth)
        return seen.slice(1).map((book, i) => Math.round(book.left - seen[i].right))
      })
      expect(Math.min(...gaps, 99), `step ${step}`).toBeGreaterThan(4)
    }
  })

  test('the keyboard brings every book of the shelf into view', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    await tabAlongShelf(page)
  })

  test('the middle of the screen does what a mouse would', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    // Slowly past a part of the page, noting how many items are lit at every stop.
    const pass = (list: string, item: string) =>
      page.evaluate(
        async ([list, item]) => {
          const box = document.querySelector(list)!.getBoundingClientRect()
          const start = box.top + scrollY - innerHeight / 2
          const items = [...document.querySelectorAll(item)]
          const lit = new Set<number>()
          let most = 0
          for (let y = 10; y < box.height; y += 40) {
            window.scrollTo(0, start + y)
            await new Promise((resolve) => setTimeout(resolve, 50))
            const near = items.filter((one) => one.classList.contains('near'))
            most = Math.max(most, near.length)
            for (const one of near) lit.add(items.indexOf(one))
          }
          return { lit: lit.size, most }
        },
        [list, item],
      )
    expect(await pass('ul:has(> li > .mood)', '.mood')).toEqual({ lit: await page.locator('.mood').count(), most: 1 })

    const footer = () => page.locator('footer').evaluate((element) => element.getBoundingClientRect().top + scrollY)
    const before = await footer()
    expect(await pass('.halves', '.half')).toEqual({ lit: 2, most: 1 })
    const listen = page.locator('.half-listen')
    await listen.evaluate((half) => window.scrollTo(0, half.getBoundingClientRect().top + scrollY - innerHeight / 2 + 60))
    await expect(listen).toHaveCSS('background-color', 'rgb(227, 255, 59)')
    await expect(listen).toHaveCSS('color', 'rgb(20, 22, 43)')
    await expect(page.locator('.half-read')).toHaveCSS('background-color', 'rgb(20, 22, 43)')
    await expect(page.locator('.half-read')).toHaveCSS('color', 'rgb(243, 244, 248)')
    await expect(listen.locator('path').first()).toHaveCSS('animation-name', 'half-sound')
    expect(await footer()).toBeCloseTo(before, 1)
  })

  test('the member price in the middle of the screen is lit, and all of them say what they cost', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    const gold = page.locator('.member-price').nth(1)
    await gold.evaluate((row) => window.scrollTo(0, row.getBoundingClientRect().top + scrollY - innerHeight / 2 + row.clientHeight / 2))
    await expect(gold).toHaveCSS('color', 'rgb(227, 255, 59)')
    await expect(page.locator('.member-price.near')).toHaveCount(1)
    for (const terms of await page.locator('.member-price-terms').all()) await expect(terms).toHaveCSS('opacity', '1')
  })

  test('every spine gets its turn on the way along the shelf', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    const { count, lit, most } = await page.locator('.shelf-scroller').evaluate(async (shelf) => {
      const spines = [...shelf.querySelectorAll('.spine')]
      const lit = new Set<Element>()
      let most = 0
      for (let step = 0; step <= 100; step++) {
        shelf.scrollLeft = ((shelf.scrollWidth - shelf.clientWidth) * step) / 100
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const near = spines.filter((spine) => spine.classList.contains('near'))
        most = Math.max(most, near.length)
        for (const spine of near) lit.add(spine)
      }
      return { count: spines.length, lit: lit.size, most }
    })
    expect({ lit, most }).toEqual({ lit: count, most: 1 })
  })

  test('the home page does not become endless', async ({ page, browserName }) => {
    await openHome(page)
    await needsFinger(page, browserName)
    // 8150 on a phone. The scrollbar of a computer makes the page narrower here, so some lines break earlier.
    expect(await height(page)).toBeLessThanOrEqual(8300)
  })
})

test.describe('the other pages, with a finger', () => {
  test.use(phone)

  /** For each row of the shelf, how wide its two covers are. */
  const rows = (page: Page) =>
    page.locator('.store-grid').evaluate((grid) => {
      const all = [...grid.children].map((book) => book.getBoundingClientRect())
      return Array.from({ length: Math.floor(all.length / 2) }, (_, i) => all.slice(2 * i, 2 * i + 2).map(({ width }) => Math.round(width)))
    })

  test('the store sets a large book beside a small one, by turns', async ({ page, browserName }) => {
    await page.goto('/store')
    await needsFinger(page, browserName)
    for (const width of [360, 390, 430]) {
      await page.setViewportSize({ width, height: 800 })
      const shelf = await rows(page)
      expect(shelf).toHaveLength(12)
      for (const [i, [left, right]] of shelf.entries()) {
        const [large, small] = i % 2 ? [right, left] : [left, right]
        expect(large - small, `${width}px, row ${i + 1}`).toBeGreaterThan(35)
        // As wide as on the narrowest phone, where both prices and the heart have been tried. The scrollbar takes a little here.
        expect(small, `${width}px, row ${i + 1}`).toBeGreaterThanOrEqual(120)
      }
      expect(await sideways(page), `${width}px`).toBeLessThanOrEqual(0)
    }
    await page.setViewportSize({ width: 320, height: 568 })
    for (const [left, right] of await rows(page)) expect(left).toBe(right)
  })

  test('the title of every book stands beside its cover and stays on the screen', async ({ page, browserName }) => {
    await page.goto('/store')
    await needsFinger(page, browserName)
    await expect(page.locator('.store-grid article')).toHaveCount(24)
    const paths = await page.locator('.store-grid article > a').evaluateAll((links) => links.map((link) => link.getAttribute('href')!))
    for (const path of paths) {
      await page.goto(path)
      for (const width of [320, 360, 390]) {
        await page.setViewportSize({ width, height: 700 })
        const place = await page.locator('.book-hero').evaluate((hero) => {
          const words = document.createRange()
          words.selectNodeContents(hero.querySelector('h1')!)
          const [cover, title] = [hero.querySelector('.book-hero-cover')!, words].map((part) => part.getBoundingClientRect())
          const text = hero.querySelector('.book-hero-text > p:nth-of-type(2)')!.getBoundingClientRect()
          return {
            beside: title.left >= cover.right && title.top < cover.bottom && title.bottom > cover.top,
            fits: title.right <= document.documentElement.clientWidth - 19,
            below: text.top >= cover.bottom && text.left === cover.left,
          }
        })
        expect(place, `${path} at ${width}px`).toEqual({ beside: true, fits: true, below: true })
        expect(await sideways(page), `${path} at ${width}px`).toBeLessThanOrEqual(0)
      }
    }
  })

  test('the heart stays beside the button that buys the book', async ({ page, browserName }) => {
    await page.goto('/store/so-do')
    await needsFinger(page, browserName)
    for (const width of [320, 390, 412, 430]) {
      await page.setViewportSize({ width, height: 800 })
      const middle = (name: string) => page.locator('.book-hero').getByRole('button', { name }).evaluate((button) => (button.getBoundingClientRect().top + button.getBoundingClientRect().bottom) / 2)
      expect(await middle('vào yêu thích'), `${width}px`).toBeCloseTo(await middle('Thêm vào giỏ'), 0)
    }
  })

  test('the ebook in the middle of the shelf lies open, and a tap on it starts reading', async ({ page, browserName }) => {
    await page.goto('/ebook')
    await needsFinger(page, browserName)
    const ebooks = page.locator('.ebook-row > li')
    await expect(ebooks).toHaveCount(4)
    const turned = () => page.locator('.ebook-cover').evaluateAll((covers) => covers.flatMap((cover, i) => (new DOMMatrix(getComputedStyle(cover).transform).m11 < 0.4 ? [i] : [])))
    await expect.poll(turned).toEqual([0])
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 700 })
      for (let i = 0; i < 4; i++) {
        await ebooks.nth(i).evaluate((book) => book.scrollIntoView({ inline: 'center', block: 'nearest' }))
        await expect.poll(turned, { message: `${width}px, book ${i + 1}` }).toEqual([i])
      }
      expect(await sideways(page), `${width}px`).toBeLessThanOrEqual(0)
    }
    await ebooks.last().locator('.ebook-page').evaluate((opening) => opening.scrollIntoView({ block: 'center' }))
    await ebooks.last().locator('.ebook').tap()
    await expect(page).toHaveURL('/ebook/truyen-kieu')

    // On a tablet nearly all of them fit. Each still gets its turn on the way.
    await page.setViewportSize({ width: 768, height: 1024 })
    await page.goto('/ebook')
    const lit = await page.locator('.ebook-row').evaluate(async (row) => {
      const found = new Set<number>()
      for (let step = 0; step <= 20; step++) {
        row.scrollLeft = ((row.scrollWidth - row.clientWidth) * step) / 20
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        const near = [...row.children].flatMap((book, i) => (book.classList.contains('near') ? [i] : []))
        found.add(near.length === 1 ? near[0] : -1)
      }
      return [...found]
    })
    expect(lit).toEqual([0, 1, 2, 3])

    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect.poll(turned).toEqual([])
  })

  test('the notes of a club hang askew, and straight while someone writes', async ({ page, browserName }) => {
    await page.goto('/account')
    await page.getByRole('button', { name: /^Minh/ }).click()
    await page.goto('/club')
    await needsFinger(page, browserName)
    const notes = page.locator('.club-notes > .club-note')
    await expect(notes.nth(0)).toHaveCSS('rotate', '-0.5deg')
    await expect(notes.nth(1)).toHaveCSS('rotate', '0.5deg')
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 700 })
      expect(await sideways(page), `${width}px`).toBeLessThanOrEqual(0)
      const edges = await notes.evaluateAll((all) => all.flatMap((note) => [note.getBoundingClientRect().left, document.documentElement.clientWidth - note.getBoundingClientRect().right]))
      expect(Math.min(...edges), `${width}px`).toBeGreaterThan(10)
    }
    await notes.nth(0).getByRole('button').first().focus()
    await expect(notes.nth(0)).toHaveCSS('rotate', 'none')
    await expect(notes.nth(1)).toHaveCSS('rotate', '0.5deg')
  })

  test('the four steps lead to their tiers and follow the advice', async ({ page, browserName }) => {
    await page.goto('/membership')
    await needsFinger(page, browserName)
    const steps = page.getByRole('navigation', { name: 'Tới từng gói' }).getByRole('link')
    const third = steps.locator('span')
    await expect(third).toHaveText(['', '1 cuốn', '2–3 cuốn', '4+ cuốn'])
    await page.getByLabel('Mỗi tháng mua').selectOption('1 cuốn')
    await expect(third).toHaveText(['', 'Hợp nhất', '2–3 cuốn', '4+ cuốn'])
    await page.getByLabel('Mỗi tháng mua').selectOption('6 cuốn')
    await page.getByLabel('Chia thành').selectOption('3 đơn')
    await expect(third).toHaveText(['', '1 cuốn', '2–3 cuốn', 'Hợp nhất'])

    // Also a second time, after scrolling away.
    for (const [name, id] of [['Gold', 'gold'], ['Platinum', 'platinum'], ['Gold', 'gold'], ['Gold', 'gold']]) {
      await steps.filter({ hasText: name }).tap()
      await expect
        .poll(() => page.evaluate((tier) => document.querySelector(`#goi-${tier}`)!.getBoundingClientRect().top - document.querySelector('header')!.getBoundingClientRect().bottom, id), { message: name })
        .toBeCloseTo(0, 0)
      await scrollTo(page, 0)
    }

    await page.goto('/account')
    await page.getByRole('button', { name: /^Minh/ }).click()
    await page.goto('/membership')
    await page.getByLabel('Mỗi tháng mua').selectOption('1 cuốn')
    await expect(third).toHaveText(['', 'Hợp nhất', 'Đang dùng', '4+ cuốn'])
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 700 })
      const boxes = await steps.evaluateAll((all) =>
        all.map((step) => {
          const { top, bottom, left, right } = step.getBoundingClientRect()
          const lines = [...step.children].map((line) => {
            const words = document.createRange()
            words.selectNodeContents(line)
            return words
          })
          const out = lines.filter((line) => line.getBoundingClientRect().right > right || line.getBoundingClientRect().left < left || line.getBoundingClientRect().bottom > bottom || line.getClientRects().length > 1)
          return { top, high: bottom - top, out: out.map(String) }
        }),
      )
      expect(boxes.flatMap(({ out }) => out), `${width}px`).toEqual([])
      for (const [i, { top, high }] of boxes.entries()) {
        expect(high).toBeGreaterThanOrEqual(44)
        if (i > 0) expect(boxes[i - 1].top - top, `${width}px, step ${i + 1}`).toBeCloseTo(24, 0)
      }
      expect(await sideways(page), `${width}px`).toBeLessThanOrEqual(0)
    }
    await page.setViewportSize({ width: 1180, height: 820 })
    await expect(page.locator('.tier-steps')).toBeHidden()
  })
})

test.describe('on a computer', () => {
  test.use({ ...phone, hasTouch: false })

  test('a window that becomes lower leaves no gap under the shelf', async ({ page }) => {
    const shelf = () => page.locator('.featured').evaluate((section) => section.clientHeight)
    await page.setViewportSize({ width: 1440, height: 650 })
    await openHome(page)
    const low = await shelf()
    await page.setViewportSize({ width: 1440, height: 950 })
    await expect.poll(shelf).toBeGreaterThan(low)
    await page.setViewportSize({ width: 1440, height: 650 })
    await expect.poll(shelf).toBe(low)
  })

  test('the pen strokes lie under the marked words', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await openHome(page)
    await strokesMatch(page, [[1280, 720], [1366, 768], [1440, 900], [1536, 864], [1920, 1080]])
  })

  test('without its scenes, every book of the shelf can still be reached', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await shelfStaysWithinReach(page)
  })

  test('scenes that keep failing do not reload the page again and again', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await staysLoaded(page)
  })

  for (const size of [
    { width: 390, height: 844 },
    { width: 900, height: 900 },
  ]) {
    test(`a narrow window keeps its own page at ${size.width}×${size.height}`, async ({ page }) => {
      await page.setViewportSize(size)
      await openHome(page)
      expect(await pinned(page)).toBe(false)
      await expect(page.locator('.featured-live')).toHaveCount(0)
      await page.locator('.mood').first().evaluate((mood) => window.scrollTo(0, mood.getBoundingClientRect().top + scrollY - innerHeight / 2))
      await expect(page.locator('html')).toHaveAttribute('data-canvas', 'light')
      await expect(page.locator('.near')).toHaveCount(0)
      const padding = await page.locator('section').filter({ has: page.locator('.mood') }).evaluate((section) => parseFloat(getComputedStyle(section).paddingTop))
      expect(padding).toBeGreaterThanOrEqual(96)
    })
  }

  test('a narrow window keeps its own store, book, ebooks, club and tiers', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/store')
    expect(await page.locator('.store-grid').evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length)).toBe(2)
    await page.goto('/store/so-do')
    await expect(page.locator('.book-hero-text')).toHaveCSS('display', 'block')
    await page.goto('/ebook')
    await expect(page.locator('.ebook-row > li')).toHaveCount(4)
    await expect(page.locator('.near')).toHaveCount(0)
    await page.goto('/club')
    await expect(page.locator('.club-notes > .club-note').first()).toHaveCSS('rotate', 'none')
    await page.goto('/membership')
    await expect(page.locator('.tiers')).toBeVisible()
    await expect(page.locator('.tier-steps')).toBeHidden()
  })
})
