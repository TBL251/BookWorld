import { expect, type Page } from '@playwright/test'

/** Goes along the shelf of the home page with the Tab key. Whatever has the focus must be in sight. */
export async function tabAlongShelf(page: Page) {
  const focused = () =>
    page.evaluate(() => {
      const { left, right, top, bottom } = document.activeElement!.getBoundingClientRect()
      return left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight
    })
  // From the top of the page: the browser scrolls down to the shelf by itself, and that moves the shelf sideways.
  await page.getByRole('link', { name: 'Xem cả 24 cuốn' }).focus()
  await expect.poll(focused, { message: 'the link before the books' }).toBe(true)
  let stops = 0
  for (;;) {
    await page.keyboard.press('Tab')
    if (!(await page.evaluate(() => document.activeElement!.closest('.featured')))) break
    stops += 1
    await expect.poll(focused, { message: `stop ${stops}` }).toBe(true)
  }
  // Every book is a link and a heart. Safari goes only to the hearts, unless its user wants the links too.
  expect([8, 16]).toContain(stops)
}
