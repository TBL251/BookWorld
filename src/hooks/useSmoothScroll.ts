import type Lenis from 'lenis'
import { useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { useMotion } from './useMotion'

export function useSmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null)
  const { pathname, search, hash } = useLocation()

  useMotion(({ gsap, Lenis, ScrollTrigger }) => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const tick = (seconds: number) => lenisRef.current?.raf(seconds * 1000)

    const stop = () => {
      gsap.ticker.remove(tick)
      lenisRef.current?.destroy()
      lenisRef.current = null
    }
    const sync = () => {
      stop()
      if (reducedMotion.matches) return
      lenisRef.current = new Lenis({ prevent: (node) => node.closest('dialog') !== null })
      lenisRef.current.on('scroll', ScrollTrigger.update)
      gsap.ticker.add(tick)
    }

    sync()
    gsap.ticker.lagSmoothing(0)
    reducedMotion.addEventListener('change', sync)
    // Web fonts change section heights after the triggers were measured.
    void document.fonts.ready.then(() => ScrollTrigger.refresh())
    return () => {
      reducedMotion.removeEventListener('change', sync)
      stop()
    }
  }, [])

  // ScrollRestoration has already set the position; stop Lenis from easing back to the old one.
  useMotion(({ ScrollTrigger }) => {
    // Lenis measures a new page a moment later; until then it would cut the position off at the height of the old one.
    lenisRef.current?.resize()
    lenisRef.current?.scrollTo(window.scrollY, { immediate: true, force: true })
    ScrollTrigger.refresh()
    return undefined
  }, [pathname, search, hash])
}
