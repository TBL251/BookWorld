import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'

gsap.registerPlugin(ScrollTrigger)

export function useSmoothScroll() {
  const lenisRef = useRef<Lenis | null>(null)
  const { pathname, search, hash } = useLocation()

  useEffect(() => {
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
  useEffect(() => {
    lenisRef.current?.scrollTo(window.scrollY, { immediate: true, force: true })
    ScrollTrigger.refresh()
  }, [pathname, search, hash])
}
