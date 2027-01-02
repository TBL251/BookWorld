import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogue } from '../../hooks/useCatalogue'
import { useMotion } from '../../hooks/useMotion'
import { useShowcase } from '../../hooks/useStorefront'
import { countInWords } from '../../services/pricing'
import { PHONE_LIVE, TABLET_LIVE } from '../../lib/phone'
import { BookCard } from '../book/BookCard'
import './FeaturedBooks.css'

const LIVE_QUERY =
  '(min-width: 1024px) and (min-height: 600px) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
const ANY_LIVE = `${LIVE_QUERY}, ${PHONE_LIVE}, ${TABLET_LIVE}`

/** The books of a phone stand closer together, so they drift less. */
const driftScale = () => (window.matchMedia(PHONE_LIVE).matches ? 0.3 : 1)

/** Sizes, heights and speeds differ, like books that people have taken out and put back. */
const places = [
  { size: 1.5, place: 'end', drift: 0 },
  { size: 0.95, place: 'start', drift: 45 },
  { size: 1.3, place: 'center', drift: -15 },
  { size: 1, place: 'end', drift: 40 },
  { size: 0.85, place: 'start', drift: -20 },
  { size: 1.4, place: 'end', drift: 25 },
  { size: 0.95, place: 'center', drift: -30 },
  { size: 1.3, place: 'start', drift: 10 },
]

/** The longer the shelf, the longer it holds the page. */
const MOST = 12

export function FeaturedBooks() {
  const books = useCatalogue()
  const shown = useShowcase()
    .featured.flatMap((id) => books.find((book) => book.id === id) ?? [])
    .slice(0, MOST)
    .map((book, index) => ({ ...places[index % places.length], book }))
  /** Other books are other elements, even when there are as many. */
  const ids = shown.map(({ book }) => book.id).join()
  const [still, setStill] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)
  const windowRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)

  const distance = () => Math.max(0, trackRef.current!.scrollWidth - sectionRef.current!.clientWidth)

  // The page's own scroll moves the shelf sideways; elsewhere it is a plain strip to swipe. The shelf is sticky, and
  // the section is taller by the distance to scroll. That is settled before the first paint, so that going back in
  // the history finds a page of the right height.
  useLayoutEffect(() => {
    const section = sectionRef.current!
    const query = window.matchMedia(ANY_LIVE)
    const makeRoom = () => {
      const live = query.matches && !still
      section.classList.toggle('featured-live', live)
      section.style.height = live ? `${windowRef.current!.offsetHeight + distance()}px` : ''
    }
    makeRoom()
    query.addEventListener('change', makeRoom)
    window.addEventListener('resize', makeRoom)
    // The page may have been left by then.
    void document.fonts.ready.then(() => windowRef.current && makeRoom())
    return () => {
      query.removeEventListener('change', makeRoom)
      window.removeEventListener('resize', makeRoom)
    }
  }, [ids, still])

  useMotion(
    ({ gsap }) => {
      const section = sectionRef.current!
      const track = trackRef.current!
      const media = gsap.matchMedia()
      media.add(ANY_LIVE, () => {
        const header = document.querySelector('header')!
        const timeline = gsap.timeline({
          defaults: { ease: 'none', duration: 1 },
          scrollTrigger: {
            trigger: section,
            start: () => `top ${header.offsetHeight}px`,
            end: () => `+=${distance()}`,
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
        timeline.to(track, { x: () => -distance() }, 0)
        for (const item of track.querySelectorAll<HTMLElement>('li')) {
          const drift = Number(item.dataset.drift)
          timeline.fromTo(item, { x: () => drift * driftScale() }, { x: () => -drift * driftScale() }, 0)
        }

        // The browser cannot scroll to a book that is only moved out of sight, so do it for keyboard users.
        const reveal = ({ target }: FocusEvent) => {
          if (!(target instanceof HTMLElement) || !target.matches(':focus-visible')) return
          const { left, width } = target.getBoundingClientRect()
          const { start, end } = timeline.scrollTrigger!
          const way = distance()
          // All the books fit beside each other.
          if (way === 0) return
          // Where it is on the shelf, and where that will be on the screen. Not where it is drawn now: some browsers have
          // just scrolled down to it, others are about to, and the shelf has not followed yet.
          const x = left - Number(gsap.getProperty(track, 'x'))
          const progress = (window.scrollY - start) / (end - start)
          const next = x - progress * way
          if (progress >= 0 && progress <= 1 && next >= 0 && next + width <= section.clientWidth) return
          const middle = (x - (section.clientWidth - width) / 2) / way
          window.scrollTo(0, start + Math.min(1, Math.max(0, middle)) * (end - start))
        }
        section.addEventListener('focusin', reveal)
        return () => section.removeEventListener('focusin', reveal)
      })
      return () => media.revert()
    },
    [ids],
    () => setStill(true),
  )

  return (
    <section ref={sectionRef} data-tone="ink" data-theme="dark" className="tone featured">
      <div ref={windowRef} className="featured-window">
        <div ref={trackRef} className="featured-track">
          <div className="featured-title">
            <h2 className="text-display">
              {countInWords(shown.length)} cuốn <em className="serif">để bắt đầu</em>
            </h2>
            <Link to="/store" className="text-link mt-4">
              Xem cả {books.length} cuốn
            </Link>
          </div>
          <ul className="featured-list">
            {shown.map(({ book, size, place, drift }) => (
              <li key={book.id} data-drift={drift} style={{ '--size': size, alignSelf: place } as React.CSSProperties}>
                <BookCard book={book} headingLevel="h3" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
