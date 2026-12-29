import { afterEach, expect, test } from 'vitest'
import { recommend, understand } from '../services/assistant'
import { searchBooks } from '../services/books'
import { availableCopies } from '../services/orders'
import type { Book, ShopState } from '../types'
import { books, findBook, resetCatalogue, setCatalogue } from './books'

afterEach(resetCatalogue)
const plenty = () => 5
const added: Book = {
  ...findBook('so-do')!,
  id: 'nui-lua',
  title: 'Núi lửa dưới chân',
  author: 'Người Mới',
  category: 'khoa-hoc',
  description: 'Dung nham và những ngôi làng ở lại.',
}

test('a book added on the server is found by search and by the assistant', () => {
  setCatalogue([...books, added])
  expect(searchBooks({ query: 'nui lua' }, plenty, (book) => book.price)).toEqual([added])
  expect(recommend(understand('sách khoa học về dung nham'), plenty, (book) => book.price)).toEqual([added])
})

test('a hidden book is not sold or suggested, but keeps its name', () => {
  setCatalogue(books.map((book) => (book.id === 'so-do' ? { ...book, hidden: true } : book)))
  expect(searchBooks({ query: 'so do' }, plenty, (book) => book.price)).toEqual([])
  expect(recommend(understand('Số đỏ'), plenty, (book) => book.price).map((book) => book.id)).not.toContain('so-do')
  expect(findBook('so-do')?.title).toBe('Số đỏ')
  expect(availableCopies({ sold: {} } as ShopState, 'so-do')).toBe(0)
})
