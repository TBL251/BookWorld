import { coverPictures } from '../data/coverPictures'
import type { Book } from '../types'

/** The two colours of a book, whether its cover is a picture or drawn from data. */
export function coverColors(book: Book): { background: string; color: string } {
  const picture = Object.hasOwn(coverPictures, book.id) ? coverPictures[book.id] : undefined
  return picture ?? { background: book.cover.background, color: book.cover.foreground }
}

export function luminance(hex: string) {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** Light words mean a dark ground: buttons and focus rings follow. */
export const themeOf = (background: string, color: string) => (luminance(color) > luminance(background) ? 'dark' : 'light')

/** What a cover or a spine has room for. Not cut by the style sheet, which would also cut the marks under the last line. */
export const LONGEST_TITLE = 60
export const shortTitle = (title: string) => (title.length > LONGEST_TITLE ? `${title.slice(0, LONGEST_TITLE - 1).trim()}…` : title)

/** Shared by the covers of two pages, so the browser moves one to the place of the other. */
export const coverTransition = (id: string) => ({ viewTransitionName: `cover-${id}` })
