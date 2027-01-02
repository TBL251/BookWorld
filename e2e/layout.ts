import type { Page } from '@playwright/test'

export const widths = [320, 375, 768, 1024, 1440]

/** What is wrong with the page as it is drawn now: wider than the screen, words outside their box or over other words, or a target too small for a finger. */
export const layoutFaults = (page: Page) =>
  page.evaluate(() => {
    const faults: string[] = []
    const name = (element: Element) => `${element.tagName.toLowerCase()} “${(element.textContent ?? '').trim().slice(0, 40)}”`
    const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth
    if (wide > 0) faults.push(`the page is ${wide}px too wide`)

    /** The part of a box that is seen, or null. What scrolls or is cut off ends at the edge of its frame. */
    const seen = (box: DOMRect, element: Element) => {
      let { left, right, top, bottom } = box
      for (let parent: Element | null = element; parent && parent !== document.body; parent = parent.parentElement) {
        if (getComputedStyle(parent).overflow === 'visible') continue
        const frame = parent.getBoundingClientRect()
        left = Math.max(left, frame.left)
        right = Math.min(right, frame.right)
        top = Math.max(top, frame.top)
        bottom = Math.min(bottom, frame.bottom)
      }
      return right - left > 2 && bottom - top > 2 ? { left, right, top, bottom } : null
    }

    const words: { element: Element; left: number; right: number; top: number; bottom: number }[] = []
    const walker = document.createTreeWalker(document.querySelector('main')!, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const element = walker.currentNode.parentElement!
      if (!walker.currentNode.textContent!.trim() || element.closest('[aria-hidden=true], .sr-only, svg, title, option') || !element.checkVisibility({ visibilityProperty: true })) continue
      const range = document.createRange()
      range.selectNodeContents(walker.currentNode)
      const card = element.closest('li, td, th, article, a, button, label')?.getBoundingClientRect()
      for (const box of range.getClientRects()) {
        const part = seen(box, element)
        if (!part) continue
        if (card && (part.right > card.right + 2 || part.left < card.left - 2 || part.top > card.bottom || part.bottom < card.top)) faults.push(`${name(element)} sticks out of its box`)
        // The box of a line is higher than its letters.
        words.push({ element, ...part, top: part.top + box.height * 0.25, bottom: part.bottom - box.height * 0.25 })
      }
    }
    words.sort((a, b) => a.top - b.top)
    words.forEach((a, index) => {
      for (const b of words.slice(index + 1)) {
        if (b.top >= a.bottom) break
        if (a.element !== b.element && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2) faults.push(`${name(a.element)} lies over ${name(b.element)}`)
      }
    })

    for (const target of document.querySelectorAll('main :is(a, button, select, summary, input:not([type=checkbox], [type=radio]))')) {
      // A link inside a sentence is as high as its line.
      if (!target.checkVisibility({ visibilityProperty: true }) || getComputedStyle(target).display === 'inline') continue
      const { width, height } = target.getBoundingClientRect()
      if (width < 43.5 || height < 43.5) faults.push(`${name(target)} is only ${Math.round(width)}×${Math.round(height)}px`)
    }
    return [...new Set(faults)]
  })
