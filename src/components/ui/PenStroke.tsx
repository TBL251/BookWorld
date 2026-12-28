import { useRef, type ReactNode } from 'react'
import { useMotion } from '../../hooks/useMotion'

/** Words underlined with a pen, the stroke following the scroll. */
export function PenStroke({ children }: { children: ReactNode }) {
  const ref = useRef<SVGPathElement>(null)

  useMotion(({ gsap }) => {
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(
        ref.current,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: ref.current, start: 'top 85%', end: 'top 50%', scrub: true } },
      )
    })
    return () => media.revert()
  }, [])

  return (
    <span className="relative inline-block">
      {children}
      <svg aria-hidden="true" viewBox="0 0 400 24" preserveAspectRatio="none" className="pen-stroke">
        <path ref={ref} pathLength="1" d="M4 13C60 3 120 19 190 10S330 4 396 12C330 11 270 15 214 20" />
      </svg>
    </span>
  )
}
