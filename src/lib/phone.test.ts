import { expect, test } from 'vitest'
import { PHONE_LIVE, TABLET_LIVE, TOUCH_LIVE } from './phone'

const sheets = import.meta.glob<string>('../**/*.phone.css', { query: '?raw', import: 'default', eager: true })
const [hero] = Object.values(import.meta.glob<string>('../components/home/Hero.css', { query: '?raw', import: 'default', eager: true }))

/** What stands before every outermost `{`. */
const outermost = (css: string) => {
  const found: string[] = []
  let depth = 0
  let words = ''
  for (const letter of css.replace(/\/\*[^]*?\*\//g, '')) {
    if (letter === '{' && depth++ === 0) found.push(words.trim())
    if (letter === '}') depth--
    words = depth === 0 && letter !== '}' ? words + letter : ''
  }
  return found
}

test('no rule in a phone stylesheet can reach a computer with a mouse', () => {
  expect(Object.keys(sheets).length).toBeGreaterThan(0)
  for (const [name, css] of Object.entries(sheets)) {
    expect(outermost(css).length, name).toBeGreaterThan(0)
    for (const rule of outermost(css)) expect(rule, name).toMatch(/^@media \(pointer: coarse\)(?!.*,)/)
  }
})

test('the home page uses the same conditions in its script and its stylesheet', () => {
  expect(outermost(sheets['../pages/HomePage.phone.css'])).toEqual([PHONE_LIVE, TABLET_LIVE, TOUCH_LIVE].map((query) => `@media ${query}`))
  // The open book of wide screens, which phones held upright share.
  expect(outermost(hero)).toContain(`@media (min-width: 1024px), ${PHONE_LIVE}`)
})
