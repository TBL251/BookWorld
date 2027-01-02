import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test } from 'vitest'
import { BookCard } from '../components/book/BookCard'
import { FeaturedBooks } from '../components/home/FeaturedBooks'
import { GenreShelf } from '../components/home/GenreShelf'
import { MoodPicker } from '../components/home/MoodPicker'
import { ReadOrListen } from '../components/home/ReadOrListen'
import { TierBadge } from '../components/ui/TierBadge'
import { ShopContext, type Shop } from '../context/shop'
import { allCategories, allMoods, books, catalogue, setCatalogue, setCategories, setMoods } from '../data/books'
import { allEbooks, setEbooks } from '../data/ebooks'
import { allTiers, setTiers } from '../data/membership'
import { setShowcase, showcase } from '../data/showcase'
import { loadShop } from '../services/storage'
import { EbooksPage } from './EbooksPage'
import { MembershipPage } from './MembershipPage'
import { StorePage } from './StorePage'

const before = { books: catalogue, categories: allCategories, moods: allMoods, ebooks: allEbooks, tiers: allTiers, showcase }
afterEach(() => {
  setCatalogue(before.books)
  setCategories(before.categories)
  setMoods(before.moods)
  setEbooks(before.ebooks)
  setTiers(before.tiers)
  setShowcase(before.showcase)
})

/** As the first visit of a guest shows it. Nothing is measured here; e2e/layout-scale.spec.ts does that. */
const draw = <Props extends object>(component: ComponentType<Props>, props: Props, path = '/') =>
  renderToStaticMarkup(
    createElement(MemoryRouter, { initialEntries: [path] }, createElement(ShopContext, { value: { state: loadShop().state, status: 'ready' } as Shop }, createElement(component, props))),
  )
const count = (html: string, part: string) => html.split(part).length - 1
const words = (html: string) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ')
/** `count` items made of the first ones, each with an id and a name of its own. */
const many = <Item extends { id: string }>(items: Item[], count: number): Item[] =>
  Array.from({ length: count }, (_, index) => (index < items.length ? items[index] : { ...items[index % items.length], id: `them-${index}` }))

const student = { ...allTiers[1], id: 'student', name: 'Sinh viên', price: 9_000, background: '#0f5c55', foreground: '#f3f4f8' }

test('a new tier wears its own colours and is counted', () => {
  setTiers([allTiers[0], student, ...allTiers.slice(1)])
  const page = draw(MembershipPage, {})
  expect(words(page)).toContain('Năm gói thành viên')
  const card = page.match(/<li id="goi-student"[^>]*>/)![0]
  expect(card).toContain('background:#0f5c55')
  expect(card).toContain('color:#f3f4f8')
  expect(card).toContain('data-theme="dark"')
  expect(page.match(/<li id="goi-gold"[^>]*>/)![0]).toContain('data-theme="light"')
  // The table grows with them, so that no column is squeezed.
  expect(page).toContain('--tier-count:5')
  expect(draw(TierBadge, { tier: 'student' })).toMatch(/background:#0f5c55.*Sinh viên/)
  expect(draw(TierBadge, { tier: 'free' })).toBe('')
})

test('a genre shows eight spines and how many more there are', () => {
  setCatalogue(many(books.map((book) => ({ ...book, category: 'van-hoc' })), 30))
  const shelf = draw(GenreShelf, {})
  expect(count(shelf, '<a class="spine"')).toBe(8)
  expect(words(shelf)).toContain('+22')
  expect(shelf).toContain('aria-label="Xem thêm 22 cuốn Văn học"')
})

test('no spine is a wall, and the title of each fits on it', () => {
  const widths = (html: string) => [...html.matchAll(/width:([\d.]+)rem/g)].map(([, width]) => Number(width))
  const today = widths(draw(GenreShelf, {}))
  expect(Math.max(...today)).toBeCloseTo(3 + 219_000 / 90_000, 5)
  const title = 'Một cái tên rất dài '.repeat(10).trim()
  setCatalogue([{ ...books[0], price: 10_000_000, title }])
  const shelf = draw(GenreShelf, {})
  expect(widths(shelf)).toEqual([5.5])
  expect(shelf).toContain(`aria-label="${title}"`)
  expect(words(shelf)).toMatch(/Một cái tên rất dài .{20,40}…/)
})

test('the sideways shelf takes twelve books and says how many', () => {
  expect(words(draw(FeaturedBooks, {}))).toContain('Tám cuốn để bắt đầu')
  setShowcase({ ...showcase, featured: books.map(({ id }) => id) })
  const shelf = draw(FeaturedBooks, {})
  expect(count(shelf, '<li data-drift')).toBe(12)
  expect(words(shelf)).toContain('12 cuốn để bắt đầu')
})

test('six moods are shown, and the store has the others', () => {
  expect(draw(MoodPicker, {})).not.toContain('href="/store"')
  setMoods(many(allMoods, 8))
  const picker = draw(MoodPicker, {})
  expect(count(picker, 'href="/store?mood=')).toBe(6)
  expect(picker).toMatch(/href="\/store"[^>]*>Xem cả 8 tâm trạng/)
})

test('pages count their ebooks', () => {
  expect(words(draw(ReadOrListen, {}))).toContain('Bốn tập văn học')
  setEbooks(many(allEbooks, 5))
  expect(words(draw(ReadOrListen, {}))).toContain('Năm tập văn học')
  expect(words(draw(EbooksPage, {}))).toContain('Năm tập văn học')
})

test('with more than ten genres the store folds the others away, but never the chosen one', () => {
  expect(draw(StorePage, {})).not.toContain('Xem thêm')
  setCategories(many(allCategories, 16))
  setCatalogue(many(books, 16).map((book, index) => ({ ...book, category: allCategories[index].id })))
  const store = draw(StorePage, {}, '/store?category=them-15')
  expect(words(store)).toContain('Xem thêm 5 thể loại')
  expect(count(store, 'md:hidden')).toBe(5)
  expect(store).toContain('aria-expanded="false"')
})

test('a thing without an author has no empty line', () => {
  const card = draw(BookCard, { book: { ...books[0], author: '' } })
  expect(card).not.toMatch(/<(p|span)[^>]*><\/\1>(?!<\/div>)/)
  expect(card).not.toContain('cover-author')
})
