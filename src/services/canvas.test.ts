import { expect, test } from 'vitest'
import { canvasBetween, tones, type Tone } from './canvas'

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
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
