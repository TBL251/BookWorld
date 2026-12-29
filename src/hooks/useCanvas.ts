import { useLayoutEffect } from 'react'
import { canvasBetween, type Tone } from '../services/canvas'

/**
 * One background for the whole page, changing with the scroll. Every `[data-tone]` element in the page and the
 * footer then lets it shine through. With reduced motion they keep the backgrounds of their own. A change of `parts`
 * tells that such an element has come or gone.
 */
export function useCanvas(pageRef: React.RefObject<HTMLElement | null>, parts?: unknown) {
  useLayoutEffect(() => {
    const root = document.documentElement
    const page = pageRef.current!
    const header = document.querySelector<HTMLElement>('header')!
    const footer = document.querySelector<HTMLElement>('footer')!
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sections = [...page.querySelectorAll<HTMLElement>('[data-tone]'), footer]
    const ownThemes = sections.map((part) => part.dataset.theme)
    let frame = 0
    let painted = ''

    const paint = () => {
      frame = 0
      const view = window.innerHeight
      const pageEnd = footer.getBoundingClientRect().bottom
      let tone: Tone = 'paper'
      let now = canvasBetween(tone, tone, 0)
      for (const part of sections) {
        const { top } = part.getBoundingClientRect()
        // Done when the part is three quarters up the window, or as far up as the end of the page lets it come.
        const last = Math.max(view * 0.25, view - (pageEnd - top))
        const amount = Math.min(1, (last + view * 0.5 - top) / (view * 0.5))
        if (amount <= 0) break
        const next = part.dataset.tone as Tone
        now = canvasBetween(tone, next, amount)
        tone = next
      }
      if (now.color === painted) return
      painted = now.color
      for (const element of [page, header, footer]) element.style.backgroundColor = now.color
      if (root.dataset.canvas === now.theme) return
      root.dataset.canvas = now.theme
      for (const part of sections) part.dataset.theme = now.theme
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(paint)
    }
    const stop = () => {
      cancelAnimationFrame(frame)
      frame = 0
      painted = ''
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      for (const element of [page, header, footer]) element.style.backgroundColor = ''
      sections.forEach((part, i) => {
        if (ownThemes[i]) part.dataset.theme = ownThemes[i]
        else delete part.dataset.theme
      })
      delete root.dataset.canvas
    }
    const sync = () => {
      stop()
      if (reducedMotion.matches) return
      window.addEventListener('scroll', schedule, { passive: true })
      window.addEventListener('resize', schedule)
      paint()
    }

    sync()
    reducedMotion.addEventListener('change', sync)
    return () => {
      reducedMotion.removeEventListener('change', sync)
      stop()
    }
  }, [pageRef, parts])
}
