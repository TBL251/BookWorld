import { useRef, type ReactNode } from 'react'
import { useMotion } from '../../hooks/useMotion'

/** Highlighter stroke that follows the scroll. It must be complete before the page turns dark: the text stays ink throughout. */
export function Highlight({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null)

  useMotion(({ gsap }) => {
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
    <mark ref={ref} className="highlight-mark text-ink">
      {children}
    </mark>
  )
}
