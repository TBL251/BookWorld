import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useRef, type ReactNode } from 'react'

gsap.registerPlugin(ScrollTrigger)

/** Highlighter stroke that follows the scroll. Light backgrounds only: the text stays ink throughout. */
export function Highlight({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(
        ref.current,
        { backgroundSize: '0% 58%' },
        {
          backgroundSize: '100% 58%',
          ease: 'none',
          scrollTrigger: { trigger: ref.current, start: 'top 75%', end: 'top 35%', scrub: true },
        },
      )
    })
    return () => media.revert()
  }, [])

  return (
    <mark ref={ref} className="highlight-mark text-inherit">
      {children}
    </mark>
  )
}
