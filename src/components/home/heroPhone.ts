type Gsap = typeof import('../../lib/motion').gsap

/**
 * The book on a phone: one page at a time. The light goes up to the marked words, the page turns, the light comes down
 * to the next drawing. On the last page it ends on the words.
 */
export function turnPagesOnPhone(gsap: Gsap, hero: HTMLElement) {
  const header = document.querySelector('header')!
  const timeline = gsap.timeline({
    defaults: { ease: 'power1.inOut', duration: 1 },
    scrollTrigger: {
      // The book is sticky, so its own place cannot be measured: it begins where the words above it end. The empty
      // room below, `.hero::before`, is as high as the way it stands still.
      trigger: hero.querySelector(':scope > .hero-words'),
      start: () => `bottom ${header.offsetHeight}px`,
      end: () => `+=${parseFloat(getComputedStyle(hero, '::before').height)}`,
      scrub: true,
      invalidateOnRefresh: true,
    },
  })
  gsap.utils.toArray<HTMLElement>('.hero-leaf').forEach((leaf, i) => {
    const at = i * 1.3
    timeline
      .to(hero, { '--light': '22%', duration: 0.45 }, at)
      // Past a right angle the page has left the screen; turning it on to the left would only use up scrolling.
      .to(leaf, { rotateY: -105 }, at + 0.1)
      .fromTo(leaf.querySelectorAll('.hero-shade'), { opacity: 0 }, { opacity: 0.3, duration: 0.5, yoyo: true, repeat: 1 }, '<')
      .to(hero, { '--light': '66%', duration: 0.5 }, at + 0.75)
  })
  timeline.to(hero, { '--light': '22%', duration: 0.45 }, '+=0.15').to({}, { duration: 0.3 })
}
