import { expect, test } from 'vitest'
import { describe as explain, examples, recommend, understand } from './assistant'

const ask = (text: string) => recommend(understand(text), (book) => book.stock, (book) => book.price).map((book) => book.id)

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
  expect(ask('Truyện cho bé dưới 10 tuổi').length).toBeGreaterThan(0)
  expect(understand('truyện cho bé 10 tuổi dưới 90k')).toMatchObject({ maxPrice: 90_000, category: 'van-hoc' })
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
