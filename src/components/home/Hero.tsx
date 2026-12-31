import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { useCatalogue } from '../../hooks/useCatalogue'
import { useMotion } from '../../hooks/useMotion'
import { PHONE_LIVE, TABLET_LIVE } from '../../lib/phone'
import './Hero.css'
import { HeroDrawing } from './HeroDrawing'
import { headlineNote, heroPages, type HeroPage } from './heroPages'
import { leadLightByScroll } from './heroPhone'

/** Phones and tablets have conditions of their own. Everywhere else the light rests on the drawing and the book stays open at its first page. */
const LIVE_QUERY =
  '(min-width: 1024px) and (min-height: 600px) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

function Passage({ page }: { page: HeroPage }) {
  return (
    <p className={`hero-passage ${page.marked.includes('\n') ? 'hero-verse' : ''}`}>
      {page.before}
      <span className="hero-marked">{page.marked}</span>
    </p>
  )
}

/** A printed page. The lit copy underneath repeats the text unseen, so that the pen strokes land on the right words. */
function PrintedPage({ page }: { page: HeroPage }) {
  return (
    <>
      <div className="hero-lit hero-lit-right">
        <div className="hero-print">
          <Passage page={page} />
        </div>
        <div className="hero-scribble">
          <p className="font-hand">{page.note}</p>
          <HeroDrawing name={page.drawing} />
        </div>
      </div>
      <div className="hero-print">
        <Passage page={page} />
        <p className="hero-foot">
          <span>{page.source}</span>
          <span>{page.pageNumber}</span>
        </p>
      </div>
      <div className="hero-shade" />
    </>
  )
}

export function Hero() {
  const { length } = useCatalogue()
  const lead = `${length} cuốn sách để bạn chọn theo tâm trạng, không cần biết trước tên.`
  const heroRef = useRef<HTMLElement>(null)
  const last = heroPages.length - 1

  useMotion(({ gsap }) => {
    const hero = heroRef.current!
    const media = gsap.matchMedia(hero)
    media.add({ phone: PHONE_LIVE, wide: `${LIVE_QUERY}, ${TABLET_LIVE}` }, ({ conditions }) => {
      const header = document.querySelector('header')!
      const timeline = gsap.timeline({
        defaults: { ease: 'power1.inOut', duration: 1 },
        scrollTrigger: {
          // The stylesheet holds the book still while its room scrolls by. ScrollTrigger's own `pin` moves the
          // section to another parent, which takes the keyboard focus away.
          trigger: hero.parentElement,
          start: () => `top ${header.offsetHeight}px`,
          end: () => `+=${hero.parentElement!.offsetHeight - hero.offsetHeight}`,
          scrub: true,
          invalidateOnRefresh: true,
        },
      })
      gsap.utils.toArray<HTMLElement>('.hero-leaf').forEach((leaf, i) => {
        timeline
          .to(leaf, { rotateY: -180 }, i * 1.3 + 0.1)
          .fromTo(leaf.querySelectorAll('.hero-shade'), { opacity: 0 }, { opacity: 0.3, duration: 0.5, yoyo: true, repeat: 1 }, '<')
      })
      if (conditions!.phone) return leadLightByScroll(timeline, hero)
      timeline.to({}, { duration: 0.3 })

      // The light starts where the stylesheet puts it, then follows the pointer.
      const light = { x: hero.clientWidth * 0.79, y: hero.clientHeight * 0.68 }
      const follow = (event: PointerEvent) => {
        const box = hero.getBoundingClientRect()
        gsap.to(light, {
          x: event.clientX - box.left,
          y: event.clientY - box.top,
          duration: 0.55,
          ease: 'power3',
          overwrite: true,
          onUpdate: () => {
            hero.style.setProperty('--x', `${light.x}px`)
            hero.style.setProperty('--y', `${light.y}px`)
          },
        })
      }
      hero.addEventListener('pointermove', follow)
      return () => {
        hero.removeEventListener('pointermove', follow)
        gsap.killTweensOf(light)
        hero.style.removeProperty('--x')
        hero.style.removeProperty('--y')
      }
    })
    return () => media.revert()
  }, [])

  return (
    <div className="hero-room">
      <section ref={heroRef} className="hero">
        {/* Decorative: the same books are real links further down the page. */}
        <div aria-hidden="true" className="hero-book">
          <div className="hero-page hero-page-left" />
          <div className="hero-page hero-page-right">
            <PrintedPage page={heroPages[last]} />
          </div>
          {/* The first leaf lies on top. */}
          {heroPages.slice(0, last).map((page, i) => (
            <div key={page.drawing} className="hero-leaf" style={{ zIndex: last - i }}>
              <div className="hero-sheet" style={{ transform: `translateZ(${last - i}px)` }}>
                <div className="hero-face">
                  <PrintedPage page={page} />
                </div>
                <div className={`hero-face hero-face-back hero-tint-${i}`}>
                  <div className="hero-shade" />
                </div>
              </div>
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="hero-lit hero-lit-left">
          <div className="hero-words">
            <p className="hero-headline">
              MỞ MỘT TRANG,{' '}
              <em className="hero-accent">
                đi thật xa.
                <svg viewBox="0 0 400 130" preserveAspectRatio="none" className="hero-ring">
                  <path d="M46 74C30 26 150 8 236 10C330 12 392 34 386 68C380 108 262 124 168 120C78 116 10 98 16 60C20 36 66 20 128 14" />
                </svg>
              </em>
            </p>
            {/* Unseen, and there only to keep the headline at the same height as the real one. */}
            <p className="hero-lead invisible">{lead}</p>
            <span className="button invisible mt-8">
              <span>KHÁM PHÁ CỬA HÀNG</span>
            </span>
            <p className="hero-headline-note font-hand">{headlineNote}</p>
          </div>
        </div>
        <div className="hero-words">
          <h1 tabIndex={-1} className="hero-headline">
            MỞ MỘT TRANG, <em className="hero-accent highlight-mark highlight-draw">đi thật xa.</em>
          </h1>
          <p className="hero-lead">{lead}</p>
          <Link to="/store" className="button mt-8">
            <span className="bw-fold">KHÁM PHÁ CỬA HÀNG</span>
          </Link>
        </div>
      </section>
    </div>
  )
}
