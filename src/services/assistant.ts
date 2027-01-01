import { books, findCategory, findMood, type CategoryId, type MoodId } from '../data/books'
import type { Book } from '../types'
import { normalizeText } from './books'
import { formatPrice } from './pricing'

/** Words are written the way `normalizeText` leaves them: lower case, no marks. */
const categoryWords: Record<CategoryId, string[]> = {
  'van-hoc': ['van hoc', 'tieu thuyet', 'truyen ngan', 'truyen tho', 'truyen', 'tho', 'co dien'],
  'kinh-te': ['kinh te', 'kinh doanh', 'tai chinh', 'chi tieu', 'tiet kiem', 'ban hang', 'mo quan', 'tien bac'],
  'cong-nghe': ['cong nghe', 'lap trinh', 'may tinh', 'du lieu', 'tin hoc', 'code', 'phan mem', 'bieu do'],
  'ky-nang': ['ky nang', 'thoi quen', 'giao tiep', 'phat trien ban than'],
  'lich-su': ['lich su', 'su viet', 'trieu dai', 'danh nhan', 'phong tuc'],
  'tam-ly': ['tam ly', 'tam ly hoc', 'cam xuc', 'triet hoc', 'noi buon', 'con gian'],
  'khoa-hoc': ['khoa hoc', 'thien nhien', 'vu tru', 'dong vat', 'thien van', 'thi nghiem'],
  'thieu-nhi': ['thieu nhi', 'tre em', 'cho be', 'cho con', 'co tich', 'truyen co tich'],
}
const moodWords: Record<MoodId, string[]> = {
  'cham-lai': ['cham lai', 'nhe nhang', 'thu gian', 'thu thai', 'binh yen', 'buoi toi', 'truoc khi ngu', 'cham rai'],
  'ngam-doi': ['ngam doi', 'buon', 'sau sac', 'suy ngam', 'so phan', 'than phan', 'cam dong'],
  'cuoi-cho-nhe': ['cuoi cho nhe', 'hai huoc', 'hai', 'vui', 'buon cuoi', 'cham biem', 'trao phung', 'gay cuoi'],
  'bat-tay-lam': ['bat tay lam', 'thuc hanh', 'nhap mon', 'nguoi moi', 'tu hoc', 'moi bat dau', 'ung dung'],
}
const ignored = new Set(
  (
    'sach cuon quyen co nao cua ve khong cho toi minh em anh chi ban tim kiem goi y giup muon can doc mot nhung cac la gi hay nhat ' +
    'va hoac duoc voi trong de gia thi ma nay kia do a oi nhe xin hoi loai the nhu vai it nhieu hon dong con hang'
  ).split(' '),
)

const NUMBER = String.raw`(\d+(?:[.,]\d+)*)\s*(k|nghin|ngan|tr|trieu|d|dong)?\b`
const PRICE = NUMBER.replace(')?', ')')

function amount(digits: string, unit = ''): number {
  if (unit === 'tr' || unit === 'trieu') return Number(digits.replace(',', '.')) * 1_000_000
  const value = Number(digits.replace(/[.,]/g, ''))
  // "dưới 200" means 200.000đ; no book costs a few hundred đồng.
  return unit === 'k' || unit === 'nghin' || unit === 'ngan' || value < 1000 ? value * 1000 : value
}

export interface Question {
  category?: CategoryId
  mood?: MoodId
  minPrice?: number
  maxPrice?: number
  onlyAvailable: boolean
  cheapest: boolean
  /** What is left after everything above was understood. */
  words: string[]
  /** The same words as the customer typed them, or the title of a named book. */
  typed: string
}

export function understand(question: string): Question {
  let text = ` ${normalizeText(question).replace(/[–—]/g, '-').replace(/[^\p{L}\p{N}.,-]+/gu, ' ')} `
  const result: Question = { onlyAvailable: false, cheapest: false, words: [], typed: '' }

  /** Applies the first match and removes it, so its words are not searched again. */
  const take = (pattern: string, apply: (match: RegExpMatchArray) => void) => {
    const match = text.match(new RegExp(String.raw`(?<=\s)(?:${pattern})(?=[\s.,]|$)`))
    if (!match) return false
    apply(match)
    text = text.replace(match[0], ' ')
    return true
  }

  // An age is no price.
  take('(?:(?:tu|duoi|tren|khoang)\\s+)?\\d+(?:\\s*(?:den|toi|-)\\s*\\d+)?\\s*tuoi', () => undefined)
  take(`(?:tu|khoang|gia)?\\s*${NUMBER}\\s*(?:den|toi|-)\\s*${NUMBER}`, ([, low, lowUnit, high, highUnit]) => {
    result.minPrice = amount(low, lowUnit ?? highUnit)
    result.maxPrice = amount(high, highUnit)
  })
  // Before "dưới", which says the opposite.
  take(`khong (?:duoi|it hon|re hon)\\s*${NUMBER}`, ([, value, unit]) => {
    result.minPrice = amount(value, unit)
  })
  take(`(?:khong hon|khong tren|duoi|toi da|khong qua|it hon|re hon|nho hon|chua toi)\\s*${NUMBER}`, ([, value, unit]) => {
    result.maxPrice = amount(value, unit)
  })
  take(`(?:tren|hon|toi thieu|it nhat|tu)\\s*${NUMBER}`, ([, value, unit]) => {
    result.minPrice = amount(value, unit)
  })
  const around = ([, value, unit]: RegExpMatchArray) => {
    result.minPrice = amount(value, unit) * 0.8
    result.maxPrice = amount(value, unit) * 1.2
  }
  // On its own only with a unit: "100 bí quyết" is a title.
  if (!take(`(?:khoang|tam|gia|co)\\s*${NUMBER}`, around) && result.minPrice === undefined && result.maxPrice === undefined) take(PRICE, around)
  take('con hang|con sach', () => (result.onlyAvailable = true))
  take('re nhat|gia re|re thoi|re', () => (result.cheapest = true))

  const takeOne = <Id extends string>(lists: Record<Id, string[]>) => {
    // Longest first, so "buồn cười" is not read as "buồn".
    const options = Object.entries<string[]>(lists).flatMap(([id, words]) => words.map((word) => ({ id: id as Id, word })))
    options.sort((a, b) => b.word.length - a.word.length)
    return options.find(({ word }) => take(word, () => undefined))?.id
  }
  // The title is searched as words too, so naming a book must win over the topics inside its name.
  const named = books.find((book) => text.includes(` ${normalizeText(book.title)} `))
  if (named) return { ...result, words: normalizeText(named.title).split(' '), typed: named.title }

  result.mood = takeOne(moodWords)
  result.category = takeOne(categoryWords)
  result.words = text
    .replace(/[.,-]/g, ' ')
    .split(' ')
    .filter((word) => word && !ignored.has(word))
  const original = new Map(question.split(/[^\p{L}\p{M}\p{N}]+/u).map((word) => [normalizeText(word), word]))
  result.typed = result.words.map((word) => original.get(word) ?? word).join(' ')
  return result
}

/** What was understood, in words the customer can check. */
export function describe({ category, mood, minPrice, maxPrice, onlyAvailable, cheapest, typed }: Question): string[] {
  const price =
    minPrice !== undefined && maxPrice !== undefined
      ? `giá ${formatPrice(minPrice)} đến ${formatPrice(maxPrice)}`
      : maxPrice !== undefined
        ? `giá tối đa ${formatPrice(maxPrice)}`
        : minPrice !== undefined && `giá từ ${formatPrice(minPrice)}`
  return [
    category && `thể loại ${findCategory(category).name}`,
    mood && `tâm trạng ${findMood(mood).name}`,
    price,
    onlyAvailable && 'còn hàng',
    cheapest && 'rẻ trước',
    typed !== '' && `có chữ “${typed}”`,
  ].filter((part) => typeof part === 'string')
}

const pad = (text: string) => ` ${normalizeText(text).replace(/[^\p{L}\p{N}]+/gu, ' ')} `
const haystacks = new WeakMap<Book, { name: string; description: string }>()
function haystack(book: Book) {
  const known = haystacks.get(book)
  if (known) return known
  const made = { name: pad(`${book.title} ${book.author}`), description: pad(book.description) }
  haystacks.set(book, made)
  return made
}

/** A word in the title or author counts more than one in the description. */
const score = (book: Book, words: string[]) => {
  const { name, description } = haystack(book)
  return words.reduce((sum, word) => sum + (name.includes(` ${word} `) ? 3 : description.includes(` ${word} `) ? 1 : 0), 0)
}

export function recommend(question: Question, available: (book: Book) => number, priceOf: (book: Book) => number): Book[] {
  const { category, mood, minPrice = 0, maxPrice = Infinity, onlyAvailable, cheapest, words } = question
  const understood = Boolean(category || mood || question.minPrice || question.maxPrice || onlyAvailable || cheapest)
  if (!understood && words.length === 0) return []

  let found = books.filter(
    (book) =>
      (!category || book.category === category) &&
      (!mood || book.mood === mood) &&
      priceOf(book) >= minPrice &&
      priceOf(book) <= maxPrice &&
      (!onlyAvailable || available(book) > 0),
  )
  // All the words in a row, such as the name of a writer, say more than one of them somewhere.
  const phrase = ` ${words.join(' ')} `
  const exact = words.length > 1 ? found.filter((book) => haystack(book).name.includes(phrase)) : []
  if (exact.length > 0) found = exact
  if (words.length > 0) {
    const best = Math.max(0, ...found.map((book) => score(book, words)))
    // Unknown words are dropped when something else was understood. Without that, one common
    // word out of many, such as a family name, is not enough to answer.
    const matches = Math.max(0, ...found.map((book) => words.filter((word) => score(book, [word]) > 0).length))
    if (!understood && matches < words.length / 2) return []
    if (best > 0) {
      found = found.filter((book) => score(book, words) >= best / 2).sort((a, b) => score(b, words) - score(a, words))
    }
  }
  if (cheapest) found.sort((a, b) => priceOf(a) - priceOf(b))
  // Books that can be bought come first; the sort keeps the order otherwise.
  return found.sort((a, b) => Number(available(b) > 0) - Number(available(a) > 0))
}

export const examples = [
  'Sách kinh tế dưới 150k',
  'Truyện buồn của Nam Cao',
  'Gì đó nhẹ nhàng cho buổi tối',
  'Nhập môn lập trình cho người mới',
]
