import { expect, test } from 'vitest'
import { books } from '../data/books'
import { canvasBetween, tones, type Tone } from './canvas'
import { coverColors, luminance } from './covers'

const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

test('text stays readable at every moment of every change of background', () => {
  for (const from of Object.keys(tones) as Tone[]) {
    for (const to of Object.keys(tones) as Tone[]) {
      expect(canvasBetween(from, to, 0).color).toBe(tones[from])
      expect(canvasBetween(from, to, 1).color).toBe(tones[to])
      for (let step = 0; step <= 100; step++) {
        const { color, theme } = canvasBetween(from, to, step / 100)
        expect(contrast(color, theme === 'dark' ? tones.paper : tones.ink), `${from} to ${to}, ${step}%`).toBeGreaterThanOrEqual(4.5)
      }
    }
  }
})

test('the page of every book is readable in the colours of its cover', () => {
  for (const book of books) {
    const { background, color } = coverColors(book)
    expect(contrast(background, color), book.title).toBeGreaterThanOrEqual(4.5)
  }
})
