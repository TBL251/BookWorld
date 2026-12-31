/**
 * On a phone no pointer leads the light, so scrolling does: up to the marked words, and while the page turns down to
 * the next drawing. At the end it crosses over to the headline.
 */
export function leadLightByScroll(timeline: gsap.core.Timeline, hero: HTMLElement) {
  hero.querySelectorAll('.hero-leaf').forEach((_, i) => {
    timeline.to(hero, { '--y': '24%', duration: 0.45 }, i * 1.3).to(hero, { '--y': '68%', duration: 0.5 }, i * 1.3 + 0.75)
  })
  timeline.to(hero, { '--y': '24%', duration: 0.45 }, 2.6).to(hero, { '--x': '25cqw', duration: 0.6 }, 3.3).to({}, { duration: 0.3 })
}
