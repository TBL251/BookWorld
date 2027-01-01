import { expect, test } from 'vitest'
import { books } from '../data/books'
import { describe as explain, examples, missing, recommend, understand } from './assistant'

/** With these books at two thirds of their price. */
const ask = (text: string, sale: string[] = []) =>
  recommend(understand(text), (book) => book.stock, (book) => (sale.includes(book.id) ? (book.price * 2) / 3 : book.price)).map((book) => book.id)

test.each([
  ['dưới 200k', undefined, 200_000],
  ['không quá 100.000đ', undefined, 100_000],
  ['tối đa 150 nghìn', undefined, 150_000],
  ['dưới 200', undefined, 200_000],
  ['trên 150k', 150_000, undefined],
  ['từ 70k đến 100k', 70_000, 100_000],
  ['từ 70 đến 100 nghìn', 70_000, 100_000],
  ['70-100k', 70_000, 100_000],
  ['khoảng 100k', 80_000, 120_000],
  ['dưới 0,1 triệu', undefined, 100_000],
  ['không dưới 100k', 100_000, undefined],
  ['không hơn 100k', undefined, 100_000],
  ['không trên 100.000đ', undefined, 100_000],
  ['100k', 80_000, 120_000],
  ['100.000 đồng', 80_000, 120_000],
])('reads the price in "%s"', (text, minPrice, maxPrice) => {
  const question = understand(`sách ${text}`)
  expect([question.minPrice, question.maxPrice]).toEqual([minPrice, maxPrice])
  expect(question.words).toEqual([])
})

test.each([
  ['Sách kinh tế dưới 200k', ['tien-di-dau-het', 'quan-nho-co-lai', 'kinh-te-hoc-o-cho']],
  ['sach kinh te duoi 130k', ['tien-di-dau-het']],
  ['Tìm sách nhập môn lập trình', ['lap-trinh-tu-con-so-khong', 'du-lieu-biet-ke-chuyen']],
  ['Có truyện nào của Nam Cao không?', ['chi-pheo']],
  ['truyện buồn cười', ['so-do']],
  ['truyện buồn còn hàng', ['truyen-kieu', 'chi-pheo', 'giong-to']],
  ['Truyện Kiều', ['truyen-kieu']],
  ['cho mình cuốn Kinh tế học ở chợ', ['kinh-te-hoc-o-cho']],
  ['sách về cốm', ['ha-noi-bam-sau-pho-phuong']],
  ['sách của Vũ Trọng Phụng rẻ nhất', ['so-do', 'giong-to']],
])('%s', (text, ids) => {
  expect(ask(text)).toEqual(ids)
})

test('an age is not a price, and neither is a number without a unit', () => {
  for (const text of ['Truyện cho bé dưới 10 tuổi', 'sách cho trẻ từ 6 đến 10 tuổi', 'sách cho người trên 50 tuổi', '100 bí quyết']) {
    const { minPrice, maxPrice } = understand(text)
    expect([minPrice, maxPrice], text).toEqual([undefined, undefined])
  }
  expect(understand('truyện cho bé 10 tuổi dưới 90k')).toMatchObject({ maxPrice: 90_000, category: 'thieu-nhi', words: [] })
})

test('someone up to 15 gets books for children, unless a book is named', () => {
  const forChildren = ['coc-go-cua-nha-troi', 'meo-mun-so-bong-minh']
  for (const text of ['Truyện cho bé dưới 10 tuổi', 'tiểu thuyết cho trẻ từ 6 đến 10 tuổi', 'truyện 8 tuổi', 'truyện cho con']) expect(ask(text), text).toEqual(forChildren)
  for (const text of ['truyện cho người trên 15 tuổi', 'truyện 30 tuổi']) expect(understand(text).category, text).toBe('van-hoc')
  expect(ask('Truyện Kiều cho bé 10 tuổi')).toEqual(['truyen-kieu'])
})

test('books on sale are those that cost less now', () => {
  const sale = ['so-do', 'chi-pheo']
  for (const text of ['Sách giảm giá', 'có cuốn nào đang sale không', 'flash sale', 'sách khuyến mãi']) {
    expect(ask(text, sale).sort(), text).toEqual(['chi-pheo', 'so-do'])
    expect(ask(text), text).toEqual([])
  }
  expect(ask('sách kinh tế giảm giá', sale)).toEqual([])
  expect(ask('sách giảm giá dưới 50k', sale)).toEqual(['chi-pheo'])
  expect(explain(understand('sách giảm giá'))).toEqual(['đang giảm giá'])
})

test('a present is any book that can be bought, or one for a child', () => {
  const inStock = books.filter(({ stock }) => stock > 0).map(({ id }) => id)
  for (const text of ['Quà tặng bạn gái', 'sách làm quà cho mẹ', 'món quà sinh nhật cho thầy', 'quà tặng']) {
    expect(understand(text).words, text).toEqual([])
    expect(ask(text).sort(), text).toEqual(inStock.sort())
  }
  for (const text of ['quà tặng bé 5 tuổi', 'quà sinh nhật cho con gái', 'quà tặng cháu']) expect(understand(text), text).toMatchObject({ category: 'thieu-nhi', onlyAvailable: true, words: [] })
  expect(understand('quà tặng còn hàng không quá 100.000đ')).toMatchObject({ maxPrice: 100_000, onlyAvailable: true, category: undefined, words: [] })
})

test('what no book speaks of is named, and the rest is answered all the same', () => {
  const without = (text: string) => missing(understand(text), recommend(understand(text), (book) => book.stock, (book) => book.price))
  expect(ask('Tiểu thuyết trinh thám')).toHaveLength(8)
  expect(without('Tiểu thuyết trinh thám')).toBe('trinh thám')
  expect(without('sách trinh thám dưới 100k')).toBe('trinh thám')
  for (const text of ['Truyện buồn của Nam Cao', 'sách kinh tế', 'tàu ngầm hạt nhân', ...examples]) expect(without(text), text).toBe('')
})

test('a name in full counts more than its words one by one', () => {
  // "Nam" is also in the titles about Việt Nam.
  expect(ask('sách của Nam Cao')).toEqual(['chi-pheo'])
})

test('sold-out books come last', () => {
  expect(ask('sách buồn').at(-1)).toBe('tat-den')
})

test('nothing understood gives nothing, not everything', () => {
  for (const text of ['', '   ', '???', 'cho mình một cuốn sách hay', 'tàu ngầm hạt nhân']) expect(ask(text), text).toEqual([])
})

test('unknown words do not hide what was understood', () => {
  expect(ask('sách kỹ năng cho phi hành gia')).toEqual(['mot-viec-moi-sang', 'noi-it-hon'])
})

test('odd input does not break the search', () => {
  for (const text of ['(((', '[a-z]+', '\\', 'dưới k', '999999999999999999999k', '🙂'.repeat(200)]) expect(() => ask(text)).not.toThrow()
})

test('explains what it understood', () => {
  expect(explain(understand('sách kinh tế dưới 200k còn hàng'))).toEqual(['thể loại Kinh tế', 'giá tối đa 200.000đ', 'còn hàng'])
  expect(explain(understand('Truyện buồn của Nam Cao'))).toEqual(['thể loại Văn học', 'tâm trạng Ngẫm đời', 'có chữ “Nam Cao”'])
  expect(explain(understand('cho mình cuon so do'))).toEqual(['có chữ “Số đỏ”'])
})

test('every example on the page finds something', () => {
  for (const example of examples) expect(ask(example).length, example).toBeGreaterThan(0)
})
