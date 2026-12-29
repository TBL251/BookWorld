import { books } from '../data/books'
import type { Book } from '../types'

export const priceRanges = [
  { id: 'duoi-100', name: 'Dưới 100.000đ', min: 0, max: 99_999 },
  { id: '100-150', name: '100.000–150.000đ', min: 100_000, max: 150_000 },
  { id: 'tren-150', name: 'Trên 150.000đ', min: 150_001, max: Infinity },
] as const

export interface BookFilters {
  query?: string | null
  category?: string | null
  mood?: string | null
  price?: string | null
  sort?: string | null
  onlyAvailable?: boolean
}

/** Lower case without Vietnamese marks, so "so do" finds "Số đỏ". */
export const normalizeText = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replaceAll('đ', 'd').trim().replace(/\s+/g, ' ')

export function searchBooks(filters: BookFilters, available: (book: Book) => number, priceOf: (book: Book) => number): Book[] {
  const query = normalizeText(filters.query ?? '')
  const range = priceRanges.find((item) => item.id === filters.price)

  const result = books.filter(
    (book) =>
      normalizeText(`${book.title} ${book.author}`).includes(query) &&
      (!filters.category || book.category === filters.category) &&
      (!filters.mood || book.mood === filters.mood) &&
      (!range || (priceOf(book) >= range.min && priceOf(book) <= range.max)) &&
      (!filters.onlyAvailable || available(book) > 0),
  )

  switch (filters.sort) {
    case 'ten':
      return result.sort((a, b) => a.title.localeCompare(b.title, 'vi'))
    case 'gia-tang':
      return result.sort((a, b) => priceOf(a) - priceOf(b))
    case 'gia-giam':
      return result.sort((a, b) => priceOf(b) - priceOf(a))
    default:
      return result
  }
}
