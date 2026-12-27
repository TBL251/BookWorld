import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLayoutEffect, useRef } from 'react'
import { moods } from '../../data/books'
import './BookFlip.css'
import { MoodArt } from './MoodArt'

gsap.registerPlugin(ScrollTrigger)

const FLIP_QUERY =
  '(min-width: 1024px) and (min-height: 600px) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

function MoodText({ index }: { index: number }) {
  return (
    <div className="book-text">
      <p className="book-mood">{moods[index].name}</p>
      <p className="book-description">{moods[index].description}</p>
    </div>
  )
}

/** Decorative: the same four moods are real links further down the page. */
export function BookFlip() {
  const bookRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const media = gsap.matchMedia(bookRef)
    media.add(FLIP_QUERY, () => {
      const header = document.querySelector('header')!
      const timeline = gsap.timeline({
        defaults: { ease: 'power1.inOut', duration: 1 },
        scrollTrigger: {
          trigger: bookRef.current!.closest('section'),
          start: () => `top ${header.offsetHeight}px`,
          end: '+=150%',
          pin: true,
          scrub: true,
          invalidateOnRefresh: true,
        },
      })
      gsap.utils.toArray<HTMLElement>('.book-leaf').forEach((leaf, i) => {
        timeline
          .to(leaf, { rotateY: -180 }, i * 1.25 + 0.15)
          .fromTo(leaf.querySelectorAll('.book-shade'), { opacity: 0 }, { opacity: 0.35, duration: 0.5, yoyo: true, repeat: 1 }, '<')
      })
      timeline.to({}, { duration: 0.25 })
    })
    return () => media.revert()
  }, [])

  return (
    <div ref={bookRef} aria-hidden="true" className="book-scene">
      <div className="book">
        <div className="book-cover" />
        <div className="book-page book-page-left">
          <MoodArt mood={moods[0].id} />
        </div>
        <div className="book-page book-page-right">
          <MoodText index={moods.length - 1} />
        </div>
        {/* The front of a leaf ends one spread; its back opens the next. */}
        {moods.slice(0, -1).map((mood, i) => (
          <div key={mood.id} className="book-leaf">
            <div className="book-sheet" style={{ transform: `translateZ(${moods.length - i}px)` }}>
              <div className="book-face">
                <MoodText index={i} />
                <div className="book-shade" />
              </div>
              <div className="book-face book-face-back">
                <MoodArt mood={moods[i + 1].id} />
                <div className="book-shade" />
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="book-note font-hand">đọc chậm thôi</p>
    </div>
  )
}
