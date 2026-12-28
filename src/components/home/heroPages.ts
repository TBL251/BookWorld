export interface HeroPage {
  /** Word for word from the ebook on this site; heroPages.test.ts compares them. */
  before: string
  /** What an earlier reader underlined. */
  marked: string
  source: string
  pageNumber: number
  /** Handwriting. Its letters are listed in index.html, which the same test checks. */
  note: string
  drawing: 'coat' | 'moon' | 'dog'
}

export const heroPages: HeroPage[] = [
  {
    before: 'Buổi sáng hôm nay, ',
    marked: 'mùa đông đột nhiên đến, không báo trước.',
    source: 'Gió lạnh đầu mùa, Thạch Lam',
    pageNumber: 9,
    note: 'mặc thêm áo vào nhé',
    drawing: 'coat',
  },
  {
    before: '',
    marked: 'Vầng trăng ai xẻ làm đôi,\nNửa in gối chiếc, nửa soi dặm trường.',
    source: 'Truyện Kiều, Nguyễn Du',
    pageNumber: 71,
    note: 'mỗi người một nửa',
    drawing: 'moon',
  },
  {
    before: 'Bây giờ thì tôi hiểu tại sao lão không muốn bán con chó vàng của lão. ',
    marked: 'Lão chỉ còn một mình nó để làm khuây.',
    source: 'Lão Hạc, Nam Cao',
    pageNumber: 23,
    note: 'cậu Vàng ngoan lắm',
    drawing: 'dog',
  },
]

/** Beside the headline. */
export const headlineNote = 'đọc chậm thôi'
