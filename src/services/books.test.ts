import { expect, test } from 'vitest'
import { books, categories } from '../data/books'
import type { BookFilters } from './books'
import { searchBooks } from './books'

const ids = (filters: BookFilters) => searchBooks(filters, (book) => book.stock, (book) => book.price).map((book) => book.id)

test('the catalogue has 24 distinct books with full descriptions', () => {
  expect(new Set(books.map((book) => book.id)).size).toBe(24)
  for (const { id } of categories) expect(ids({ category: id }).length, id).toBeGreaterThanOrEqual(2)
  for (const book of books) {
    const words = book.description.split(/\s+/).length
    expect(words, book.title).toBeGreaterThanOrEqual(40)
    expect(words, book.title).toBeLessThanOrEqual(70)
  }
})

test('search ignores marks, case and đ', () => {
  expect(ids({ query: 'so do' })).toEqual(['so-do'])
  expect(ids({ query: 'SỐ ĐỎ' })).toEqual(['so-do'])
  expect(ids({ query: '  thach   lam ' })).toEqual(['gio-dau-mua', 'ha-noi-bam-sau-pho-phuong'])
  expect(ids({ query: 'không có đâu' })).toEqual([])
})

test('the name of a category or a mood finds its books, from the fourth letter on', () => {
  expect(ids({ query: 'tâm lý' })).toEqual(ids({ category: 'tam-ly' }))
  expect(ids({ query: 'KINH TE' })).toEqual(ids({ category: 'kinh-te' }))
  expect(ids({ query: 'cham lai' })).toEqual(expect.arrayContaining(ids({ mood: 'cham-lai' })))
  expect(ids({ query: 'kinh tế', price: 'duoi-100' })).toEqual([])
  // "Vạn" and "Văn" are in names as well, and only the beginning of a word counts.
  expect(ids({ query: 'văn' }).length).toBeLessThan(ids({ category: 'van-hoc' }).length)
  expect(ids({ query: 'nh tế' })).toEqual(books.filter(({ title }) => title.includes('Kinh tế')).map(({ id }) => id))
})

test('filters combine', () => {
  expect(ids({ category: 'cong-nghe', mood: 'bat-tay-lam', price: 'tren-150' })).toEqual([
    'lap-trinh-tu-con-so-khong',
    'du-lieu-biet-ke-chuyen',
  ])
  expect(ids({ query: 'tat den', onlyAvailable: true })).toEqual([])
})

test('price ranges cover every book exactly once', () => {
  expect(['duoi-100', '100-150', 'tren-150'].map((price) => ids({ price }).length)).toEqual([12, 7, 5])
})

test('sorting does not change the catalogue order', () => {
  const before = books.map((book) => book.id)
  expect(ids({ sort: 'gia-tang' })[0]).toBe('meo-mun-so-bong-minh')
  expect(ids({ sort: 'gia-giam' })[0]).toBe('du-lieu-biet-ke-chuyen')
  expect(books.map((book) => book.id)).toEqual(before)
})
