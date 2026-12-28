export const tones = { paper: '#f3f4f8', ink: '#14162b', indigo: '#262b63', highlight: '#e3ff3b' } as const
export type Tone = keyof typeof tones
export type Theme = 'light' | 'dark'

const themeOf = (tone: Tone): Theme => (tone === 'ink' || tone === 'indigo' ? 'dark' : 'light')

/**
 * Between light and dark no single colour suits both ink and paper text. The background therefore makes a small
 * step in the middle, at the moment the text changes, and the contrast never falls below 4.5:1.
 */
const lastLight = '#8288c6'
const firstDark = '#6065a3'

const channels = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))

function mix(from: string, to: string, amount: number) {
  const end = channels(to)
  return `#${channels(from)
    .map((value, i) => Math.round(value + (end[i] - value) * amount).toString(16).padStart(2, '0'))
    .join('')}`
}

/** Background and text theme on the way from one section to the next; `amount` runs from 0 to 1. */
export function canvasBetween(from: Tone, to: Tone, amount: number): { color: string; theme: Theme } {
  const start = themeOf(from)
  const end = themeOf(to)
  if (start === end) return { color: mix(tones[from], tones[to], amount), theme: end }
  return amount < 0.5
    ? { color: mix(tones[from], start === 'light' ? lastLight : firstDark, amount * 2), theme: start }
    : { color: mix(end === 'light' ? lastLight : firstDark, tones[to], amount * 2 - 1), theme: end }
}
