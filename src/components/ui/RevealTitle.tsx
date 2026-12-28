import { useRef, type ReactNode } from 'react'
import { useMotion } from '../../hooks/useMotion'

/** A section title whose lines rise into place the first time it is reached. */
export function RevealTitle({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null)

  useMotion(({ gsap, SplitText }) => {
    // Already being read: leave it alone.
    if (ref.current!.getBoundingClientRect().top < window.innerHeight) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const split = SplitText.create(ref.current, {
        type: 'lines',
        mask: 'lines',
        linesClass: 'title-line',
        // Splits again when the web font arrives or the width changes.
        autoSplit: true,
        onSplit: ({ lines }) =>
          gsap.from(lines, {
            yPercent: 110,
            duration: 0.8,
            ease: 'power3.out',
            stagger: 0.09,
            scrollTrigger: { trigger: ref.current, start: 'top 88%', once: true },
          }),
      })
      return () => split.revert()
    })
    return () => media.revert()
  }, [])

  return (
    <h2 ref={ref} className={className}>
      {children}
    </h2>
  )
}
