import { useEffect, type RefObject } from 'react'
import { TOUCH_LIVE } from '../lib/phone'

/** A finger cannot point without pressing. So one item at a time, chosen by `follow`, wears the class `near`. */
function useNear(follow: (light: (item?: Element) => void) => () => void, deps: unknown[]) {
  useEffect(() => {
    const touch = window.matchMedia(TOUCH_LIVE)
    let near: Element | undefined
    let stop: (() => void) | undefined
    const light = (item?: Element) => {
      if (item === near) return
      near?.classList.remove('near')
      item?.classList.add('near')
      near = item
    }
    const sync = () => {
      stop?.()
      light()
      stop = touch.matches ? follow(light) : undefined
    }
    sync()
    touch.addEventListener('change', sync)
    return () => {
      touch.removeEventListener('change', sync)
      stop?.()
      light()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the hooks below list them
  }, deps)
}

/** The item that crosses the middle of the screen. `items` changes when other items take their place. */
export function useMiddleLine(listRef: RefObject<HTMLElement | null>, selector: string, items?: string) {
  useNear((light) => {
    const crossing = new Set<Element>()
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) crossing.add(target)
          else crossing.delete(target)
        }
        // Between two items the line touches both.
        light([...crossing].at(-1))
      },
      { rootMargin: '-49.5% 0px' },
    )
    for (const item of listRef.current!.querySelectorAll(selector)) observer.observe(item)
    return () => observer.disconnect()
  }, [listRef, selector, items])
}

/**
 * The item under a line that goes from the left edge of a sideways shelf to its right edge as the shelf is swiped.
 * A line in the middle would never reach the first and the last ones. `count` tells that items have come or gone.
 */
export function useShelfLine(shelfRef: RefObject<HTMLElement | null>, selector: string, count: number) {
  useNear((light) => {
    const shelf = shelfRef.current!
    const items = [...shelf.querySelectorAll(selector)]
    let frame = 0
    const find = () => {
      frame = 0
      const { left, width } = shelf.getBoundingClientRect()
      const line = left + (width * shelf.scrollLeft) / Math.max(1, shelf.scrollWidth - shelf.clientWidth)
      let nearest = Infinity
      let next: Element | undefined
      for (const item of items) {
        const box = item.getBoundingClientRect()
        const away = Math.abs(box.left + box.width / 2 - line)
        if (away >= nearest) continue
        nearest = away
        next = item
      }
      light(next)
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(find)
    }
    find()
    shelf.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      shelf.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [shelfRef, selector, count])
}
